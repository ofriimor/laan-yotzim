import {createHmac,timingSafeEqual} from 'node:crypto';
export const photoToken=(name,expiry,key)=>createHmac('sha256',key).update(name+'\n'+expiry).digest('base64url');
export function validPhotoToken(name,expiry,token,key,now=Date.now()){
 if(typeof token!=='string'||typeof expiry!=='string'||!/^\d{13}$/.test(expiry)||+expiry<now||+expiry>now+31*60*1000)return false;
 const a=Buffer.from(token),b=Buffer.from(photoToken(name,expiry,key));return a.length===b.length&&timingSafeEqual(a,b);
}
export function signPhoto(v,key,now=Date.now()){
 if(!v.photo?.url)return v;
 const parsed=new URL(v.photo.url,'https://localhost'),name=parsed.searchParams.get('name');if(!name)return v;
 const exp=String(now+30*60000);parsed.searchParams.set('exp',exp);parsed.searchParams.set('token',photoToken(name,exp,key));
 return {...v,photo:{...v.photo,url:parsed.pathname+parsed.search}};
}
