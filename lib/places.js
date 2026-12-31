import {commonsFile} from './commons.js';
const WEEK=['Su','Mo','Tu','We','Th','Fr','Sa'];
const TZ='Asia/Jerusalem', WEEK_MIN=10080;
export function distance(a,b){const r=Math.PI/180,dlat=(a.lat-b.lat)*r,dlng=(a.lng-b.lng)*r;return 6371*2*Math.asin(Math.min(1,Math.sqrt(Math.sin(dlat/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dlng/2)**2)))}
const validOrigin=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180;
export function normalizeSearch(body,now=new Date()){
 if(!validOrigin(body))throw Error('יש לבחור מיקום תקין');
 const minutes=Number(body.minutes),stay=Number(body.stay??60),minRating=Number(body.minRating??4);
 if(!Number.isFinite(minRating)||minRating<0||minRating>5)throw Error('דירוג לא תקין');
 if(!Number.isInteger(minutes)||minutes<5||minutes>120||![30,60,90,120,180].includes(stay))throw Error('טווח זמן לא תקין');
 if(!['all','bar','cafe'].includes(body.kind))throw Error('סוג מקום לא תקין');
 if(body.secondOrigin!=null&&!validOrigin(body.secondOrigin))throw Error('נקודת מפגש לא תקינה');
 const departure=body.departure==null?now:new Date(body.departure);
 if(!Number.isFinite(+departure)||+departure<+now-120000||+departure>+now+48*3600000)throw Error('זמן היציאה צריך להיות ב־48 השעות הקרובות');
 return {lat:body.lat,lng:body.lng,minutes,kind:body.kind,vibe:['all','wine','cocktails','outside','pub','sea'].includes(body.vibe)?body.vibe:'all',stay,minRating,openOnly:body.openOnly===true,departure:new Date(Math.max(+now,+departure)).toISOString(),secondOrigin:body.secondOrigin?{lat:body.secondOrigin.lat,lng:body.secondOrigin.lng}:null};
}
function local(date){const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:TZ,weekday:'short',year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date).map(x=>[x.type,x.value]));return {day:WEEK.indexOf(p.weekday.slice(0,2)),min:Number(p.hour)*60+Number(p.minute),date:p.year+'-'+String(p.month).padStart(2,'0')+'-'+String(p.day).padStart(2,'0')}}
function osmPeriods(hours){
 if(hours==='24/7')return [[0,WEEK_MIN]];
 if(typeof hours!=='string'||!hours.trim())return null;
 const ranges=[];
 for(const section of hours.split(';')){
 const m=section.trim().match(/^(?:(Su|Mo|Tu|We|Th|Fr|Sa)(?:-(Su|Mo|Tu|We|Th|Fr|Sa))?\s+)?(\d{2}:\d{2}-\d{2}:\d{2}(?:,\s*\d{2}:\d{2}-\d{2}:\d{2})*)$/);if(!m)return null;
 const start=m[1]?WEEK.indexOf(m[1]):0,end=m[2]?WEEK.indexOf(m[2]):m[1]?start:6;
 for(const span of m[3].split(',')){
 const [a,b]=span.trim().split('-').map(s=>{const [h,n]=s.split(':').map(Number);return n<60&&h<=24&&(h!==24||n===0)?h*60+n:NaN});
 if(!Number.isFinite(a)||!Number.isFinite(b)||a===b||a===1440)return null;
 for(let d=0;d<7;d++)if(start<=end?d>=start&&d<=end:d>=start||d<=end)ranges.push([d*1440+a,d*1440+b+(b<a?1440:0)]);
 }}
 return ranges;
}
function googlePeriods(periods){
 if(!Array.isArray(periods))return null;
 const ranges=[];
 for(const p of periods){
  if(!p.open||!Number.isInteger(p.open.day))return null;
  if(!p.close){if(p.open.day===0&&(p.open.hour??0)===0&&(p.open.minute??0)===0)return [[0,WEEK_MIN]];return null}
  const minute=x=>x.day*1440+(x.hour??0)*60+(x.minute??0);
  const a=minute(p.open),b=minute(p.close);if(!Number.isFinite(a)||!Number.isFinite(b))return null;
  ranges.push([a,b<=a?b+WEEK_MIN:b]);
 }return ranges;
}
function isOpenAt(ranges,position){
 if(ranges===null)return null;return ranges.some(([a,b])=>[position,position+WEEK_MIN,position-WEEK_MIN].some(t=>t>=a&&t<b));
}
export function osmOpen(hours,date=new Date()){const p=local(date);return isOpenAt(osmPeriods(hours),p.day*1440+p.min)}
// Full stay rather than just opening at the departure instant. Check each local minute,
// which also handles midnight and Israel's daylight-saving transitions.
export function visitOpen(venue,arrival,stay){
 const ranges=venue.source==='Google Maps'?googlePeriods(venue.currentPeriods??venue.regularPeriods):osmPeriods(venue.rawHours);
 if(ranges===null)return null;
 const formatter=new Intl.DateTimeFormat('en-US',{timeZone:TZ,weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 for(let i=0;i<Math.max(1,stay);i++){
  const p=Object.fromEntries(formatter.formatToParts(new Date(+arrival+i*60000)).map(x=>[x.type,x.value]));
  if(!isOpenAt(ranges,WEEK.indexOf(p.weekday.slice(0,2))*1440+Number(p.hour)*60+Number(p.minute)))return false;
 }
 return true;
}
export function safeUrl(value){try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)?u.href:null}catch{return null}}
export function rank(p){return Number.isFinite(p.rating)?(p.rating*p.reviews+4.2*30)/(p.reviews+30):0}
function bookingProvider(url){
 if(!url)return null;
 const host=new URL(url).hostname;
 if(/(^|\.)ontopo\.(com|co\.il)$/i.test(host))return 'Ontopo';
 if(/(^|\.)tabitisrael\.co\.il$/i.test(host)||/(^|\.)tabitorder\.co\.il$/i.test(host))return 'Tabit';
 if(/(^|\.)rest\.co\.il$/i.test(host)&&new URL(url).pathname.includes('reservation'))return 'Rest';
 return null;
}
const booking=(...urls)=>urls.map(safeUrl).find(u=>u&&bookingProvider(u))||null;
function phoneNumber(value){const n=String(value||'').replace(/[^+0-9]/g,'');return /^\+?\d{7,15}$/.test(n)?n:null}
function closingLocal(p,arrival){
 const ranges=p.source==='Google Maps'?googlePeriods(p.currentPeriods??p.regularPeriods):osmPeriods(p.rawHours);
 if(!ranges)return null;
 const localDate=local(arrival),position=localDate.day*1440+localDate.min;
 const ends=ranges.filter(([a,b])=>b-a<WEEK_MIN&&[position,position+WEEK_MIN,position-WEEK_MIN].some(t=>t>=a&&t<b)).map(([,b])=>b);
 if(!ends.length)return null;
 const end=Math.max(...ends)%1440;return String(Math.floor(end/60)).padStart(2,'0')+':'+String(end%60).padStart(2,'0');
}
export function googleVenue(p,kind){
 const photo=p.photos?.find(x=>x.name),types=new Set([p.primaryType,...(p.types||[])]),vibes=[];
 if(types.has('wine_bar')||p.servesWine===true)vibes.push('wine');if(types.has('cocktail_bar')||p.servesCocktails===true)vibes.push('cocktails');if(['pub','beer_garden','brewpub','brewery','bar_and_grill'].some(t=>types.has(t)))vibes.push('pub');if(p.outdoorSeating===true)vibes.push('outside');
 return {id:p.id,source:'Google Maps',name:p.displayName?.text||'',kind:types.has('cafe')||types.has('coffee_shop')||kind==='cafe'?'cafe':'bar',lat:p.location?.latitude,lng:p.location?.longitude,address:p.formattedAddress||'',rating:p.rating??null,reviews:p.userRatingCount??0,open:p.currentOpeningHours?.openNow??null,hours:p.currentOpeningHours?.weekdayDescriptions||p.regularOpeningHours?.weekdayDescriptions||[],currentPeriods:p.currentOpeningHours?.periods,regularPeriods:p.regularOpeningHours?.periods,price:p.priceLevel||null,vibes,website:safeUrl(p.websiteUri),menu:null,booking:booking(p.websiteUri),bookingProvider:bookingProvider(safeUrl(p.websiteUri)),phone:phoneNumber(p.internationalPhoneNumber||p.nationalPhoneNumber),reservable:typeof p.reservable==='boolean'?p.reservable:null,maps:safeUrl(p.googleMapsUri),photo:photo?.name?{url:'/api/photo?name='+encodeURIComponent(photo.name),credits:(photo.authorAttributions||[]).map(a=>({name:a.displayName,url:safeUrl(a.uri?.startsWith('//')?'https:'+a.uri:a.uri)})),sourceUrl:safeUrl(photo.googleMapsUri),flagUrl:safeUrl(photo.flagContentUri)}:null,attributions:(p.attributions||[]).map(a=>({name:a.provider,url:safeUrl(a.providerUri)})).filter(a=>a.name)};
}
export function osmVenue(p,date=new Date()){
 const t=p.tags||{},c=p.center||p,vibes=[];
 if(t['drink:wine']==='yes'||t.bar==='wine')vibes.push('wine');if(t.cocktails==='yes'||t['drink:cocktail']==='yes'||t.bar==='cocktail')vibes.push('cocktails');if(t.amenity==='pub')vibes.push('pub');if(t.outdoor_seating==='yes')vibes.push('outside');if(t.view==='sea'||t.waterfront==='yes')vibes.push('sea');
 return {id:'osm:'+p.type+':'+p.id,source:'OpenStreetMap',name:t['name:he']||t.name||t['name:en']||'',kind:t.amenity==='cafe'?'cafe':'bar',lat:c.lat,lng:c.lon,address:[t['addr:street'],t['addr:housenumber'],t['addr:city']].filter(Boolean).join(' '),rating:null,reviews:0,open:osmOpen(t.opening_hours,date),rawHours:t.opening_hours,hours:t.opening_hours?[t.opening_hours]:[],price:null,vibes,website:safeUrl(t.website||t['contact:website']),menu:safeUrl(t.menu||t['contact:menu']),booking:booking(t['reservation:website'],t.website,t['contact:website']),maps:null,photo:null,commonsFile:commonsFile(t)};
}
const nameKey=s=>String(s||'').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
export function dedupe(list){
 const out=[],seen=new Set();
 for(const p of list){
  if(!p.name||!Number.isFinite(p.lat)||!Number.isFinite(p.lng)||seen.has(p.id))continue;
  seen.add(p.id);const duplicate=out.findIndex(q=>nameKey(q.name)===nameKey(p.name)&&distance(q,p)<.15);
  if(duplicate<0){out.push(p);continue}
  const q=out[duplicate],rich=v=>Number(!!v.photo)*5+Number(v.rating!=null)*4+Number(!!v.address)+Number(!!v.rawHours||!!v.currentPeriods)+Number(!!v.website);
  if(rich(p)>rich(q)||rich(p)===rich(q)&&p.reviews>q.reviews)out[duplicate]=p;
 }
 return out;
}
export function applyVisit(p,s){
 if(!Array.isArray(p.drives)||p.drives.length!==(s.secondOrigin?2:1)||p.drives.some(d=>!d||!Number.isFinite(d.minutes)||d.minutes>s.minutes))return null;
 const minutes=Math.max(...p.drives.map(d=>d.minutes)),arrival=new Date(+new Date(s.departure)+minutes*60000),leave=new Date(+arrival+s.stay*60000);
 const visitStatus=visitOpen(p,arrival,s.stay),arrivalStatus=visitOpen(p,arrival,1);
 const {rawHours,currentPeriods,regularPeriods,...place}=p;
 return {...place,minutes,km:p.drives[0].km,arrivalAt:arrival.toISOString(),leaveAt:leave.toISOString(),visitStatus,arrivalStatus,closesAtLocal:arrivalStatus===true?closingLocal(p,arrival):null,imbalance:p.drives.length===2?Math.abs(p.drives[0].minutes-p.drives[1].minutes):0};
}
