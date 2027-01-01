import test from 'node:test';import assert from 'node:assert/strict';import {publicIPv4,extractVenueLinks,websiteToken,verifyWebsiteToken} from '../lib/venue-links.js';
test('public-site lookup verifies actual published menu and booking links',()=>{
 const v=extractVenueLinks('<a href="/menu.pdf">תפריט</a><a href="https://ontopo.com/he/venue/example">הזמנה</a>','https://example.com/');
 assert.equal(v.bookingProvider,'Ontopo');assert.equal(v.menu,'https://example.com/menu.pdf');assert.equal(v.availability,'unverified');
 assert.equal(extractVenueLinks('<a href="javascript:alert(1)">menu</a>','https://example.com/').menu,null);
});
test('private, reserved, loopback, and link-local addresses cannot be fetched',()=>{
 for(const ip of ['127.0.0.1','10.1.2.3','169.254.169.254','192.168.1.1','172.16.5.4','100.64.0.1','0.0.0.0','::1'])assert.equal(publicIPv4(ip),false);
 assert.ok(publicIPv4('8.8.8.8'));
});
test('only site URLs signed by the search endpoint can be looked up',()=>{
 const t=new URL(websiteToken('https://example.com/','secret'),'https://localhost');const p=t.searchParams;assert.ok(verifyWebsiteToken(p.get('url'),p.get('exp'),p.get('token'),'secret'));assert.equal(verifyWebsiteToken('https://other.example/',p.get('exp'),p.get('token'),'secret'),false);
 assert.equal(websiteToken('http://127.0.0.1/','secret'),null);
});
