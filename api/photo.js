import {validPhotoToken} from '../lib/photo-token.js';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET')return res.status(405).end();
 const name=req.query?.name;
 if(typeof name!=='string'||!/^places\/[\w-]{1,200}\/photos\/[\w-]{1,1500}$/.test(name)||!process.env.GOOGLE_MAPS_API_KEY)return res.status(400).end();
 if(!validPhotoToken(name,req.query?.exp,req.query?.token,process.env.GOOGLE_MAPS_API_KEY))return res.status(403).end();
 try{
  const r=await fetch('https://places.googleapis.com/v1/'+name+'/media?maxWidthPx=700&skipHttpRedirect=true',{headers:{'X-Goog-Api-Key':process.env.GOOGLE_MAPS_API_KEY},signal:AbortSignal.timeout(8000)});
  if(!r.ok)return res.status(502).end();
  const {photoUri}=await r.json(),u=new URL(photoUri);
  if(u.protocol!=='https:'||!/(^|\.)(googleusercontent\.com|google\.com)$/.test(u.hostname))return res.status(502).end();
  return res.redirect(302,u.href);
 }catch{return res.status(502).end()}
}
