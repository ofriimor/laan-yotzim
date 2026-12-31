const $=id=>document.getElementById(id);
const app={gps:null,venues:[],active:null,loaded:false,visible:12,saved:new Set(),eligible:[]};
try{app.saved=new Set(JSON.parse(localStorage.getItem('laan-yotzim:saved-ids')||'[]'))}catch{}
const vibes={wine:'בר יין',cocktails:'קוקטיילים',outside:'ישיבה בחוץ',pub:'פאב',sea:'ליד המים'};
const prices={PRICE_LEVEL_FREE:0,PRICE_LEVEL_INEXPENSIVE:1,PRICE_LEVEL_MODERATE:2,PRICE_LEVEL_EXPENSIVE:3,PRICE_LEVEL_VERY_EXPENSIVE:4};
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
function link(text,url,cls='nav-button'){const a=el('a',cls,text);try{const u=new URL(url,location.origin);if(['https:','http:'].includes(u.protocol))a.href=u.href}catch{}a.target='_blank';a.rel='noopener noreferrer';return a}
const time=d=>new Intl.DateTimeFormat('he-IL',{timeZone:'Asia/Jerusalem',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(d));
function svgIcon(name){const paths={heart:'<path d="M20.8 8.6c0 4.6-8.8 10-8.8 10S3.2 13.2 3.2 8.6c0-4.3 5.5-6.1 8.8-2.3 3.3-3.8 8.8-2 8.8 2.3Z" stroke-width="1.7" stroke-linejoin="round"/>',car:'<path d="m5 10 1.5-4h11L19 10M4 10h16v7H4zm2 7v2m12-2v2M7 13h1m8 0h1" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4" stroke-linecap="round"/>',alert:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4v.1" stroke-linecap="round"/>'};const template=document.createElement('template');template.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">'+paths[name]+'</svg>';return template.content.firstElementChild}
function status(head,detail,icon='search'){$('status').hidden=false;$('status').classList.remove('initial-state');const body=el('div'),symbol=el('span','status-icon');symbol.append(svgIcon(icon==='!'?'alert':'search'));symbol.firstElementChild.setAttribute('width','24');symbol.firstElementChild.setAttribute('height','24');body.append(el('p','',head),el('small','',detail));$('status').replaceChildren(symbol,body)}
const prompts={bar:'למשל, בר יין פתוח הערב עד חצי שעה נסיעה…',cafe:'למשל, בית קפה פתוח עם ישיבה בחוץ…'};
const choice=()=>document.querySelector('input[name=kind]:checked')?.value||'all';
for(const radio of document.querySelectorAll('[name=kind]'))radio.addEventListener('change',()=>{
 $('query').placeholder=prompts[radio.value];$('heroArt').dataset.choice=radio.value;
 for(const drink of document.querySelectorAll('.drink[data-kind]'))drink.setAttribute('aria-pressed',String(drink.dataset.kind===radio.value));
 $('locationInfo').textContent='';
});
// The photographic hero doubles as the choice control. Both entry points share the same state.
for(const drink of document.querySelectorAll('.drink[data-kind]'))drink.addEventListener('click',()=>{
 const radio=document.querySelector('input[name=kind][value="'+drink.dataset.kind+'"]');
 if(radio&&!radio.checked){radio.checked=true;radio.dispatchEvent(new Event('change',{bubbles:true}));}
 else if(radio){radio.checked=false;$('heroArt').dataset.choice='all';$('query').placeholder='בר יין פתוח הערב, עד חצי שעה נסיעה…';drink.setAttribute('aria-pressed','false');}
});
const heroStage=document.querySelector('.hero-stage'),heroArt=$('heroArt');
if(matchMedia('(hover: hover) and (pointer: fine)').matches&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
 heroStage.addEventListener('pointermove',e=>{const r=heroStage.getBoundingClientRect();heroArt.style.setProperty('--mx',((e.clientX-r.left)/r.width-.5)*16+'px');heroArt.style.setProperty('--my',((e.clientY-r.top)/r.height-.5)*12+'px')},{passive:true});
 heroStage.addEventListener('pointerleave',()=>{heroArt.style.setProperty('--mx','0px');heroArt.style.setProperty('--my','0px')});
}
$('query').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('searchForm').requestSubmit()}});
let locating=false,pendingSearch=false,noticeTimer;
function hideLocationNotice(){clearTimeout(noticeTimer);$('locationNotice').hidden=true;}
function showLocationNotice(title,message,retry=true){
 clearTimeout(noticeTimer);$('locationNoticeTitle').textContent=title;$('locationNoticeText').textContent=message;$('locationRetry').hidden=!retry;$('locationNotice').hidden=false;
 if(!retry)noticeTimer=setTimeout(hideLocationNotice,2800);
}
$('locationDismiss').addEventListener('click',hideLocationNotice);
$('locationRetry').addEventListener('click',()=>requestLocation());
function locationState(state){
 const button=$('locate');button.classList.toggle('is-located',state==='ready');button.dataset.state=state;
 button.setAttribute('aria-busy',String(state==='loading'));
 $('locationLabel').textContent=state==='loading'?'מאתרים…':state==='ready'?'המיקום שלי':'מיקום';
 button.setAttribute('aria-label',state==='ready'?'רענון המיקום הנוכחי':'אפשרי מיקום נוכחי');
}
function requestLocation(automatic=false){
 if(locating)return;
 if(!navigator.geolocation){
  if(!automatic||pendingSearch)showLocationNotice('המיקום לא זמין','נסי לפתוח בדפדפן שתומך באיתור מיקום.');
  pendingSearch=false;return;
 }
 locating=true;hideLocationNotice();locationState('loading');
 if(!automatic&&!pendingSearch)$('locationInfo').textContent=''; 
 navigator.geolocation.getCurrentPosition(p=>{
  locating=false;app.gps={name:'המיקום שלי',lat:p.coords.latitude,lng:p.coords.longitude,capturedAt:Date.now()};
  locationState('ready');$('locationInfo').textContent='';if(!automatic&&!pendingSearch)showLocationNotice('מצאנו אותך','נחפש מקומות קרובים למיקום הנוכחי.',false);
  if(pendingSearch){pendingSearch=false;$('searchForm').requestSubmit()}
 },error=>{
  const wasPending=pendingSearch;pendingSearch=false;locating=false;if(app.gps&&Date.now()-app.gps.capturedAt>5*60000)app.gps=null;locationState(app.gps?'ready':'idle');
  if(!automatic||wasPending){$('locationInfo').textContent='';showLocationNotice('לא הצלחנו לאתר אותך',error.code===1?'אפשרי גישה למיקום בהגדרות הדפדפן, ואז נסי שוב.':'בדקי שהמיקום מופעל ונסי שוב.');}
 },{enableHighAccuracy:false,timeout:12000,maximumAge:120000});
}
$('locate').addEventListener('click',()=>requestLocation());
async function initialLocation(){
 // Native permission is requested once per tab; denied access is never retried automatically.
 let state;try{state=(await navigator.permissions?.query({name:'geolocation'}))?.state}catch{}
 if(state==='denied')return;
 if(state==='granted'){requestLocation(true);return}
 try{if(sessionStorage.getItem('laan-yotzim:location-requested'))return;sessionStorage.setItem('laan-yotzim:location-requested','1')}catch{}
 requestLocation(true);
}
initialLocation();
$('searchForm').addEventListener('submit',async e=>{
 e.preventDefault();if($('find').disabled)return;
 const kind=choice(),query=$('query').value.trim();
 if(kind==='all'&&!query){$('locationInfo').textContent='בחרי בר או בית קפה, או כתבי בקשה.';document.querySelector('input[name=kind]').focus();return}
 const a=app.gps;
 if(!a||Date.now()-a.capturedAt>5*60000){pendingSearch=true;$('locationInfo').textContent='מאפשרים מיקום לפני החיפוש…';requestLocation();return}
 const q=(kind==='all'?'':kind==='bar'?'בר. ':'בית קפה. ')+query;
 let intent,parser;
 app.venues=[];app.eligible=[];app.loaded=false;app.visible=12;$('cards').replaceChildren();for(const id of ['moreWrap','surprise','attribution'])$(id).hidden=true;
 const btn=$('find');btn.disabled=true;btn.classList.add('loading');btn.setAttribute('aria-label','מחפשים מקומות');
 $('locationInfo').textContent='';
 const showResults=()=>{$('resultSection').hidden=false;document.body.classList.add('has-results');$('resultTitle').textContent='רגע, מחפשים';$('resultSubtitle').textContent='';status('מחפשים מקומות','בודקים מקומות, זמני נסיעה ושעות פתיחה.')};
 if(!document.body.classList.contains('has-results')&&document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches){try{const transition=document.startViewTransition(showResults);await transition.updateCallbackDone}catch{showResults()}}else showResults();
 try{
  const pr=await fetch('/api/interpret',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:q.slice(0,450)})}),parsed=await pr.json();
  if(!pr.ok)throw Error(parsed.error||'לא ניתן להבין את הבקשה.');
  intent=parsed.intent;parser=parsed.parser;if(kind!=='all')intent.kind=kind;
  const request={lat:a.lat,lng:a.lng,secondOrigin:null,minutes:intent.minutes,kind:intent.kind,vibe:intent.vibe,stay:intent.stay,minRating:intent.minRating,openOnly:intent.openOnly,departure:intent.departure};
  app.active={...request,a,b:null,intent,parser};
  const r=await fetch('/api/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request)}),data=await r.json();if(!r.ok)throw Error(data.error||'לא ניתן לטעון מקומות.');
  app.venues=data.venues;app.source=data.source;app.trafficAware=data.trafficAware;app.routeTiming=data.routeTiming;app.loaded=true;app.active.departure=data.departure||intent.departure;
  $('attribution').replaceChildren();$('attribution').hidden=!data.venues.length;
  if(data.source==='Google Maps')$('attribution').append(link('Google Maps','https://maps.google.com',''));
  else $('attribution').append(link('© OpenStreetMap contributors','https://www.openstreetmap.org/copyright',''),' · ',link('OSRM','https://project-osrm.org',''));
  app.partial=!!data.partial;app.discovery=data.discovery;
  render();$('resultSection').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
 }catch(err){$('resultTitle').textContent='לא הצלחנו לחפש';$('resultSubtitle').textContent='אפשר לנסות שוב.';status('החיפוש לא הצליח',err.message,'!')}
 finally{btn.disabled=false;btn.classList.remove('loading');btn.setAttribute('aria-label','חיפוש מקומות')}
});
function maps(v){const params=new URLSearchParams({api:'1',query:v.name+' '+v.lat+','+v.lng});if(v.source==='Google Maps')params.set('query_place_id',v.id);return v.maps||'https://www.google.com/maps/search/?'+params}
const waze=v=>'https://www.waze.com/ul?ll='+encodeURIComponent(v.lat+','+v.lng)+'&navigate=yes';
const ontopo=v=>v.booking||'https://www.google.com/search?q='+encodeURIComponent('site:ontopo.com '+v.name+' '+(v.address||'ישראל'));
function photo(v,detail=false){if(!v.photo?.url)return null;const wrap=el('figure',detail?'detail-photo':'venue-photo'),im=el('img');im.src=v.photo.url;im.alt='תמונה של '+v.name;im.loading='lazy';im.addEventListener('error',()=>{wrap.replaceChildren(el('span','photo-unavailable','התמונה לא זמינה כרגע'));wrap.classList.add('photo-failed')});wrap.append(im);if(v.photo.credits?.length){const c=el('figcaption',detail?'photo-credit':'venue-photo-credit');for(const p of v.photo.credits){if(!p.name)continue;if(c.childNodes.length)c.append(' · ');c.append(p.url?link(p.name,p.url,''):el('span','',p.name))}wrap.append(c)}if(detail&&v.photo.sourceUrl)wrap.append(link('התמונה במפות',v.photo.sourceUrl,'photo-link'));if(detail&&v.photo.flagUrl)wrap.append(link('דיווח על תמונה',v.photo.flagUrl,'photo-link'));return wrap}
function bookingPath(v){
 if(v.booking)return link(v.bookingProvider?'הזמנה ב־'+v.bookingProvider:'הזמנה באתר',v.booking);
 if(v.phone){const a=el('a','nav-button','התקשרות');a.href='tel:'+v.phone;return a}
 if(v.website)return link('אתר המקום',v.website);
 return link('פרטי המקום',maps(v));
}
function bookingLabel(v){
 if(v.booking)return 'הזמנה '+(v.bookingProvider?'ב־'+v.bookingProvider:'באתר')+' · זמינות לא אומתה';
 if(v.reservable===false)return 'לפי המידע שפורסם, אין הזמנות מראש';
 if(v.reservable===true)return 'מקבל הזמנות · זמינות לא אומתה';
 if(v.phone)return 'לבדיקת הזמנה, אפשר להתקשר';
 return 'לא פורסמה דרך הזמנה מאומתת';
}
function facts(v){const row=el('div','facts');if(v.rating!==null){const r=el('span','rating');r.append(el('b','','★'),document.createTextNode(' '+v.rating.toFixed(1)+' '),el('span','reviews','('+v.reviews.toLocaleString('he-IL')+')'));row.append(r)}
 row.append(el('span',v.arrivalStatus===true?'open':v.arrivalStatus===false?'closed':'unknown',v.arrivalStatus===true?'פתוח בהגעה':v.arrivalStatus===false?'סגור בהגעה':'שעות לא מאומתות'));if(v.arrivalStatus===true&&v.closesAtLocal)row.append(el('span','closing-time','עד '+v.closesAtLocal));if(v.arrivalStatus===true&&v.visitStatus===false)row.append(el('span','closing-soon','נסגר במהלך הבילוי'));
 if(Object.hasOwn(prices,v.price))row.append(el('span','price',prices[v.price]===0?'חינם':'₪'.repeat(prices[v.price])));return row}
const kmText=km=>Number.isFinite(km)?' · '+km.toLocaleString('he-IL',{maximumFractionDigits:1})+' ק״מ':'';
function travel(v){if(app.active.b)return app.active.a.name+' '+v.drives[0].minutes+' דק׳'+kmText(v.drives[0].km)+' · '+app.active.b.name+' '+v.drives[1].minutes+' דק׳'+kmText(v.drives[1].km);return (v.routeTiming==='current'?'כעת כ־':'')+v.minutes+' דק׳ נסיעה'+kmText(v.km)}
function save(v,btn){if(app.saved.has(v.id))app.saved.delete(v.id);else app.saved.add(v.id);try{localStorage.setItem('laan-yotzim:saved-ids',JSON.stringify([...app.saved]))}catch{}btn.setAttribute('aria-pressed',String(app.saved.has(v.id)))}
function card(v){const art=el('article','venue'),image=photo(v),body=el('div','venue-info'),top=el('div','venue-top');top.append(v.kind==='bar'?'בר':'בית קפה');if(v.vibes?.length)top.append(' · '+v.vibes.map(k=>vibes[k]).filter(Boolean).join(' · '));const saveBtn=el('button','save');saveBtn.append(svgIcon('heart'));saveBtn.setAttribute('aria-label','שמירת '+v.name);saveBtn.setAttribute('aria-pressed',String(app.saved.has(v.id)));saveBtn.addEventListener('click',()=>save(v,saveBtn));
 const identity=el('div','venue-identity');identity.append(top,el('h3','venue-name',v.name));if(v.address)identity.append(el('p','venue-address',v.address));identity.append(facts(v));const utility=el('div','venue-utility'),drive=el('div','drive-block');drive.append(svgIcon('car'),el('b','',travel(v)),el('span','','· הגעה '+time(v.arrivalAt)));utility.append(drive,el('p','booking-status',bookingLabel(v)));const buttons=el('div','venue-actions'),details=el('button','details-button','פרטים והזמנה');details.addEventListener('click',()=>showDetail(v));buttons.append(details,link('Waze',waze(v)));if(v.menu)buttons.append(link('תפריט',v.menu));utility.append(buttons);if(v.attributions?.length){const a=el('div','card-attribution');for(const x of v.attributions)a.append(x.url?link(x.name,x.url,''):el('span','',x.name),' ');utility.append(a)}body.append(identity,utility);if(image){image.addEventListener('click',()=>showDetail(v));image.classList.add('clickable-photo');art.append(image)}art.append(body,saveBtn);return art}
function render(){if(!app.loaded)return;
 const intent=app.active.intent,{vibe,budget,minRating,maxKm,openOnly}=intent,exclusions=intent.excludeAreas||[];
 const normalized=value=>String(value||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const outsideExcluded=v=>!exclusions.some(area=>(' '+normalized(v.address)+' ').includes(' '+normalized(area)+' '));
 const sorted=app.venues.filter(v=>(!openOnly||v.arrivalStatus===true)&&(app.source!=='Google Maps'||!minRating||v.rating>=minRating)&&(!maxKm||v.drives.every(d=>Number.isFinite(d.km)&&d.km<=maxKm))&&(vibe==='all'||v.vibes?.includes(vibe))&&(budget==='all'||Object.hasOwn(prices,v.price)&&prices[v.price]<=Number(budget))&&outsideExcluded(v)).sort((a,b)=>Number(b.arrivalStatus===true)-Number(a.arrivalStatus===true)||(b.rating??0)-(a.rating??0)||b.reviews-a.reviews||a.minutes-b.minutes);
 app.eligible=sorted;$('attribution').hidden=!sorted.length;$('resultTitle').textContent=sorted.length?sorted.length+' מקומות שמתאימים לך':'לא מצאנו התאמה';$('resultSubtitle').textContent=({bar:'ברים',cafe:'בתי קפה',all:'ברים ובתי קפה'}[app.active.kind])+' · עד '+app.active.minutes+' דק׳'+(maxKm?' / '+maxKm+' ק״מ':'')+' · יציאה '+time(app.active.departure);
 $('cards').replaceChildren(...sorted.slice(0,app.visible).map(card));$('moreWrap').hidden=sorted.length<=app.visible;$('surprise').hidden=!sorted.length;
 if(sorted.length){$('status').hidden=true;if(app.routeTiming==='current')status('זמני נסיעה לפי התנועה כעת','התנועה במועד היציאה עשויה להשתנות.');else if(app.partial)status('חלק מהמקומות לא נטענו','אפשר לנסות שוב כדי להרחיב את החיפוש.')}else{const reason=app.venues.length?'אפשר לנסות בקשה קצת פחות ספציפית. למקומות רבים אין מידע מלא.':app.discovery?.returned===0?'Google Maps לא החזיר כרגע מקומות באזור החיפוש. נסי שוב או בחרי טווח אחר.':'לא נמצאו מקומות בטווח הנסיעה. נסי להגדיל את הטווח.';status('אין התאמה לבקשה',reason)}
}
$('more').addEventListener('click',()=>{app.visible+=12;render()});$('surprise').addEventListener('click',()=>{const pool=app.eligible.filter(v=>v.arrivalStatus===true).slice(0,8);if(!pool.length){status('לא ניתן לבחור מקום פתוח בוודאות','אפשר לשנות את שעות הבילוי או את אזור החיפוש.');return}showDetail(pool[Math.floor(Math.random()*pool.length)],true)});
function showDetail(v,surprise=false){const box=$('detailContent'),body=el('div','detail-body'),close=el('button','close','×');close.setAttribute('aria-label','סגירה');close.addEventListener('click',()=>$('detail').close());const h=el('h2','',v.name);h.id='detailName';body.append(close);if(surprise)body.append(el('p','', 'הבחירה שלנו מתוך המקומות המתאימים'));body.append(h,facts(v));if(v.address)body.append(el('p','',v.address));body.append(el('p','drive',travel(v)),el('p','','זמן הבילוי המשוער: '+time(v.arrivalAt)+' – '+time(v.leaveAt)));
 const actions=el('div','detail-links');actions.append(bookingPath(v),link('ניווט ב-Waze',waze(v)),link('Google Maps',maps(v)));if(!v.booking)actions.append(link('חיפוש באונטופו',ontopo(v)));if(v.menu)actions.append(link('תפריט',v.menu));else actions.append(link('חיפוש תפריט','https://www.google.com/search?q='+encodeURIComponent(v.name+' '+(v.address||'')+' תפריט')));if(v.website)actions.append(link('אתר המקום',v.website));body.append(el('p','booking-status',bookingLabel(v)),actions,el('p','','שעות פנויות לשולחן לא אומתו.'+(v.menu?'':' תפריט ישיר לא פורסם; אפשר לחפש באתר המקום או במפות.')));
 const hours=el('section','hours');hours.append(el('h3','','שעות פתיחה'));if(v.hours?.length){const list=el('ul');for(const h of v.hours)list.append(el('li','',h));hours.append(list)}else hours.append(el('p','','אין שעות פתיחה שפורסמו. מומלץ לוודא מול המקום.'));body.append(hours);if(v.attributions?.length){const a=el('p','detail-attribution');for(const x of v.attributions)a.append(x.url?link(x.name,x.url,''):el('span','',x.name),' ');body.append(a)}if(v.source==='Google Maps')body.append(link('Google Maps','https://maps.google.com','detail-attribution'));const image=photo(v,true);box.replaceChildren(...(image?[image,body]:[body]));$('detail').showModal()}
$('detail').addEventListener('click',e=>{if(e.target===$('detail'))$('detail').close()});
