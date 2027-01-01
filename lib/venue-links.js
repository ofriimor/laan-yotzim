import {lookup} from 'node:dns/promises';
import {request as httpsRequest} from 'node:https';
import {request as httpRequest} from 'node:http';
import {isIP} from 'node:net';
import {validWebsite} from './venue-token.js';
export {websiteToken,verifyWebsiteToken} from './venue-token.js';
export function publicIPv4(ip){
 if(isIP(ip)!==4)return false;
 const [a,b,c]=ip.split('.').map(Number);
 return !(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&(b===168||b===0||b===88)||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113||a===192&&b===0&&c===2);
}
function bookingProvider(url){const h=url.hostname.toLowerCase();return /(^|\.)ontopo\.(com|co\.il|io)$/.test(h)?'Ontopo':/(^|\.)(tabitisrael\.co\.il|tabitorder\.co\.il|tabit\.restaurant)$/.test(h)?'Tabit':null;}
const social=/^(?:www\.)?(?:instagram\.com|facebook\.com|linktr\.ee|tiktok\.com)$/i;
function decode(s){return s.replace(/&amp;/gi,'&').replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/&#x([0-9a-f]+);/gi,(_,x)=>String.fromCodePoint(Math.min(0x10ffff,parseInt(x,16)))).replace(/&#(\d+);/g,(_,x)=>String.fromCodePoint(Math.min(0x10ffff,Number(x))))}
export function extractVenueLinks(html,base){
 const home=new URL(base),out={booking:null,bookingProvider:null,menu:null,availability:'unverified'};
 // Only follow links explicitly published on the venue's own site.
 for(const a of String(html).matchAll(/<(a|iframe)\b[^>]*?\b(?:href|src)\s*=\s*["']([^"']+)["'][^>]*>(?:([^<]{0,180})<\/a>)?/gi)){
  let link;try{link=validWebsite(new URL(decode(a[2]),home).href)}catch{continue}
  if(!link)continue;
  const provider=bookingProvider(link),label=(a[3]||'').trim(),path=decodeURIComponent(link.pathname).toLowerCase(),sameHost=link.hostname.replace(/^www\./,'')===home.hostname.replace(/^www\./,'');
  if(!out.booking&&(provider&&link.pathname!=='/'||sameHost&&/reservations?|book[-_]?a[-_]?table|הזמנת[-_ ]?מקום|הזמנת[-_ ]?שולחן/.test(path+' '+label))){out.booking=link.href;out.bookingProvider=provider||'אתר המקום';}
  if(!out.menu&&(sameHost||/\.pdf$/i.test(path))&&/(?:^|[\s/_-])menu(?:[\s/_.-]|$)|תפריט/i.test(path+' '+label))out.menu=link.href;
 }
 return out;
}
async function readPublicSite(value,deadline=Date.now()+5000,hops=0){
 const url=validWebsite(value);if(!url||social.test(url.hostname)||hops>2||Date.now()>=deadline)throw Error('Website unavailable');
 // Resolve and pin a public IPv4 address for EVERY redirect; never connect to local networks.
 const addr=await Promise.race([lookup(url.hostname,{family:4,all:true}),new Promise((_,reject)=>{const t=setTimeout(()=>reject(Error('DNS timeout')),Math.max(1,deadline-Date.now()));t.unref?.()})]);
 if(!addr.length||addr.some(x=>!publicIPv4(x.address)))throw Error('Non-public site');
 const chosen=addr[0].address;
 return await new Promise((resolve,reject)=>{
  const get=url.protocol==='https:'?httpsRequest:httpRequest;
  const req=get(url,{method:'GET',headers:{'User-Agent':'LaanYotzim/1.1 (public menu and reservation link discovery)','Accept':'text/html','Accept-Encoding':'identity'},lookup:(_host,opts,cb)=>opts?.all?cb(null,[{address:chosen,family:4}]):cb(null,chosen,4)},res=>{
   if(res.statusCode>=300&&res.statusCode<400&&res.headers.location){res.resume();return resolve(readPublicSite(new URL(res.headers.location,url).href,deadline,hops+1))}
   if(res.statusCode!==200||!String(res.headers['content-type']||'').includes('text/html')){res.resume();return reject(Error('Not HTML'))}
   let size=0;const chunks=[];res.on('data',b=>{size+=b.length;if(size>512000){req.destroy(Error('Too large'));return}chunks.push(b)});res.on('error',reject);res.on('end',()=>resolve({html:Buffer.concat(chunks).toString('utf8'),base:url.href}));
  });const timer=setTimeout(()=>req.destroy(Error('Timeout')),Math.max(1,deadline-Date.now()));timer.unref?.();req.on('close',()=>clearTimeout(timer));req.on('error',reject);req.end();
 });
}
export async function discoverVenueLinks(url){const result=await readPublicSite(url);return extractVenueLinks(result.html,result.base)}
