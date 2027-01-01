import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequest} from '../functions/api/[[path]].js';
const request=(path,init)=>onRequest({request:new Request('https://test.pages.dev'+path,init)});
test('Pages API only exposes explicitly mapped endpoints',async()=>{
 const r=await request('/api/unknown');assert.equal(r.status,404);
 const no=await request('/api/search');assert.equal(no.status,405);
 const tooLarge=await request('/api/interpret',{method:'POST',body:'x'.repeat(8193)});assert.equal(tooLarge.status,413);
});
test('Pages API correctly adapts JSON responses',async()=>{
 const r=await request('/api/interpret',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({query:'בר פתוח עד חצי שעה'})});
 assert.equal(r.status,200);assert.equal((await r.json()).intent.kind,'bar');assert.equal(r.headers.get('cache-control'),'no-store');
});
