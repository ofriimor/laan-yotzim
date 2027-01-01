import {createHmac,timingSafeEqual} from 'node:crypto';
import {isIP} from 'node:net';
export const validWebsite=u=>{try{const p=new URL(u);return ['http:','https:'].includes(p.protocol)&&!p.username&&!p.password&&(!p.port||p.port===(p.protocol==='https:'?'443':'80'))&&!isIP(p.hostname)&&p.hostname.includes('.')?p:null}catch{return null}};
const sign=(url,exp,key)=>createHmac('sha256',key).update('venue-site\n'+url+'\n'+exp).digest('base64url');
export function websiteToken(url,key,now=Date.now()){
 if(!validWebsite(url))return null;const exp=String(now+30*60000);
 return '/api/venue-links?'+new URLSearchParams({url,exp,token:sign(url,exp,key)});
}
export function verifyWebsiteToken(url,exp,token,key,now=Date.now()){
 if(typeof url!=='string'||url.length>1500||!validWebsite(url)||typeof exp!=='string'||!/^\d{13}$/.test(exp)||+exp<now||+exp>now+31*60000||typeof token!=='string')return false;
 const a=Buffer.from(token),b=Buffer.from(sign(url,exp,key));return a.length===b.length&&timingSafeEqual(a,b);
}
