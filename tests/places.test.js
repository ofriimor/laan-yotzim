import test from 'node:test';import assert from 'node:assert/strict';
import {osmOpen,normalizeSearch,googleVenue,dedupe,rank,osmVenue} from '../lib/places.js';
test('validates coordinates and supported filters',()=>{
 assert.deepEqual(normalizeSearch({lat:32,lng:34,kind:'all',minutes:30}),{lat:32,lng:34,kind:'all',minutes:30});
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
 assert.equal(dedupe([a,a,b]).length,2);assert.ok(rank(b)>rank(a));
});
