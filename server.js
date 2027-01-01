import http from 'node:http';
import {readFile} from 'node:fs/promises';
import search from './api/search.js';
import photo from './api/photo.js';
import interpret from './api/interpret.js';
import venueLinks from './api/venue-links.js';
const root=new URL('./',import.meta.url);
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.webp':'image/webp','.txt':'text/plain; charset=utf-8','.webmanifest':'application/manifest+json'};
http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(['/api/search','/api/photo','/api/interpret','/api/venue-links'].includes(u.pathname)){
  const chunks=[];let n=0;
  for await(const chunk of req){n+=chunk.length;if(n>8192){res.writeHead(413);res.end();return}chunks.push(chunk)}
  req.query=Object.fromEntries(u.searchParams);req.body=Buffer.concat(chunks).toString();
  res.status=s=>{res.statusCode=s;return res};res.json=o=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(o));return res};res.redirect=(code,url)=>{res.writeHead(code,{Location:url});res.end()};
  return (u.pathname.endsWith('search')?search:u.pathname.endsWith('interpret')?interpret:u.pathname.endsWith('venue-links')?venueLinks:photo)(req,res);
 }
 const files={'/':'index.html','/index.html':'index.html','/privacy.html':'privacy.html','/styles.css':'styles.css','/hero.css':'hero.css','/hero-drinks.webp':'hero-drinks.webp','/cocktail.webp':'cocktail.webp','/espresso.webp':'espresso.webp','/app.js':'app.js','/favicon.svg':'favicon.svg','/manifest.webmanifest':'manifest.webmanifest','/app-icon-180.png':'app-icon-180.png','/app-icon-192.png':'app-icon-192.png','/app-icon-512.png':'app-icon-512.png','/cheers.webp':'cheers.webp','/fonts/yotzim-display.ttf':'fonts/yotzim-display.ttf','/fonts/assistant.woff2':'fonts/assistant.woff2','/fonts/assistant-OFL.txt':'fonts/assistant-OFL.txt','/fonts/OFL-Montserrat.txt':'fonts/OFL-Montserrat.txt',...Object.fromEntries(['400','600','800'].flatMap(w=>['borot-'+w+'.woff2','numbers-'+w+'.woff2'].map(n=>['/fonts/'+n,'fonts/'+n])))};
 const path=files[u.pathname];if(!path){res.writeHead(404);return res.end('Not found')}
 try{res.setHeader('Content-Type',types[path.slice(path.lastIndexOf('.'))]);res.end(await readFile(new URL(path,root)))}catch{res.writeHead(404);res.end()}
}).listen(process.env.PORT||3000,()=>console.log('Laan Yotzim running'));
