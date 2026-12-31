import {dedupe,distance,googleVenue} from './places.js';
const BAR_TYPES=['bar','pub','wine_bar','cocktail_bar','bar_and_grill','beer_garden','brewery','brewpub','sports_bar','night_club'];
const CAFE_TYPES=['cafe','coffee_shop','coffee_roastery','coffee_stand','breakfast_restaurant','brunch_restaurant','cat_cafe'];
const FIELDS='places.id,places.displayName,places.primaryType,places.types,places.location,places.formattedAddress,places.rating,places.userRatingCount,places.currentOpeningHours,places.regularOpeningHours,places.priceLevel,places.websiteUri,places.googleMapsUri,places.photos,places.businessStatus,places.outdoorSeating,places.servesWine,places.servesCocktails,places.attributions,places.nationalPhoneNumber,places.internationalPhoneNumber,places.reservable';
const origins=s=>s.secondOrigin?[s,s.secondOrigin]:[s];
const center=s=>s.secondOrigin?{lat:(s.lat+s.secondOrigin.lat)/2,lng:(s.lng+s.secondOrigin.lng)/2}:s;
export const candidateRadius=minutes=>Math.min(50000,Math.max(3500,minutes*1100));
export function isVenue(p,kind){
 const types=new Set([p.primaryType,...(p.types||[])]),name=p.displayName?.text||'';
 if(['event_venue','banquet_hall','catering_service','wedding_venue','night_club'].includes(p.primaryType)||/סדנאות קוקטיילים|בר אקטיבי|קייטרינג|אולם אירועים/i.test(name))return false;
 if(kind==='bar')return BAR_TYPES.some(t=>types.has(t))||((types.has('restaurant')||types.has('food'))&&/(?:^|[\s-])(?:בר|פאב|בירה|בר-מסעדה|bar|pub|beer garden)(?=$|[\s-])/iu.test(name));
 return CAFE_TYPES.some(t=>types.has(t));
}
function box(mid,radius){const dy=radius/111195,dx=dy/Math.max(.2,Math.cos(mid.lat*Math.PI/180));return {low:{latitude:Math.max(-90,mid.lat-dy),longitude:Math.max(-180,mid.lng-dx)},high:{latitude:Math.min(90,mid.lat+dy),longitude:Math.min(180,mid.lng+dx)}};}
// Translate validated intent into narrowly scoped Google query keywords.
const keywords={wine:'ברי יין',cocktails:'ברי קוקטיילים',outside:'ישיבה בחוץ',pub:'פאבים וביר גארדן',sea:'ליד הים'};
export function discoveryRequests(s){
 const mid=center(s),radius=candidateRadius(s.minutes),cats=s.kind==='all'?['bar','cafe']:[s.kind];
 return cats.flatMap(kind=>{
  const circle={center:{latitude:mid.lat,longitude:mid.lng},radius};
  const common={languageCode:'he',regionCode:'IL'};
  const popular={...common,includedTypes:kind==='bar'?BAR_TYPES.filter(t=>!['sports_bar','night_club'].includes(t)):CAFE_TYPES,maxResultCount:20,rankPreference:'POPULARITY',locationRestriction:{circle}};
  const text={...common,textQuery:(kind==='bar'?'ברים':'בתי קפה')+(keywords[s.vibe]?' '+keywords[s.vibe]:''),includedType:kind==='bar'?'bar':'cafe',strictTypeFiltering:false,rankPreference:'RELEVANCE',pageSize:20,locationRestriction:{rectangle:box(mid,radius)}};
  return [{kind,method:'searchNearby',body:popular},{kind,method:'searchText',body:text},{kind,method:'searchNearby',body:{...popular,rankPreference:'DISTANCE'}}];
 });
}
function routeLeg(leg){
 if(!leg||!/^\d+(?:\.\d+)?s$/.test(leg.duration)||!Number.isFinite(leg.distanceMeters))return null;
 return {minutes:Math.ceil(parseFloat(leg.duration)/60),km:leg.distanceMeters/1000};
}
export async function searchGoogle(s,key,request){
 const mid=center(s),queries=discoveryRequests(s),headers={'Content-Type':'application/json','X-Goog-Api-Key':key,'X-Goog-FieldMask':FIELDS};
 const orig=origins(s),future=+new Date(s.departure)>Date.now()+5*60000;
 // Places routing summaries calculate real road durations using the existing Places key.
 // They do not accept a future departure: for future trips use Routes when available.
 const routingParameters={origin:{latitude:s.lat,longitude:s.lng},travelMode:'DRIVE',routingPreference:'TRAFFIC_AWARE'};
 const summaries=new Map();
 const settled=await Promise.allSettled(queries.map(async q=>{
  const url='https://places.googleapis.com/v1/places:'+q.method;
  let data;
  if(orig.length===1){
   try{data=await request(url,{method:'POST',headers:{...headers,'X-Goog-FieldMask':FIELDS+',routingSummaries'},body:JSON.stringify({...q.body,routingParameters})},9000)}
   catch(e){if(![400,403].includes(e?.status))throw e;}
  }
  if(!data)data=await request(url,{method:'POST',headers,body:JSON.stringify(q.body)},9000);
  const records=data.places||[];
  records.forEach((p,i)=>{const drive=routeLeg(data.routingSummaries?.[i]?.legs?.[0]);if(drive&&p.id)summaries.set(p.id,drive)});
  return {count:records.length,venues:records.filter(p=>(p.businessStatus==='OPERATIONAL'||!p.businessStatus)&&isVenue(p,q.kind)).map(p=>googleVenue(p,q.kind))};
 }));
 if(settled.every(r=>r.status==='rejected'))throw settled[0].reason;
 const raw=settled.flatMap(r=>r.status==='fulfilled'?r.value.venues:[]),within=dedupe(raw).filter(p=>distance(mid,p)<=candidateRadius(s.minutes)/1000),rated=within.filter(p=>Number.isFinite(p.rating)&&p.rating>=s.minRating&&p.reviews>0);
 const diagnostics={returned:settled.reduce((n,r)=>n+(r.status==='fulfilled'?r.value.count:0),0),classified:raw.length,within:within.length,rated:rated.length,withPhoto:rated.filter(p=>p.photo?.url).length};
 let list=rated.filter(p=>p.photo?.url);
 if(!list.length)list=rated;
 // Keep rated venues with actual eligible routes ahead of distant, unrouted candidates.
 list.sort((a,b)=>Number((summaries.get(b.id)?.minutes??Infinity)<=s.minutes)-Number((summaries.get(a.id)?.minutes??Infinity)<=s.minutes)||b.rating-a.rating||b.reviews-a.reviews||distance(mid,a)-distance(mid,b));
 list=list.slice(0,Math.min(100,Math.max(20,Number(process.env.MAX_ROUTE_CANDIDATES)||60)));
 const partial=settled.some(r=>r.status==='rejected');
 if(!list.length)return {list,partial,diagnostics,trafficAware:true,routeSource:'places'};
 for(const p of list){p.drives=Array(orig.length).fill(null);if(orig.length===1&&summaries.has(p.id)){p.drives[0]=summaries.get(p.id);p.routeSource='places';p.routeTiming=future?'current':'departure'}}
 const needs= list.filter(p=>future||p.drives.some(d=>!d));
 let routeIssue=null;
 if(needs.length){
  const waypoint=p=>({waypoint:{location:{latLng:{latitude:p.lat,longitude:p.lng}}}});
  try{
   const result=await request('https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix',{method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':key,'X-Goog-FieldMask':'originIndex,destinationIndex,duration,distanceMeters,condition,status'},body:JSON.stringify({origins:orig.map(waypoint),destinations:needs.map(waypoint),travelMode:'DRIVE',routingPreference:'TRAFFIC_AWARE',...(+new Date(s.departure)>Date.now()+60000?{departureTime:s.departure}:{})})},10000);
   for(const x of result){const p=needs[x.destinationIndex??0],i=x.originIndex??0,drive=routeLeg(x);if(x.condition==='ROUTE_EXISTS'&&p&&i<orig.length&&drive){p.drives[i]=drive;p.routeSource='routes';p.routeTiming='departure'}}
  }catch(e){routeIssue=e;if(!list.some(p=>p.drives.every(Boolean)))throw e;}
 }
 return {list,partial:partial||list.some(p=>p.drives.some(d=>!d)),diagnostics,trafficAware:true,routeSource:list.every(p=>p.routeSource==='places')?'places':list.every(p=>p.routeSource==='routes')?'routes':'mixed',routeTiming:list.some(p=>p.routeTiming==='current')?'current':'departure',routeIssue:routeIssue?'routes-unavailable':null};
}
