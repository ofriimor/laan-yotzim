const WEEK=['Su','Mo','Tu','We','Th','Fr','Sa'];
export const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
export function distance(a,b) {const r=Math.PI/180, dlat=(a.lat-b.lat)*r,dlng=(a.lng-b.lng)*r;return 6371*2*Math.asin(Math.min(1,Math.sqrt(Math.sin(dlat/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dlng/2)**2)))}
export function normalizeSearch(body) {
 if(!body || typeof body.lat!=='number'||typeof body.lng!=='number'||!Number.isFinite(body.lat)||!Number.isFinite(body.lng)||body.lat < -90||body.lat>90||body.lng< -180||body.lng>180) throw Error('יש לבחור מיקום תקין');
 const minutes=Number(body.minutes);
 if(![15,30,45,60,90].includes(minutes)) throw Error('טווח נסיעה לא תקין');
 if(!['all','bar','cafe'].includes(body.kind)) throw Error('סוג מקום לא תקין');
 return {lat:body.lat,lng:body.lng,minutes,kind:body.kind};
}
// Conservative parser: basic daily ranges only; unusual hours / PH rules remain unknown.
export function osmOpen(hours, date=new Date()) {
 if(hours==='24/7') return true;
 if(typeof hours!=='string'||!hours.trim()) return null;
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Jerusalem',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date).map(x=>[x.type,x.value]));
 const day=WEEK.indexOf(p.weekday.slice(0,2)), now=Number(p.hour)*60+Number(p.minute);
 let open=false;
 for(const section of hours.split(';')) {
  const m=section.trim().match(/^(?:(Su|Mo|Tu|We|Th|Fr|Sa)(?:-(Su|Mo|Tu|We|Th|Fr|Sa))?\s+)?(\d{2}:\d{2}-\d{2}:\d{2}(?:,\s*\d{2}:\d{2}-\d{2}:\d{2})*)$/);
  if(!m)return null;
  const start=m[1]?WEEK.indexOf(m[1]):0,end=m[2]?WEEK.indexOf(m[2]):m[1]?start:6;
  const applies=d=>start<=end?d>=start&&d<=end:d>=start||d<=end;
  for(const span of m[3].split(',')) {
   const [a,b]=span.trim().split('-').map(s=>{const [h,n]=s.split(':').map(Number);return n<60&&h<=24&&(h!==24||n===0)?h*60+n:NaN});
   if(!Number.isFinite(a)||!Number.isFinite(b)||a===b||a===1440)return null;
   if(b>a && applies(day)&&now>=a&&now<b)open=true;
   if(b<a&&((applies(day)&&now>=a)||(applies((day+6)%7)&&now<b)))open=true;
  }
 }
 return open;
}
export function safeUrl(value){try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)?u.href:null}catch{return null}}
export function rank(place) {
 return Number.isFinite(place.rating)?(place.rating*place.reviews+4.2*30)/(place.reviews+30):0;
}
export function googleVenue(p,kind) {
 const photo=p.photos?.[0];
 const category=(p.primaryType==='cafe'||p.primaryType==='coffee_shop'||kind==='cafe')?'cafe':'bar';
 const coords={lat:p.location?.latitude,lng:p.location?.longitude};
 return {id:p.id,source:'Google Maps',name:p.displayName?.text||'',kind:category,...coords,address:p.formattedAddress||'',rating:p.rating??null,reviews:p.userRatingCount??0,open:p.currentOpeningHours?.openNow??null,hours:p.regularOpeningHours?.weekdayDescriptions||[],price:p.priceLevel||null,website:safeUrl(p.websiteUri),menu:null,maps:safeUrl(p.googleMapsUri),photo:photo?.name?{url:'/api/photo?name='+encodeURIComponent(photo.name),credits:(photo.authorAttributions||[]).map(a=>({name:a.displayName,url:safeUrl(a.uri?.startsWith('//')?'https:'+a.uri:a.uri)}))}:null};
}
export function osmVenue(p,date=new Date()) {
 const t=p.tags||{}, c=p.center||p;
 return {id:'osm:'+p.type+':'+p.id,source:'OpenStreetMap',name:t['name:he']||t.name||t['name:en']||'',kind:t.amenity==='cafe'?'cafe':'bar',lat:c.lat,lng:c.lon,address:[t['addr:street'],t['addr:housenumber'],t['addr:city']].filter(Boolean).join(' '),rating:null,reviews:0,open:osmOpen(t.opening_hours,date),hours:t.opening_hours?[t.opening_hours]:[],price:null,website:safeUrl(t.website||t['contact:website']),menu:safeUrl(t.menu||t['contact:menu']),maps:null,photo:null};
}
export function dedupe(list){const seen=new Set();return list.filter(p=>{if(!p.name||!Number.isFinite(p.lat)||!Number.isFinite(p.lng)||seen.has(p.id))return false;seen.add(p.id);return true})}
