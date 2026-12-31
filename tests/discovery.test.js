import test from 'node:test';import assert from 'node:assert/strict';
import {discoveryRequests,isVenue,searchGoogle} from '../lib/google.js';
import {photoToken,validPhotoToken} from '../lib/photo-token.js';
import {dedupe,applyVisit} from '../lib/places.js';
const s={lat:32.3,lng:34.9,minutes:30,kind:'bar',stay:60,minRating:4,departure:new Date().toISOString()};
const place=(id,name,type,rating=4.7,photo=true)=>({id,displayName:{text:name},primaryType:type,types:[type],location:{latitude:32.31,longitude:34.91},rating,userRatingCount:153,photos:photo?[{name:'places/'+id+'/photos/photo'}]:[],businessStatus:'OPERATIONAL',regularOpeningHours:{periods:[{open:{day:0,hour:0}}]}});
test('expands real bar categories and searches relevance, popularity and proximity',()=>{const q=discoveryRequests(s);assert.equal(q.length,3);assert.ok(q[0].body.includedTypes.includes('beer_garden'));assert.ok(q[0].body.includedTypes.includes('bar_and_grill'));assert.equal(q[0].body.rankPreference,'POPULARITY');assert.equal(q[1].method,'searchText');assert.equal(q[2].body.rankPreference,'DISTANCE');assert.ok(isVenue(place('a','נישה בר','bar_and_grill'),'bar'));assert.ok(!isVenue(place('x','Hair Bar','hair_salon'),'bar'))});
test('combines queries, rejects unrated/no-photo/non-venues, and uses actual routes',async()=>{
 const call=[];const data={places:[place('a','נישה בר','bar_and_grill'),place('b','נישה בר','bar'),place('c','Charlie','pub'),place('d','Bar Aki','beer_garden'),place('e','No photo','bar',4.9,false),place('f','Hair Bar','hair_salon'),place('g','Low rating','bar',3.7)]};
 const result=await searchGoogle(s,'test',async(url,opts)=>{call.push(url);if(url.includes('places:'))return data;const req=JSON.parse(opts.body);assert.equal(req.destinations.length,3);return req.destinations.map((_,i)=>({destinationIndex:i,duration:'600s',distanceMeters:6000,condition:'ROUTE_EXISTS'}))});
 assert.equal(result.list.length,3);assert.equal(call.length,4);assert.ok(result.list.every(p=>p.photo&&p.rating>=4&&p.drives[0].minutes===10));
});
test('same business name only dedupes nearby copies, never city, language or population',()=>{const a={id:'1',name:'Zezo Net',lat:32.3,lng:34.9,reviews:0},b={...a,id:'2',name:'Zezo net'},c={...b,id:'3',lng:35};assert.equal(dedupe([a,b,c]).length,2)});
test('open on arrival is distinct from staying open the whole visit',()=>{const p={source:'OpenStreetMap',rawHours:'Th 18:00-23:00',drives:[{minutes:10,km:4}]};const r=applyVisit(p,{...s,departure:'2026-12-31T20:30:00Z'});assert.equal(r.arrivalStatus,true);assert.equal(r.visitStatus,false)});
test('photo signatures expire, reject tampering and cannot authorize other photos',()=>{const n='places/a/photos/b',now=1_800_000_000_000,exp=String(now+1_000),t=photoToken(n,exp,'test');assert.ok(validPhotoToken(n,exp,t,'test',now));assert.equal(validPhotoToken(n,exp,t,'test',now+2000),false);assert.equal(validPhotoToken(n+'x',exp,t,'test',now),false)});

test('validated preference keywords reach text search, with no raw request forwarded',()=>{
 const q=discoveryRequests({...s,vibe:'cocktails'});assert.match(q[1].body.textQuery,/קוקטיילים/);
 assert.doesNotMatch(discoveryRequests({...s,vibe:'untrusted prompt'})[1].body.textQuery,/untrusted/);
});
test('opening hours and reservation acceptance are not availability',async()=>{
 const {googleVenue}=await import('../lib/places.js');
 const p=googleVenue({...place('x','Example','bar'),websiteUri:'https://ontopo.com/he/venue/example',nationalPhoneNumber:'09-1234567',reservable:true,regularOpeningHours:{periods:[{open:{day:4,hour:18},close:{day:4,hour:23}}]}},'bar');
 assert.equal(p.bookingProvider,'Ontopo');assert.equal(p.phone,'091234567');assert.equal(p.reservable,true);assert.equal(p.availableSlots,undefined);
 const v=applyVisit({...p,drives:[{minutes:10,km:3}]},{...s,departure:'2026-12-31T18:00:00Z'});assert.equal(v.closesAtLocal,'23:00');
});

test('Places-only live routing summaries preserve ratings and photos without Routes API',async()=>{
 const a=place('near','Near Bar','bar'),b=place('far','Far Bar','bar');
 const calls=[];
 const result=await searchGoogle({...s,departure:new Date().toISOString()},'test',async(url,opts)=>{
  calls.push(url);assert.ok(url.includes('places:'));
  assert.match(opts.headers['X-Goog-FieldMask'],/routingSummaries/);
  assert.equal(JSON.parse(opts.body).routingParameters.travelMode,'DRIVE');
  return {places:[a,b],routingSummaries:[{legs:[{duration:'480s',distanceMeters:4000}]},{legs:[{duration:'3600s',distanceMeters:35000}]}]};
 });
 assert.equal(calls.length,3);assert.equal(result.routeSource,'places');
 assert.equal(result.list[0].drives[0].minutes,8);assert.equal(result.list[1].drives[0].minutes,60);
 assert.equal(result.list.filter(p=>applyVisit(p,s)).length,1);
});
test('future departure falls back honestly to current Google road estimates on Routes 403',async()=>{
 const a=place('a','Bar','bar');let usedMatrix=false;
 const result=await searchGoogle({...s,departure:new Date(Date.now()+3600000).toISOString()},'test',async(url)=>{
  if(url.includes('routes.googleapis.com')){usedMatrix=true;throw Object.assign(Error('denied'),{status:403})}
  return {places:[a],routingSummaries:[{legs:[{duration:'600s',distanceMeters:6000}]}]};
 });
 assert.ok(usedMatrix);assert.equal(result.routeTiming,'current');assert.equal(result.list[0].routeTiming,'current');assert.equal(result.list[0].drives[0].minutes,10);
});
