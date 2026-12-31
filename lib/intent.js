// Constrained intent extraction, independent of venue data and location.
export const INTENT_SCHEMA={type:'object',properties:{
 kind:{type:'string',enum:['all','bar','cafe']},minutes:{type:'integer',minimum:5,maximum:120},
 stay:{type:'integer',enum:[30,60,90,120,180]},departure:{type:'string',description:'now, or an ISO 8601 instant with timezone between now and 48 hours in the future'},
 vibe:{type:'string',enum:['all','wine','cocktails','outside','pub','sea']},budget:{type:'string',enum:['all','1','2','3']},
 minRating:{type:'number',minimum:0,maximum:5},maxKm:{type:'number',minimum:0,maximum:100},openOnly:{type:'boolean'},
 },required:['kind','minutes','stay','departure','vibe','budget','minRating','maxKm','openOnly']};
const def={kind:'all',minutes:30,stay:60,departure:'now',vibe:'all',budget:'all',minRating:4,maxKm:0,openOnly:true};
const pick=(array,x,d)=>array.includes(x)?x:d;
const validNumber=(x,min,max,d)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max?x:d;
export function validateIntent(raw,now=new Date()){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid intent');
 const d=raw.departure==='now'?now:new Date(raw.departure);
 const departure=Number.isFinite(+d)&&+d>=+now-120000&&+d<=+now+48*3600000?new Date(Math.max(+now,+d)).toISOString():now.toISOString();
 return {kind:pick(['all','bar','cafe'],raw.kind,def.kind),minutes:Math.round(validNumber(raw.minutes,5,120,def.minutes)),stay:pick([30,60,90,120,180],raw.stay,def.stay),departure,
 vibe:pick(['all','wine','cocktails','outside','pub','sea'],raw.vibe,def.vibe),budget:pick(['all','1','2','3'],raw.budget,def.budget),
 minRating:validNumber(raw.minRating,0,5,def.minRating),maxKm:validNumber(raw.maxKm,0,100,0),openOnly:typeof raw.openOnly==='boolean'?raw.openOnly:true};
}
const parts=(date)=>Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date).map(x=>[x.type,x.value]));
function localTime(now,h,m,tomorrow=false){
 const p=parts(now);let dest=Date.parse(p.year+'-'+p.month+'-'+p.day+'T'+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':00Z')+(tomorrow?86400000:0);
 let instant=dest;
 for(let i=0;i<3;i++){const q=parts(new Date(instant));instant+=dest-Date.parse(q.year+'-'+q.month+'-'+q.day+'T'+q.hour+':'+q.minute+':00Z')}
 return new Date(instant);
}
export function localIntent(query,now=new Date()){
 const t=query.trim().toLowerCase(),raw={...def};
 const cafe=/בית קפה|בתי קפה|קפה|coffee|café|cafe/.test(t),bar=/(?:^|\s)(?:ב?בר(?:ים)?|פאב(?:ים)?)(?:\s|$|[,.!?])|קוקטייל|יין|\bbar\b|\bpub\b/.test(t);
 raw.kind=cafe&&bar?'all':bar?'bar':cafe?'cafe':'all';
 const duration=t.match(/(?:עד|גג|מקסימום|בטווח|עד ל)?\s*(\d{1,3})\s*(?:דק[׳'"]?|דקות|minutes)/);
 if(duration)raw.minutes=+duration[1];else if(/שעה וחצי/.test(t))raw.minutes=90;else if(/חצי שעה/.test(t))raw.minutes=30;else if(/(?:עד|גג|מקסימום)\s*(?:ל)?שעה/.test(t))raw.minutes=60;
 const km=t.match(/(\d{1,3}(?:\.\d+)?)\s*(?:ק[״"']?מ|קילומטר|km)/);if(km)raw.maxKm=+km[1];
 const rating=t.match(/(?:דירוג|ציון|rating)\s*(?:מעל|לפחות|של|מ)?\s*(\d(?:\.\d)?)/);if(rating)raw.minRating=+rating[1];if(/בלי דירוג|כל הדירוגים/.test(t))raw.minRating=0;
 if(/קוקטייל/.test(t))raw.vibe='cocktails';else if(/בר יין/.test(t))raw.vibe='wine';else if(/בחוץ|חצר/.test(t))raw.vibe='outside';else if(/ים|חוף/.test(t)&&/ליד|נוף|על הים|בחוף/.test(t))raw.vibe='sea';else if(/פאב/.test(t))raw.vibe='pub';
 if(/זול|לא יקר|תקציב נמוך/.test(t))raw.budget='2';if(/גם סגור|לא משנה אם פתוח/.test(t))raw.openOnly=false;
 const hh=t.match(/(?:ב(?:שעה)?\s*|בשעה\s+|מחר\s+)(\d{1,2})(?::(\d{2}))?(?!\d)/),clock=t.match(/\b(\d{1,2}):(\d{2})\b/),match=clock||hh;
 let departure=now;
 if(/בעוד חצי שעה/.test(t))departure=new Date(+now+30*60000);else if(/בעוד שעה/.test(t))departure=new Date(+now+60*60000);
 else if(/בעוד שעתיים/.test(t))departure=new Date(+now+120*60000);
 else if(match){let h=+match[1],m=+(match[2]||0);if(h<12&&/ערב|לילה/.test(t))h+=12;if(h>=0&&h<24&&m<60)departure=localTime(now,h,m,/מחר/.test(t));}
 else{let hour=({'שש':18,'שבע':19,'שמונה':20,'תשע':21,'עשר':22})[t.match(/ב(שש|שבע|שמונה|תשע|עשר)(?:\s|$)/)?.[1]];if(hour!==undefined)departure=localTime(now,hour,0,/מחר/.test(t));else if(/הערב|בערב|מחר/.test(t)){const next=localTime(now,18,0,/מחר/.test(t));if(+next>+now)departure=next;}}
 raw.departure=departure.toISOString();
 return validateIntent(raw,now);
}

export function excludeNamedAreas(query){
 const areas=[];
 const blocked=/ערבי|יהודי|בדואי|דרוזי|נוצרי|מוסלמי|פלסטיני|אתיופי|רוסי|אתני|מגזר|כפרים|יישובים|ערים|אוכלוס|arab|jewish|muslim|christian|druze|ethni|population/i;
 for(const match of String(query||'').matchAll(/(?:בלי אזור|ללא אזור|לא ביישוב|לא בעיר)\s+["״]?([^"״,.;!?\n]{2,45})["״]?/gu)){
  const name=match[1].trim();
  if(!blocked.test(name)&&/^[\p{L}\p{N}\s'׳-]+$/u.test(name)&&!areas.includes(name))areas.push(name);
 }
 return areas.slice(0,5);
}
