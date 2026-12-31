import test from 'node:test';import assert from 'node:assert/strict';import handler from '../api/search.js';
const res=()=>({code:0,body:null,setHeader(){},status(n){this.code=n;return this},json(b){this.body=b;return this}});
test('invalid methods and inputs do not call upstream',async()=>{let r=res();await handler({method:'GET'},r);assert.equal(r.code,405);r=res();await handler({method:'POST',headers:{},body:{lat:1000}},r);assert.equal(r.code,400)});
test('OSM + OSRM contract filters out distant and unrouted venues without inventing ratings',async()=>{
 const original=globalThis.fetch;const key=process.env.GOOGLE_MAPS_API_KEY;delete process.env.GOOGLE_MAPS_API_KEY;process.env.ALLOW_OPEN_DATA_FALLBACK='true';
 globalThis.fetch=async(url)=>({ok:true,json:async()=>url.includes('overpass')?{elements:[{type:'node',id:1,lat:32.1,lon:34.1,tags:{name:'Mock Cafe',amenity:'cafe',opening_hours:'24/7'}},{type:'node',id:2,lat:32.2,lon:34.2,tags:{name:'Mock Bar',amenity:'bar'}}]}:{durations:[[0,600,4000]],distances:[[0,1000,30000]]}});
 try{const r=res();await handler({method:'POST',headers:{},body:{lat:32,lng:34,minutes:30,kind:'all'}},r);assert.equal(r.code,200);assert.equal(r.body.venues.length,1);assert.equal(r.body.venues[0].minutes,10);assert.equal(r.body.venues[0].rating,null);assert.equal(r.body.trafficAware,false)}finally{globalThis.fetch=original;if(key)process.env.GOOGLE_MAPS_API_KEY=key;delete process.env.ALLOW_OPEN_DATA_FALLBACK}
});
test('Google provider uses route durations, map ratings, and photo author attribution',async()=>{
 const original=globalThis.fetch;const old=process.env.GOOGLE_MAPS_API_KEY;process.env.GOOGLE_MAPS_API_KEY='test-key';
 globalThis.fetch=async(url)=>({ok:true,json:async()=>url.includes('places:search')?{places:[{id:'x',displayName:{text:'Mock Cafe'},primaryType:'cafe',location:{latitude:32.1,longitude:34.1},rating:4.6,userRatingCount:100,currentOpeningHours:{openNow:true},photos:[{name:'places/x/photos/y',authorAttributions:[{displayName:'Photographer',uri:'https://example.com'}]}]}]}:[{destinationIndex:0,duration:'601s',distanceMeters:5000,condition:'ROUTE_EXISTS'}]});
 try{const r=res();await handler({method:'POST',headers:{},body:{lat:32,lng:34,minutes:30,kind:'cafe'}},r);assert.equal(r.code,200);assert.equal(r.body.venues[0].minutes,11);assert.equal(r.body.venues[0].rating,4.6);assert.equal(r.body.venues[0].photo.credits[0].name,'Photographer');assert.match(r.body.venues[0].photo.url,/token=/);assert.equal(r.body.trafficAware,true)}finally{globalThis.fetch=original;if(old)process.env.GOOGLE_MAPS_API_KEY=old;else delete process.env.GOOGLE_MAPS_API_KEY}
});
test('two-origin OSRM matrix uses both source rows and filters impossible destinations',async()=>{
 const original=globalThis.fetch,old=process.env.GOOGLE_MAPS_API_KEY;delete process.env.GOOGLE_MAPS_API_KEY;process.env.ALLOW_OPEN_DATA_FALLBACK='true';
 globalThis.fetch=async(url)=>({ok:true,json:async()=>{if(url.includes('overpass'))return {elements:[{type:'node',id:1,lat:32.1,lon:34.1,tags:{name:'A',amenity:'bar',opening_hours:'24/7'}},{type:'node',id:2,lat:32.2,lon:34.2,tags:{name:'B',amenity:'bar',opening_hours:'24/7'}}]};assert.ok(url.includes('sources=0;1'));return {durations:[[0,600,600,600],[600,0,1200,2400]],distances:[[0,10,1000,1000],[10,0,2000,3000]]}}});
 try{const r=res();await handler({method:'POST',headers:{'x-forwarded-for':'test-meet'},body:{lat:32,lng:34,secondOrigin:{lat:32.2,lng:34.2},minutes:30,kind:'bar'}},r);assert.equal(r.code,200);assert.equal(r.body.venues.length,1);assert.deepEqual(r.body.venues[0].drives.map(d=>d.minutes),[10,20]);assert.equal(r.body.venues[0].visitStatus,true)}finally{globalThis.fetch=original;if(old)process.env.GOOGLE_MAPS_API_KEY=old;delete process.env.ALLOW_OPEN_DATA_FALLBACK}
});
test('production returns explicit setup error rather than unrated map results',async()=>{
 const g=process.env.GOOGLE_MAPS_API_KEY,f=process.env.ALLOW_OPEN_DATA_FALLBACK;delete process.env.GOOGLE_MAPS_API_KEY;delete process.env.ALLOW_OPEN_DATA_FALLBACK;
 try{const r=res();await handler({method:'POST',headers:{'x-forwarded-for':'test-config'},body:{lat:32,lng:34,minutes:30,kind:'bar'}},r);assert.equal(r.code,503);assert.equal(r.body.code,'PLACES_NOT_CONFIGURED')}finally{if(g)process.env.GOOGLE_MAPS_API_KEY=g;if(f)process.env.ALLOW_OPEN_DATA_FALLBACK=f}
});

test('Google Maps accepts the Vercel alias and prefers the canonical name', async()=>{
 const {googleMapsKey}=await import('../lib/config.js');
 assert.equal(googleMapsKey({GOOGLE_MAPS_API_KEY_VARIABLE:' alias '}),'alias');
 assert.equal(googleMapsKey({GOOGLE_MAPS_API_KEY:'main',GOOGLE_MAPS_API_KEY_VARIABLE:'alias'}),'main');
 assert.equal(googleMapsKey({GOOGLE_MAPS_API_KEY:' ',GOOGLE_MAPS_API_KEY_VARIABLE:'alias'}),'alias');
 assert.equal(googleMapsKey({}),null);
});
