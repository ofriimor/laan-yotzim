import search from '../../api/search.js';
import photo from '../../api/photo.js';
import interpret from '../../api/interpret.js';

const handlers={search,photo,interpret};

export async function onRequest({request}) {
 const url=new URL(request.url);
 const name=url.pathname.split('/').filter(Boolean).slice(1).join('/');
 const handler=handlers[name];
 const headers=new Headers({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin'});
 if(!handler)return new Response('Not found',{status:404,headers});
 let body='';
 if(request.body){
  if(Number(request.headers.get('content-length'))>8192)return new Response('Payload too large',{status:413,headers});
  const reader=request.body.getReader(),decoder=new TextDecoder();let bytes=0;
  while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>8192){await reader.cancel();return new Response('Payload too large',{status:413,headers})}body+=decoder.decode(value,{stream:true})}
  body+=decoder.decode();
 }
 const req={method:request.method,headers:Object.fromEntries(request.headers),query:Object.fromEntries(url.searchParams),body,platform:'cloudflare'};
 // Cloudflare supplies the trusted connecting IP. Do not use a client-supplied forwarding header.
 req.headers['x-forwarded-for']=request.headers.get('cf-connecting-ip')||'local';
 let status=200,responseBody=null;
 const res={setHeader:(k,v)=>headers.set(k,String(v)),status(n){status=n;return this},json(o){headers.set('Content-Type','application/json; charset=utf-8');responseBody=JSON.stringify(o);return this},end(o=null){responseBody=o;return this},redirect(n,target){status=n;headers.set('Location',target);return this}};
 try{await handler(req,res);return new Response(responseBody,{status,headers})}catch{return new Response(JSON.stringify({error:'השירות אינו זמין כרגע.'}),{status:503,headers:{'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8'}})}
}
