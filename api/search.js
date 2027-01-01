import {googleMapsKey} from '../lib/config.js';
import {enrichCommons} from '../lib/commons.js';
import {searchGoogle} from '../lib/google.js';
import {signPhoto} from '../lib/photo-token.js';
import {websiteToken} from '../lib/venue-token.js';
import {normalizeSearch,googleVenue,osmVenue,dedupe,distance,applyVisit} from '../lib/places.js';
const json=(res,status,data)=>{res.setHeader('Cache-Control','no-store');return res.status(status).json(data)};
const limits=new Map();
function rateLimit(req){const now=Date.now(),ip=String(req.headers['x-forwarded-for']||'local').split(',')[0].trim();for(const [k,v] of limits)if(now-v.start>60000)limits.delete(k);const v=limits.get(ip)||{n:0,start:now};v.n++;limits.set(ip,v);return v.n<=6;}
async function request(url,opts={},timeout=12000){const r=await fetch(url,{...opts,signal:AbortSignal.timeout(timeout)});if(!r.ok){const e=Error('Provider '+r.status);e.status=r.status;e.provider=String(url).includes('places.googleapis.com')?'places':String(url).includes('routes.googleapis.com')?'routes':'other';throw e}return r.json()}
const origins=s=>s.secondOrigin?[s,s.secondOrigin]:[s];
const center=s=>s.secondOrigin?{lat:(s.lat+s.secondOrigin.lat)/2,lng:(s.lng+s.secondOrigin.lng)/2}:s;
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
 const key=googleMapsKey();
 if(!key&&process.env.ALLOW_OPEN_DATA_FALLBACK!=='true')return json(res,503,{error:'החיפוש האיכותי עדיין מחכה לחיבור Google Places. לא נציג תוצאות בלי דירוגים ותמונות.',code:'PLACES_NOT_CONFIGURED'});
 try{
  const result=key?await searchGoogle(s,key,request):{list:await openData(s),partial:false};
  const list=result.list;
  const venues=list.map(p=>applyVisit(p,s)).filter(p=>p&&(!s.openOnly||p.arrivalStatus===true)).sort((a,b)=>(Number(b.arrivalStatus===true)-Number(a.arrivalStatus===true))||(s.secondOrigin?a.imbalance-b.imbalance:0)||(b.rating??0)-(a.rating??0)||b.reviews-a.reviews||a.minutes-b.minutes);
  if(!key)await enrichCommons(venues);
  // Some search responses omit photo metadata; use bounded Place Details IDs-only
  // requests for the first page rather than silently pretending a photo exists.
  let photoDetails=null;
  if(key){
   const missing=venues.filter(v=>!v.photo&&/^[\w-]{1,200}$/.test(v.id)).slice(0,12);
   const found=await Promise.allSettled(missing.map(async v=>{
    const p=await request('https://places.googleapis.com/v1/places/'+encodeURIComponent(v.id),{headers:{'X-Goog-Api-Key':key,'X-Goog-FieldMask':'photos'}},6500);
    v.photo=googleVenue(p,v.kind).photo;return !!v.photo;
   }));
   photoDetails={requested:missing.length,found:found.filter(r=>r.status==='fulfilled'&&r.value).length,empty:found.filter(r=>r.status==='fulfilled'&&!r.value).length,failed:found.filter(r=>r.status==='rejected').length};
  }
  for(const venue of venues)delete venue.commonsFile;
  return json(res,200,{venues:key?venues.map(v=>({...signPhoto(v,key),websiteLookup:v.website&&req.platform!=='cloudflare'?websiteToken(v.website,key):null})):venues,source:key?'Google Maps':'OpenStreetMap + OSRM',photoDetails,trafficAware:!!key&&result.trafficAware!==false,routeSource:result.routeSource||(!key?'osrm':null),routeTiming:result.routeTiming||'departure',partial:result.partial,candidates:list.length,...(key&&!list.length?{discovery:result.diagnostics}:{}),unrouted:list.filter(p=>!p.drives||p.drives.some(d=>!d)).length,updatedAt:new Date().toISOString(),departure:s.departure});
 }catch(e){console.error('Search provider failed',e?.message);const denied=key&&[400,401,403,429].includes(e?.status)&&['places','routes'].includes(e?.provider);return json(res,503,{error:denied?'החיבור ל-Google עדיין לא זמין. בדקו את הפעלת ממשק '+(e.provider==='places'?'Places':'Routes')+' והגדרות המפתח והמכסות.':'מקור המידע לא זמין כרגע. נסו שוב בעוד רגע.',...(denied?{code:e.provider.toUpperCase()+'_HTTP_'+e.status}:{}),source:key?'Google Maps':'OpenStreetMap + OSRM'});}
}
