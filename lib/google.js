import {dedupe,distance,googleVenue} from './places.js';
const BAR_TYPES=['bar','pub','wine_bar','cocktail_bar','bar_and_grill','beer_garden','brewery','brewpub','sports_bar','night_club'];
const CAFE_TYPES=['cafe','coffee_shop','coffee_roastery','coffee_stand','breakfast_restaurant','brunch_restaurant','cat_cafe'];
const FIELDS='places.id,places.displayName,places.primaryType,places.types,places.location,places.formattedAddress,places.rating,places.userRatingCount,places.currentOpeningHours,places.regularOpeningHours,places.priceLevel,places.websiteUri,places.googleMapsUri,places.photos,places.businessStatus,places.outdoorSeating,places.servesWine,places.servesCocktails,places.attributions,places.nationalPhoneNumber,places.internationalPhoneNumber,places.reservable';
const origins=s=>s.secondOrigin?[s,s.secondOrigin]:[s];
const center=s=>s.secondOrigin?{lat:(s.lat+s.secondOrigin.lat)/2,lng:(s.lng+s.secondOrigin.lng)/2}:s;
export const candidateRadius=minutes=>Math.min(50000,Math.max(3500,minutes*1100));
export function isVenue(p,kind){
 const types=new Set([p.primaryType,...(p.types||[])]),name=p.displayName?.text||'';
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
  const text={...common,textQuery:(kind==='bar'?'ברים':'בתי קפה')+(keywords[s.vibe]?' '+keywords[s.vibe]:''),includedType:kind==='bar'?'bar':'cafe',strictTypeFiltering:false,rankPreference:'RELEVANCE',pageSize:20,...(s.openOnly&&+new Date(s.departure)<=Date.now()+300000?{openNow:true}:{}),locationRestriction:{rectangle:box(mid,radius)}};
  return [{kind,method:'searchNearby',body:popular},{kind,method:'searchText',body:text},{kind,method:'searchNearby',body:{...popular,rankPreference:'DISTANCE'}}];
 });
}
export async function searchGoogle(s,key,request){
 const mid=center(s),queries=discoveryRequests(s),headers={'Content-Type':'application/json','X-Goog-Api-Key':key,'X-Goog-FieldMask':FIELDS};
 const settled=await Promise.allSettled(queries.map(async q=>{const data=await request('https://places.googleapis.com/v1/places:'+q.method,{method:'POST',headers,body:JSON.stringify(q.body)},9000);const records=data.places||[];return {count:records.length,venues:records.filter(p=>(p.businessStatus==='OPERATIONAL'||!p.businessStatus)&&isVenue(p,q.kind)).map(p=>googleVenue(p,q.kind))}}));
 if(settled.every(r=>r.status==='rejected'))throw settled[0].reason;
 const raw=settled.flatMap(r=>r.status==='fulfilled'?r.value.venues:[]),within=dedupe(raw).filter(p=>distance(mid,p)<=candidateRadius(s.minutes)/1000),rated=within.filter(p=>Number.isFinite(p.rating)&&p.rating>=s.minRating&&p.reviews>0);
 const diagnostics={returned:settled.reduce((n,r)=>n+(r.status==='fulfilled'?r.value.count:0),0),classified:raw.length,within:within.length,rated:rated.length,withPhoto:rated.filter(p=>p.photo?.url).length};
 let list=rated.filter(p=>p.photo?.url);
 // If every real, rated candidate lacks a photo, keep the useful data rather than returning an empty list. Never invent an image.
 if(!list.length)list=rated;
 // Keep a wide, diverse set; select by rating AND distance before routing. Provider quotas still apply.
 list.sort((a,b)=>b.rating-a.rating||b.reviews-a.reviews||distance(mid,a)-distance(mid,b));
 list=list.slice(0,Math.min(100,Math.max(20,Number(process.env.MAX_ROUTE_CANDIDATES)||60)));
 if(!list.length)return {list,partial:settled.some(r=>r.status==='rejected'),diagnostics};
 const orig=origins(s),waypoint=p=>({waypoint:{location:{latLng:{latitude:p.lat,longitude:p.lng}}}});
 const result=await request('https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix',{method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':key,'X-Goog-FieldMask':'originIndex,destinationIndex,duration,distanceMeters,condition,status'},body:JSON.stringify({origins:orig.map(waypoint),destinations:list.map(waypoint),travelMode:'DRIVE',routingPreference:'TRAFFIC_AWARE',...(+new Date(s.departure)>Date.now()+60000?{departureTime:s.departure}:{})})},11000);
 for(const p of list)p.drives=Array(orig.length).fill(null);
 for(const x of result){const p=list[x.destinationIndex??0],i=x.originIndex??0;if(x.condition==='ROUTE_EXISTS'&&p&&i<orig.length&&/^\d+(?:\.\d+)?s$/.test(x.duration))p.drives[i]={minutes:Math.ceil(parseFloat(x.duration)/60),km:x.distanceMeters/1000}}
 return {list,partial:settled.some(r=>r.status==='rejected'),diagnostics};
}
