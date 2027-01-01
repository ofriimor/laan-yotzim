import test from 'node:test';
import assert from 'node:assert/strict';
import {localIntent,validateIntent} from '../lib/intent.js';
import handler from '../api/interpret.js';
const now=new Date('2026-12-31T12:00:00Z');
test('Hebrew prompt extracts venue kind, travel time, evening and rating',()=>{
 const p=localIntent('בא לי בר שווה הערב עד 45 דקות נסיעה דירוג 4.5',now);
 assert.equal(p.kind,'bar'); assert.equal(p.minutes,45);assert.equal(p.departure,'2026-12-31T16:00:00.000Z');assert.equal(p.minRating,4.5);
});
test('coffee and bar, arbitrary distance and opening hour',()=>{
 const p=localIntent('בית קפה או בר פתוח בשעה 20:00 עד 10 קמ',now);
 assert.equal(p.kind,'all');assert.equal(p.maxKm,10);assert.equal(p.departure,'2026-12-31T18:00:00.000Z');
});
test('invalid model output is constrained',()=>{
 const p=validateIntent({kind:'restaurant',minutes:900,stay:10,departure:'2038-01-01',vibe:'untrusted',minRating:99},now);
 assert.equal(p.kind,'all');assert.equal(p.minutes,30);assert.equal(p.stay,60);assert.equal(p.departure,now.toISOString());
});
function response(){return {code:200,setHeader(){},status(code){this.code=code;return this},json(body){this.body=body;return this}}}
test('missing API key falls back rather than claiming Gemini',async()=>{
 const saved=process.env.GEMINI_API_KEY;delete process.env.GEMINI_API_KEY;
 try{const r=response();await handler({method:'POST',headers:{},body:{query:'בר עד שעה'}},r);assert.equal(r.body.parser,'basic');assert.equal(r.body.intent.minutes,60)}finally{if(saved)process.env.GEMINI_API_KEY=saved}
});
test('Gemini response is parsed through schema and no coordinates sent',async()=>{
 const saved=process.env.GEMINI_API_KEY,original=global.fetch;process.env.GEMINI_API_KEY='test-key';
 try{
 global.fetch=async(url,request)=>{const b=JSON.parse(request.body);assert.equal(b.contents[0].parts[0].text,'קפה');assert.ok(b.generationConfig.responseJsonSchema);return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({kind:'cafe',minutes:20,stay:60,departure:'now',vibe:'all',budget:'all',minRating:4,maxKm:0,openOnly:true})}]}}]})}};
 const r=response();await handler({method:'POST',headers:{},body:{query:'קפה',lat:32,lng:34}},r);assert.equal(r.body.parser,'gemini');assert.equal(r.body.intent.kind,'cafe');assert.equal(r.body.intent.minutes,20);
 }finally{global.fetch=original;if(saved)process.env.GEMINI_API_KEY=saved;else delete process.env.GEMINI_API_KEY}
});

import {excludeNamedAreas} from '../lib/intent.js';
test('only explicit named geographic exclusions, not population classifications',()=>{
 assert.deepEqual(excludeNamedAreas('בר עד שעה, בלי אזור נתניה, לא בעיר חדרה'),['נתניה','חדרה']);
 assert.deepEqual(excludeNamedAreas('בר בלי אזור כפרים ערביים'),[]);
});


test('opt-in Vercel gateway uses Gemini and structured output, no Maps secrets',async()=>{
 const old={...process.env},fetch=globalThis.fetch;
 delete process.env.GEMINI_API_KEY;process.env.ENABLE_VERCEL_AI_GATEWAY='true';process.env.AI_GATEWAY_API_KEY='gateway-test';
 try{
 globalThis.fetch=async(url,opts)=>{assert.equal(url,'https://ai-gateway.vercel.sh/v1/chat/completions');assert.equal(opts.headers.Authorization,'Bearer gateway-test');const b=JSON.parse(opts.body);assert.match(b.model,/^google\/gemini-/);assert.equal(b.response_format.type,'json_schema');return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({kind:'bar',minutes:20,stay:60,departure:'now',vibe:'all',budget:'all',minRating:4,maxKm:0,openOnly:true})}}]})}};
 const r=response();await handler({method:'POST',headers:{'x-forwarded-for':'gateway-test'},body:{query:'בר פתוח'}},r);assert.equal(r.body.parser,'gemini');assert.equal(r.body.provider,'vercel-ai-gateway');
 }finally{globalThis.fetch=fetch;for(const k of ['GEMINI_API_KEY','ENABLE_VERCEL_AI_GATEWAY','AI_GATEWAY_API_KEY']){if(old[k]!==undefined)process.env[k]=old[k];else delete process.env[k]}}
});
