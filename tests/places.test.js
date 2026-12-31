import test from 'node:test';import assert from 'node:assert/strict';
import {osmOpen,normalizeSearch,googleVenue,dedupe,rank,osmVenue} from '../lib/places.js';
test('validates coordinates and supported filters',()=>{
 const s=normalizeSearch({lat:32,lng:34,kind:'all',minutes:30});assert.equal(s.stay,60);assert.equal(s.secondOrigin,null);assert.equal(s.minutes,30);
 for(const bad of [{lat:999},{lng:NaN},{kind:'x'},{minutes:300},{lat:'32'}])assert.throws(()=>normalizeSearch({lat:32,lng:34,kind:'all',minutes:30,...bad}));
});
test('conservative opening hours in Israel, including overnight and unknown rules',()=>{
 const thurs=new Date('2026-12-31T20:00:00Z'),fri=new Date('2027-01-01T00:30:00Z');
 assert.equal(osmOpen('Th 18:00-03:00',thurs),true);assert.equal(osmOpen('Th 18:00-03:00',fri),true);
 assert.equal(osmOpen('Mo-Fr 09:00-17:00',thurs),false);assert.equal(osmOpen('24/7',thurs),true);
 assert.equal(osmOpen('Mo-Fr 09:00-17:00; PH off',thurs),null);assert.equal(osmOpen(undefined,thurs),null);
});
test('no fabricated data for open sources',()=>{
 const v=osmVenue({type:'node',id:1,lat:32,lon:34,tags:{amenity:'cafe',name:'Example'}});
 assert.equal(v.rating,null);assert.equal(v.open,null);assert.equal(v.photo,null);assert.equal(v.menu,null);
});
test('deduplicates and uses review-count-weighted ratings',()=>{
 const a=googleVenue({id:'1',displayName:{text:'Test'},location:{latitude:32,longitude:34},rating:5,userRatingCount:1},'bar');
 const b={...a,id:'2',rating:4.7,reviews:500};
 assert.equal(dedupe([a,a,b]).length,1);assert.equal(dedupe([a,b])[0].id,'2');assert.equal(dedupe([a,{...b,lat:32.01}]).length,2);assert.ok(rank(b)>rank(a));
});
import {visitOpen,applyVisit} from '../lib/places.js';
test('checks the complete visit, including closing time and midnight',()=>{
 const v={source:'OpenStreetMap',rawHours:'Th 18:00-03:00'};
 assert.equal(visitOpen(v,new Date('2026-12-31T21:30:00Z'),180),true);
 assert.equal(visitOpen(v,new Date('2027-01-01T00:30:00Z'),60),false);
 assert.equal(visitOpen({...v,rawHours:'Th 18:00-03:00; PH off'},new Date('2026-12-31T21:30:00Z'),30),null);
});
test('meeting search requires both drives inside the travel limit and uses later arrival',()=>{
 const s={minutes:30,stay:60,departure:'2026-12-31T17:00:00Z',secondOrigin:{lat:32,lng:35}};
 const p={source:'OpenStreetMap',rawHours:'Th 18:00-21:00',drives:[{minutes:10,km:5},{minutes:20,km:9}]};
 const result=applyVisit(p,s);assert.equal(result.minutes,20);assert.equal(result.imbalance,10);assert.equal(result.arrivalAt,'2026-12-31T17:20:00.000Z');assert.equal(result.visitStatus,true);
 assert.equal(applyVisit({...p,drives:[p.drives[0],{minutes:31}]},s),null);assert.equal(applyVisit({...p,drives:[p.drives[0],null]},s),null);
});
test('Google current periods override typical opening hours',()=>{
 const v={source:'Google Maps',currentPeriods:[{open:{day:4,hour:18},close:{day:4,hour:20}}],regularPeriods:[{open:{day:0,hour:0}}]};
 assert.equal(visitOpen(v,new Date('2026-12-31T17:30:00Z'),60),false);
 assert.equal(visitOpen(v,new Date('2026-12-31T16:30:00Z'),60),true);
});
test('validates departure, second origin and stay',()=>{
 const s={lat:32,lng:34,minutes:30,kind:'bar'},now=new Date('2026-12-31T17:00:00Z');
 assert.throws(()=>normalizeSearch({...s,departure:'2027-01-10T17:00:00Z'},now));
 assert.throws(()=>normalizeSearch({...s,secondOrigin:{lat:100,lng:34}},now));
 assert.throws(()=>normalizeSearch({...s,stay:999},now));
});
import {commonsFile,commonsPhoto} from '../lib/commons.js';
test('venue imagery must be explicitly linked to a licensed Commons file',()=>{
 assert.equal(commonsFile({wikimedia_commons:'File:My_cafe.jpg'}),'File:My cafe.jpg');
 assert.equal(commonsFile({image:'https://commons.wikimedia.org/wiki/File:My_Cafe.jpg'}),'File:My Cafe.jpg');
 assert.equal(commonsFile({image:'https://unknown.example/photo.jpg'}),null);
 assert.equal(commonsFile({wikimedia_commons:'Category:Coffee shops'}),null);
 assert.equal(commonsPhoto({thumburl:'https://upload.wikimedia.org/example.png'}),null);
 const p=commonsPhoto({thumburl:'https://upload.wikimedia.org/example.png',descriptionurl:'https://commons.wikimedia.org/wiki/File:Example.png',extmetadata:{Artist:{value:'Example author'},LicenseShortName:{value:'CC BY-SA 4.0'},LicenseUrl:{value:'https://creativecommons.org/licenses/by-sa/4.0/'}}});
 assert.equal(p.credits[0].name,'Example author');assert.equal(p.credits[1].name,'CC BY-SA 4.0');
});
