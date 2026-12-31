import {enrichCommons} from '../lib/commons.js';
import {normalizeSearch,googleVenue,osmVenue,dedupe,distance,rank,applyVisit} from '../lib/places.js';
const json=(res,status,data)=>{res.setHeader('Cache-Control','no-store');return res.status(status).json(data)};
const limits=new Map();
function rateLimit(req){const now=Date.now(),ip=String(req.headers['x-forwarded-for']||'local').split(',')[0].trim();for(const [k,v] of limits)if(now-v.start>60000)limits.delete(k);const v=limits.get(ip)||{n:0,start:now};v.n++;limits.set(ip,v);return v.n<=6;}
async function request(url,opts={},timeout=12000){const r=await fetch(url,{...opts,signal:AbortSignal.timeout(timeout)});if(!r.ok)throw Error('Provider '+r.status);return r.json()}
const origins=s=>s.secondOrigin?[s,s.secondOrigin]:[s];
const center=s=>s.secondOrigin?{lat:(s.lat+s.secondOrigin.lat)/2,lng:(s.lng+s.secondOrigin.lng)/2}:s;
const fields='places.id,places.displayName,places.primaryType,places.types,places.location,places.formattedAddress,places.rating,places.userRatingCount,places.currentOpeningHours,places.regularOpeningHours,places.priceLevel,places.websiteUri,places.googleMapsUri,places.photos,places.businessStatus,places.outdoorSeating';
async function google(s,key){
 const mid=center(s),cats=s.kind==='all'?['bar','cafe']:[s.kind];
 const results=await Promise.all(cats.map(async kind=>{
  const response=await request('https://places.googleapis.com/v1/places:searchNearby',{method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':key,'X-Goog-FieldMask':fields},body:JSON.stringify({includedTypes:kind==='bar'?['bar','pub','wine_bar','cocktail_bar']:['cafe','coffee_shop'],maxResultCount:20,rankPreference:'DISTANCE',languageCode:'he',regionCode:'IL',locationRestriction:{circle:{center:{latitude:mid.lat,longitude:mid.lng},radius:Math.min(50000,s.minutes*900)}}})});
  return (response.places||[]).filter(p=>p.businessStatus==='OPERATIONAL'||!p.businessStatus).map(p=>googleVenue(p,kind));
 }));
 const list=dedupe(results.flat());if(!list.length)return list;
 const orig=origins(s),waypoint=p=>({waypoint:{location:{latLng:{latitude:p.lat,longitude:p.lng}}}});
 const result=await request('https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix',{method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':key,'X-Goog-FieldMask':'originIndex,destinationIndex,duration,distanceMeters,condition,status'},body:JSON.stringify({origins:orig.map(waypoint),destinations:list.map(waypoint),travelMode:'DRIVE',routingPreference:'TRAFFIC_AWARE',...(+new Date(s.departure)>Date.now()+60000?{departureTime:s.departure}:{})})});
 for(const p of list)p.drives=Array(orig.length).fill(null);
 for(const x of result){const p=list[x.destinationIndex??0],i=x.originIndex??0;if(x.condition==='ROUTE_EXISTS'&&p&&i<orig.length&&/^\d+(?:\.\d+)?s$/.test(x.duration))p.drives[i]={minutes:Math.ceil(parseFloat(x.duration)/60),km:x.distanceMeters/1000}}
 return list;
}
async function openData(s){
 const mid=center(s),radius=Math.min(40000,s.minutes*700),pattern=s.kind==='all'?'bar|pub|cafe':s.kind==='bar'?'bar|pub':'cafe';
 const q='[out:json][timeout:14];nwr(around:'+radius+','+mid.lat+','+mid.lng+')[amenity~"^('+pattern+')$"][name];out center;';
 const response=await request(process.env.OSM_OVERPASS_URL||'https://overpass-api.de/api/interpreter',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','User-Agent':'LaanYotzim/2.0 (local discovery)'},body:new URLSearchParams({data:q})},14000);
 const ranked=dedupe((response.elements||[]).map(p=>osmVenue(p))).sort((a,b)=>distance(mid,a)-distance(mid,b));
 // Preserve a mix of cafes and bars and candidates with published hours in the routing shortlist.
 const sample=type=>{const a=ranked.filter(p=>p.kind===type);return [...a.filter(p=>p.rawHours).slice(0,20),...a.slice(0,24)]};
 const list=dedupe(s.kind==='all'?[...sample('bar'),...sample('cafe')]:[...ranked.filter(p=>p.rawHours).slice(0,30),...ranked.slice(0,40)]).sort((a,b)=>distance(mid,a)-distance(mid,b)).slice(0,70);
 if(!list.length)return list;
 const orig=origins(s),coords=[...orig,...list].map(p=>p.lng+','+p.lat).join(';');
 const base=(process.env.OSRM_URL||'https://router.project-osrm.org').replace(/\/$/,'');
 const routes=await request(base+'/table/v1/driving/'+coords+'?sources='+orig.map((_,i)=>i).join(';')+'&annotations=duration,distance',{},11000);
 for(let i=0;i<list.length;i++)list[i].drives=orig.map((_,j)=>{const sec=routes.durations?.[j]?.[i+orig.length];return Number.isFinite(sec)?{minutes:Math.ceil(sec/60),km:routes.distances?.[j]?.[i+orig.length]/1000}:null});
 return list;
}
export default async function handler(req,res){
 if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
 if(!rateLimit(req))return json(res,429,{error:'יותר מדי חיפושים. נסו שוב בעוד דקה.'});
 let s;try{s=normalizeSearch(typeof req.body==='string'?JSON.parse(req.body):req.body)}catch(e){return json(res,400,{error:e.message})}
 const key=process.env.GOOGLE_MAPS_API_KEY;
 try{
  const list=key?await google(s,key):await openData(s);
  const venues=list.map(p=>applyVisit(p,s)).filter(Boolean).sort((a,b)=>(Number(b.visitStatus===true)-Number(a.visitStatus===true))||(s.secondOrigin?a.imbalance-b.imbalance:0)||rank(b)-rank(a)||a.minutes-b.minutes);
  if(!key)await enrichCommons(venues);
  for(const venue of venues)delete venue.commonsFile;
  return json(res,200,{venues,source:key?'Google Maps':'OpenStreetMap + OSRM',trafficAware:!!key,candidates:list.length,unrouted:list.filter(p=>!p.drives||p.drives.some(d=>!d)).length,updatedAt:new Date().toISOString(),departure:s.departure});
 }catch(e){console.error('Search provider failed',e?.message);return json(res,503,{error:'מקור המידע לא זמין כרגע. נסו שוב בעוד רגע.',source:key?'Google Maps':'OpenStreetMap + OSRM'});}
}
