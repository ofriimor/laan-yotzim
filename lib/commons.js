// Only use a Commons file that the underlying OSM venue explicitly references.
// No image search by name (which can confuse branches or unrelated venues).
export function commonsFile(tags={}){
 for(const value of [tags.wikimedia_commons,tags.image]){
  if(typeof value!=='string')continue;
  let candidate=value.trim();
  if(!/^File:/i.test(candidate)){try{const url=new URL(candidate);if(url.hostname!=='commons.wikimedia.org')continue;candidate=decodeURIComponent(url.pathname.replace(/^\/wiki\//,''))}catch{continue}}
  if(/^File:[^|\[\]<>\r\n]{1,240}\.(?:jpe?g|png|webp)$/i.test(candidate))return candidate.replaceAll('_',' ');
 }return null;
}
const safeThumb=v=>{try{const u=new URL(v);return u.protocol==='https:'&&u.hostname==='upload.wikimedia.org'?u.href:null}catch{return null}};
const safeCommons=v=>{try{const u=new URL(v);return u.protocol==='https:'&&u.hostname==='commons.wikimedia.org'?u.href:null}catch{return null}};
const safeLicense=v=>{try{const u=new URL(v);return u.protocol==='https:'&&u.hostname==='creativecommons.org'?u.href:null}catch{return null}};
const plain=s=>String(s||'').replace(/<[^>]*>/g,'').replaceAll('&nbsp;',' ').replaceAll('&amp;','&').trim().slice(0,240);
export function commonsPhoto(info){
 const m=info?.extmetadata||{},license=plain(m.LicenseShortName?.value),author=plain(m.Artist?.value),url=safeThumb(info?.thumburl),file=safeCommons(info?.descriptionurl),licenseUrl=safeLicense(m.LicenseUrl?.value);
 if(!url||!file||!author||!licenseUrl||!/^CC(?: BY(?:-SA)?(?: \d\.\d)?|0)(?:$| )/i.test(license))return null;
 return {url,credits:[{name:author,url:file},{name:license,url:licenseUrl}]};
}
export async function enrichCommons(venues){
 const candidates=venues.filter(p=>p.commonsFile).slice(0,14);if(!candidates.length)return;
 const key=s=>s.toLowerCase().replaceAll('_',' ').trim();
 const titles=[...new Set(candidates.map(p=>p.commonsFile))].join('|');
 const params=new URLSearchParams({action:'query',format:'json',formatversion:'2',prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'440',iiextmetadatafilter:'Artist|LicenseShortName|LicenseUrl',titles});
 try{const response=await fetch('https://commons.wikimedia.org/w/api.php?'+params,{headers:{'User-Agent':'LaanYotzim/3.0 (https://github.com/ofriimor/laan-yotzim)'},signal:AbortSignal.timeout(2000)});if(!response.ok)return;const data=await response.json();const map=new Map((data.query?.pages||[]).map(p=>[key(p.title),commonsPhoto(p.imageinfo?.[0])]));for(const p of candidates){const photo=map.get(key(p.commonsFile));if(photo)p.photo=photo}}catch{}
}
