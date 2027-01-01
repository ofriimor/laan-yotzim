import {googleMapsKey} from '../lib/config.js';
import {verifyWebsiteToken,discoverVenueLinks} from '../lib/venue-links.js';
const limits=new Map();
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
 const key=googleMapsKey(),{url,exp,token}=req.query||{};
 if(!key||!verifyWebsiteToken(url,exp,token,key))return res.status(403).json({error:'Invalid link token'});
 const now=Date.now(),ip=String(req.headers['x-forwarded-for']||'local').split(',')[0].trim();
 for(const[k,v] of limits)if(now-v.start>60000)limits.delete(k);
 const v=limits.get(ip)||{start:now,n:0};v.n++;limits.set(ip,v);if(v.n>12)return res.status(429).json({availability:'unverified'});
 try{return res.status(200).json(await discoverVenueLinks(url))}catch{return res.status(200).json({booking:null,menu:null,availability:'unverified'})}
}
