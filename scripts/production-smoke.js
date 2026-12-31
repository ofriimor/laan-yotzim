// Explicit, metered live smoke check. Uses only a public town centre, never a user's GPS.
const base=(process.env.SMOKE_BASE_URL||'https://laan-yotzim-beta.vercel.app').replace(/\/$/,'');
const req=async(path,body)=>{const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(35000)});return {http:r.status,...await r.json()}};
const i=await req('/api/interpret',{query:'בר פתוח עכשיו עד 20 דקות נסיעה עם דירוג מעל 4.3'});
console.log('Gemini:',i.http,i.parser,i.model??i.reason??'');
const g=await req('/api/search',{lat:32.32778,lng:34.88861,kind:'bar',minutes:20,stay:60,minRating:4.3,openOnly:true});
console.log('Places:',g.http,g.code??g.source??'',g.venues?.length??0);
if(g.venues?.length){const bad=g.venues.filter(p=>!p.photo?.url||p.rating<4.3||p.minutes>20||p.arrivalStatus!==true);console.log('Quality violations:',bad.length);if(bad.length)process.exitCode=1;
 const first=g.venues.find(v=>v.photo?.url);if(first){const image=await fetch(new URL(first.photo.url,base),{signal:AbortSignal.timeout(15000)});console.log('First photo:',image.status,image.headers.get('content-type'));if(!image.ok||!image.headers.get('content-type')?.startsWith('image/'))process.exitCode=1;}else console.log('Photo metadata not returned by Google.');
}else process.exitCode=1;
if(i.parser!=='gemini'||g.http!==200)process.exitCode=1;
