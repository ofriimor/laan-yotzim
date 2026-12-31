import {normalizeSearch,googleVenue,osmVenue,dedupe,distance,rank} from '../lib/places.js';
const json=(res,status,data)=>{res.setHeader('Cache-Control','no-store');return res.status(status).json(data)};
const limits=new Map();
function rateLimit(req) { const now=Date.now(),ip=String(req.headers['x-forwarded-for']||'local').split(',')[0].trim();
 for(const [k,v] of limits)if(now-v.start>60000)limits.delete(k);
 const v=limits.get(ip)||{n:0,start:now};v.n++; limits.set(ip,v);return v.n<=6;
}
async function request(url,opts={},timeout=12000){const r=await fetch(url,{...opts,signal:AbortSignal.timeout(timeout)});if(!r.ok)throw Error('Provider '+r.status);return r.json()}
const fields='places.id,places.displayName,places.primaryType,places.location,places.formattedAddress,places.rating,places.userRatingCount,places.currentOpeningHours,places.regularOpeningHours,places.priceLevel,places.websiteUri,places.googleMapsUri,places.photos,places.businessStatus';
async function google(s,key){
 const cats=s.kind==='all'?['bar','cafe']:[s.kind];
 const results=await Promise.all(cats.map(async kind=>{
  const response=await request('https://places.googleapis.com/v1/places:searchNearby',{method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':key,'X-Goog-FieldMask':fields},
  body:JSON.stringify({includedTypes:kind==='bar'?['bar','pub','wine_bar']:['cafe','coffee_shop'],maxResultCount:20,rankPreference:'DISTANCE',languageCode:'he',regionCode:'IL',locationRestriction:{circle:{center:{latitude:s.lat,longitude:s.lng},radius:Math.min(50000,s.minutes*900)}}})});
  return (response.places||[]).filter(p=>p.businessStatus==='OPERATIONAL'||!p.businessStatus).map(p=>googleVenue(p,kind));
 }));
 const list=dedupe(results.flat()); if(!list.length)return list;
 const result=await request('https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix',{method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':key,'X-Goog-FieldMask':'destinationIndex,duration,distanceMeters,condition,status'},body:JSON.stringify({origins:[{waypoint:{location:{latLng:{latitude:s.lat,longitude:s.lng}}}}],destinations:list.map(p=>({waypoint:{location:{latLng:{latitude:p.lat,longitude:p.lng}}}})),travelMode:'DRIVE',routingPreference:'TRAFFIC_AWARE'})});
 for(const x of result)if(x.condition==='ROUTE_EXISTS'&&list[x.destinationIndex]&&/^\d+(?:\.\d+)?s$/.test(x.duration)){list[x.destinationIndex].minutes=Math.ceil(parseFloat(x.duration)/60);list[x.destinationIndex].km=x.distanceMeters/1000;}
 return list;
}
async function openData(s){
 const radius=Math.min(40000,s.minutes*700),pattern=s.kind==='all'?'bar|pub|cafe':s.kind==='bar'?'bar|pub':'cafe';
 const q='[out:json][timeout:14];nwr(around:'+radius+','+s.lat+','+s.lng+')[amenity~"^('+pattern+')$"][name];out center;';
 const response=await request(process.env.OSM_OVERPASS_URL||'https://overpass-api.de/api/interpreter',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','User-Agent':'LaanYotzim/1.0 (local discovery)'},body:new URLSearchParams({data:q})},16000);
 const list=dedupe((response.elements||[]).map(p=>osmVenue(p))).sort((a,b)=>distance(s,a)-distance(s,b)).slice(0,55);
 if(!list.length)return list;
 const coords=[s,...list].map(p=>p.lng+','+p.lat).join(';');
 const base=(process.env.OSRM_URL||'https://router.project-osrm.org').replace(/\/$/,'');
 const routes=await request(base+'/table/v1/driving/'+coords+'?sources=0&annotations=duration,distance');
 for(let i=0;i<list.length;i++){let sec=routes.durations?.[0]?.[i+1];if(Number.isFinite(sec)){list[i].minutes=Math.ceil(sec/60);list[i].km=routes.distances?.[0]?.[i+1]/1000;}}
 return list;
}
export default async function handler(req,res) {
 if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
 if(!rateLimit(req))return json(res,429,{error:'יותר מדי חיפושים. נסו שוב בעוד דקה.'});
 let s;try{s=normalizeSearch(typeof req.body==='string'?JSON.parse(req.body):req.body)}catch(e){return json(res,400,{error:e.message})}
 const key=process.env.GOOGLE_MAPS_API_KEY;
 try{
  const list=key?await google(s,key):await openData(s);
  const venues=list.filter(p=>Number.isFinite(p.minutes)&&p.minutes<=s.minutes).sort((a,b)=>rank(b)-rank(a)||a.minutes-b.minutes);
  return json(res,200,{venues,source:key?'Google Maps':'OpenStreetMap + OSRM',trafficAware:!!key,candidates:list.length,unrouted:list.filter(p=>!Number.isFinite(p.minutes)).length,updatedAt:new Date().toISOString()});
 }catch(e){console.error('Search provider failed',e?.message);return json(res,503,{error:'מקור המידע לא זמין כרגע. נסו שוב בעוד רגע.',source:key?'Google Maps':'OpenStreetMap + OSRM'});}
}
