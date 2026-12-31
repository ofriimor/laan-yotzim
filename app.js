const $=id=>document.getElementById(id);
const CITIES=[['כפר יונה',32.3167,34.9333],['נתניה',32.3215,34.8532],['תל אביב',32.0853,34.7818],['הרצליה',32.1663,34.8433],['רעננה',32.1848,34.8713],['כפר סבא',32.178,34.9066],['רמת השרון',32.1394,34.839],['חדרה',32.434,34.9197],['זכרון יעקב',32.573,34.95],['חיפה',32.794,34.9896],['רמת גן',32.0684,34.8248],['פתח תקווה',32.084,34.8878],['ראשון לציון',31.973,34.7925],['רחובות',31.8928,34.8113],['ירושלים',31.7683,35.2137],['באר שבע',31.252,34.7915],['טבריה',32.7922,35.5312],['קריית שמונה',33.207,35.5697],['עפולה',32.6104,35.2879],['אילת',29.5577,34.9519],['מודיעין',31.896,35.009],['אשדוד',31.8044,34.6553],['אשקלון',31.6688,34.5743],['יקנעם',32.659,35.11],['נהריה',33.005,35.095],['בית שמש',31.747,34.989],['גבעתיים',32.07,34.81]];
const app={origin:null,venues:[],source:null,visible:12,active:null,loaded:false,saved:new Set()};
try{app.saved=new Set(JSON.parse(localStorage.getItem('laan-yotzim:saved-ids')||'[]'))}catch{}
function element(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el}
function safeUrl(v){try{const u=new URL(v,location.origin);return ['http:','https:'].includes(u.protocol)?u.href:null}catch{return null}}
function link(text,url,cls='nav-button'){const a=element('a',cls,text);a.href=safeUrl(url)||'#';a.target='_blank';a.rel='noopener noreferrer';return a}
function setStatus(head,detail='',symbol='↗'){const box=$('status');box.hidden=false;box.replaceChildren(element('span','status-symbol',symbol),element('p','',head),element('small','',detail))}
function quality(v){return v.rating==null?0:(v.rating*v.reviews+4.2*30)/(v.reviews+30)}
function maps(v){const params=new URLSearchParams({api:'1',query:v.name+' '+v.lat+','+v.lng});if(v.source==='Google Maps')params.set('query_place_id',v.id);return v.maps||'https://www.google.com/maps/search/?'+params.toString()}
function waze(v){return 'https://www.waze.com/ul?ll='+encodeURIComponent(v.lat+','+v.lng)+'&navigate=yes'}
function openLabel(v){return v.open===true?'פתוח עכשיו':v.open===false?'סגור עכשיו':'שעות לא ידועות'}
function originCity(i){if(i==='gps'){if(app.gps){app.origin=app.gps;$('locationInfo').textContent='המיקום זוהה.';}return;}const c=CITIES[Number(i)];app.origin=i!==''&&c?{name:c[0],lat:c[1],lng:c[2]}:null;$('locationInfo').textContent=app.origin?'החיפוש יתחיל ממרכז '+app.origin.name+'.':''}
for(const [i,c] of CITIES.entries()){$('city').append(new Option(c[0],String(i)))}
$('city').addEventListener('change',e=>originCity(e.target.value));
$('locate').addEventListener('click',()=>{
 if(!navigator.geolocation){$('locationInfo').textContent='זיהוי מיקום אינו זמין בדפדפן. אפשר לבחור עיר.';return}
 $('locate').disabled=true;$('locationInfo').textContent='מחפש מיקום…';
 navigator.geolocation.getCurrentPosition(p=>{
  app.origin={name:'המיקום שלי',lat:p.coords.latitude,lng:p.coords.longitude};app.gps=app.origin;if(!$('city').querySelector('option[value="gps"]'))$('city').append(new Option('המיקום שלי','gps'));$('city').value='gps';$('locationInfo').textContent='המיקום זוהה. אפשר להמשיך לחיפוש.';$('locate').disabled=false;
 },()=>{$('locationInfo').textContent='לא הצלחנו לזהות מיקום. אפשר לבחור עיר.';$('locate').disabled=false},{enableHighAccuracy:false,timeout:10000,maximumAge:120000})
});
$('searchForm').addEventListener('submit',async e=>{
 e.preventDefault();if(!app.origin){$('locationInfo').textContent='יש לבחור עיר או לזהות מיקום.';return}
 const form=new FormData(e.currentTarget),minutes=Number(form.get('minutes')),kind=form.get('kind');
 app.active={...app.origin,minutes,kind};app.venues=[];app.loaded=false;app.visible=12;$('cards').replaceChildren();$('filters').hidden=true;$('moreWrap').hidden=true;$('providerBadge').hidden=true;$('attribution').hidden=true;
 $('find').disabled=true;$('find').firstChild.textContent='מחפשים מקומות… ';setStatus('בודקים מה אפשר למצוא','מחשבים זמני נסיעה ממיקומך.','⌛');
 $('resultTitle').textContent='המקומות בסביבה שלך';$('resultSubtitle').textContent='בודקים מקומות עד '+minutes+' דקות נסיעה';
 try{
  const r=await fetch('/api/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({lat:app.origin.lat,lng:app.origin.lng,minutes,kind})});
  const data=await r.json();if(!r.ok)throw Error(data.error||'לא ניתן לטעון מקומות.');
  app.venues=data.venues;app.source=data.source;app.trafficAware=data.trafficAware;app.unrouted=data.unrouted;app.loaded=true;
  $('providerBadge').textContent=data.source;$('providerBadge').hidden=false;$('filters').hidden=false;
  $('ratedWrap').hidden=data.source!=='Google Maps';$('rated').checked=data.source==='Google Maps';$('savedOnly').checked=false;
  $('attribution').hidden=false;$('attribution').replaceChildren();
  if(data.source==='Google Maps')$('attribution').append('נתוני מקומות ומסלולים: ',link('Google Maps','https://maps.google.com','provider-link'),'. זמני נסיעה תלויים בתנועה. ');
  else $('attribution').append('נתונים: ',link('© OpenStreetMap contributors','https://www.openstreetmap.org/copyright','provider-link'),' · ',link('OSRM','https://project-osrm.org','provider-link'),'. זמני נסיעה משוערים לפי תשתית כבישים, ללא עומסי תנועה. דירוגים ותמונות אינם זמינים במצב זה. ');
  $('attribution').append('החיפוש מחזיר מבחר מקומות, לא רשימה ממצה.');render();
 }catch(err){$('resultSubtitle').textContent='אפשר לנסות שוב';setStatus('החיפוש לא הצליח',err.message,'!')}
 finally{$('find').disabled=false;$('find').firstChild.textContent='למצוא מקום '}
});
function save(v,button){if(app.saved.has(v.id))app.saved.delete(v.id);else app.saved.add(v.id);try{localStorage.setItem('laan-yotzim:saved-ids',JSON.stringify([...app.saved]))}catch{}button.setAttribute('aria-pressed',String(app.saved.has(v.id)));button.textContent=app.saved.has(v.id)?'♥':'♡';if($('savedOnly').checked)render()}
function photo(v){const wrap=element('div','photo-frame');
 const fallback=()=>{wrap.replaceChildren(element('div','photo-fallback',v.kind==='cafe'?'בית קפה · אין תמונה זמינה':'בר · אין תמונה זמינה'))};
 if(v.photo?.url){const image=element('img');image.src=v.photo.url;image.alt='תמונה של '+v.name;image.loading='lazy';image.addEventListener('error',()=>{image.remove();wrap.prepend(element('div','photo-fallback','אין תמונה זמינה'));credit?.remove()});wrap.append(image);var credit;if(v.photo.credits?.length){credit=element('div','photo-credit');for(const c of v.photo.credits){if(!c.name)continue;if(credit.childNodes.length)credit.append(' · ');credit.append(c.url?link(c.name,c.url,''):element('span','',c.name));}wrap.append(credit)}}else fallback();
 return wrap}
function facts(v){const row=element('div','facts');
 const rating=element('span','rating');if(v.rating!==null){rating.append(element('b','','★'),document.createTextNode(' '+v.rating.toFixed(1)+' '),element('span','reviews','('+v.reviews.toLocaleString('he-IL')+')'))}else rating.append(element('span','unknown','ללא דירוג'));row.append(rating,element('span',v.open===true?'open':v.open===false?'closed':'unknown',openLabel(v)));return row}
function card(v){const art=element('article','venue-card');const img=photo(v);const sav=element('button','save',app.saved.has(v.id)?'♥':'♡');sav.type='button';sav.setAttribute('aria-label','שמירת '+v.name);sav.setAttribute('aria-pressed',String(app.saved.has(v.id)));sav.addEventListener('click',()=>save(v,sav));img.append(sav);
 const body=element('div','card-body'),top=element('div','card-top');top.append(element('span','',v.kind==='cafe'?'בית קפה':'בר'),element('span','eta',v.minutes+' דק׳ נסיעה'));body.append(top,element('h3','venue-name',v.name),element('p','address',v.address||'כתובת לא זמינה'),facts(v));
 const actions=element('div','card-actions');const details=element('button','details-button','תפריט ופרטים');details.addEventListener('click',()=>showDetail(v));actions.append(details,link('Waze ↗',waze(v)));body.append(actions);art.append(img,body);return art}
function render(){if(!app.loaded)return;const sorted=app.venues.filter(v=>(!$('openOnly').checked||v.open===true)&&(!$('rated').checked||v.rating>=4)&&(!$('savedOnly').checked||app.saved.has(v.id))).sort((a,b)=>$('sort').value==='distance'?a.minutes-b.minutes:$('sort').value==='rating'?(b.rating??0)-(a.rating??0)||a.minutes-b.minutes:quality(b)-quality(a)||a.minutes-b.minutes);
 $('resultTitle').textContent=sorted.length?sorted.length+' מקומות מתאימים':'המקומות בסביבה שלך';
 $('resultSubtitle').textContent='עד '+app.active.minutes+' דק׳ מ'+(app.active.name==='המיקום שלי'?'המיקום שלי':app.active.name)+' · '+(app.trafficAware?'כולל תנועה':'ללא נתוני תנועה בזמן אמת')+(app.unrouted?' · חלק מהמסלולים לא זמינים':'');
 $('cards').replaceChildren(...sorted.slice(0,app.visible).map(card));$('moreWrap').hidden=sorted.length<=app.visible;
 if(!sorted.length){const why=app.venues.length?'אפשר לבטל את הסינון של פתוח עכשיו או דירוג ולראות מקומות נוספים.':'נסו להגדיל את טווח הנסיעה או לבחור סוג מקום אחר.';setStatus('אין מקומות שתואמים לסינון',why,'↗')}else $('status').hidden=true;
}
for(const id of ['openOnly','rated','savedOnly','sort'])$(id).addEventListener('change',()=>{app.visible=12;render()});
$('more').addEventListener('click',()=>{app.visible+=12;render()});
function showDetail(v){const box=$('detailContent'),section=element('div','detail-body');const x=element('button','close','×');x.setAttribute('aria-label','סגירה');x.addEventListener('click',()=>$('detail').close());const h=element('h2','',v.name);h.id='detailName';section.append(x,h,element('p','',v.address||'כתובת לא זמינה'),facts(v),element('p','',v.minutes+' דקות נסיעה'+(Number.isFinite(v.km)?' · '+v.km.toFixed(1)+' ק״מ בכביש':'')));
 const price={PRICE_LEVEL_FREE:'חינם',PRICE_LEVEL_INEXPENSIVE:'₪',PRICE_LEVEL_MODERATE:'₪₪',PRICE_LEVEL_EXPENSIVE:'₪₪₪',PRICE_LEVEL_VERY_EXPENSIVE:'₪₪₪₪'}[v.price];if(price)section.append(element('p','price','טווח מחיר: '+price));
 const links=element('div','detail-links');links.append(link('ניווט ב-Waze',waze(v)),link('Google Maps',maps(v)));
 if(v.menu)links.append(link('תפריט',v.menu));if(v.website)links.append(link('אתר המקום',v.website));section.append(links);
 if(!v.menu)section.append(element('p','','תפריט ישיר לא זמין. ניתן לבדוק אם המקום פרסם תפריט באתר שלו או ב-Google Maps.'));
 const hours=element('section','hours');hours.append(element('h3','','שעות פתיחה'));if(v.hours?.length){const ul=element('ul','hours-list');for(const day of v.hours)ul.append(element('li','',day));hours.append(ul)}else hours.append(element('p','','לא פורסמו שעות פתיחה. מומלץ לוודא מול המקום.'));
 section.append(hours,element('p','','מקור: '+v.source));box.replaceChildren(photo(v),section);$('detail').showModal();}
$('privacy').addEventListener('click',()=>$('privacyDialog').showModal());$('closePrivacy').addEventListener('click',()=>$('privacyDialog').close());
for(const id of ['detail','privacyDialog'])$(id).addEventListener('click',e=>{if(e.target===$(id))$(id).close()});
