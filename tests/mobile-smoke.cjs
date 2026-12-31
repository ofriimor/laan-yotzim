// Local browser test. The coordinates are the public center of Beit Yitzhak; all venue data here is synthetic.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 const url=process.env.TEST_URL||'http://localhost:3077/';
 for(const width of [320,375,390,430,1365]){
  const context=await browser.newContext({viewport:{width,height:width>600?900:844},deviceScaleFactor:1,isMobile:width<=600,hasTouch:width<=600,geolocation:{latitude:32.32778,longitude:34.88861,accuracy:30},permissions:['geolocation'],locale:'he-IL',timezoneId:'Asia/Jerusalem'});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);await page.locator('#locationLabel').filter({hasText:'המיקום שלי'}).waitFor();await page.waitForTimeout(1600);
  const initial=await page.evaluate(()=>{const a=document.querySelector('.hero-first').getBoundingClientRect(),b=document.querySelector('.hero-art').getBoundingClientRect(),second=document.querySelector('.hero-second').getBoundingClientRect();return {width:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth,first:a.toJSON(),art:b.toJSON(),second:second.toJSON(),images:[...document.querySelectorAll('.drink img')].map(i=>i.complete&&i.naturalWidth>0),signature:document.querySelector('.maker-signature small')?.textContent}});
  assert.equal(initial.width,initial.viewport,'horizontal overflow at '+width);assert.ok(initial.images.every(Boolean));assert.equal(initial.signature,'© עופרי מור');
  if(width<=600){assert.ok(initial.art.right<=initial.first.left+6,`overlap at ${width}: ${JSON.stringify(initial)}`);assert.ok(initial.art.bottom<=initial.second.top+12,'overlap with second word');}
  await page.locator('.drink-espresso').click();assert.equal(await page.locator('#heroArt').getAttribute('data-choice'),'cafe');assert.equal(await page.locator('input[value=cafe]').isChecked(),true);await page.locator('.kind-option').first().click();assert.equal(await page.locator('#heroArt').getAttribute('data-choice'),'bar');await page.waitForTimeout(900);
  const heroBefore=await page.locator('.hero-stage').boundingBox();
  if(width===390){await page.screenshot({path:'/tmp/yotzim-mobile-hero.png'});}
  if(width===1365){await page.screenshot({path:'/tmp/yotzim-desktop-hero.png'});}
  let requestBody;
  const departure=new Date().toISOString(),arrivalAt=new Date(Date.now()+12*60000).toISOString(),leaveAt=new Date(Date.now()+72*60000).toISOString();
  const fixture=(id,name,rating,reviews,minutes)=>({id,name,rating,reviews,minutes,km:5.1,lat:32.35,lng:34.9,kind:'bar',source:'Google Maps',address:'נתוני בדיקת ממשק',photo:{url:'/cocktail.webp',credits:[{name:'Test fixture',url:'https://example.com'}]},vibes:[],arrivalStatus:true,visitStatus:true,arrivalAt,leaveAt,drives:[{minutes,km:5.1}],hours:['בדיקת שעות פתיחה'],menu:null});
  await page.route('**/api/search',route=>{requestBody=route.request().postDataJSON();return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({venues:[fixture('a','מקום בדיקה א׳',4.2,150,12),fixture('b','מקום בדיקה ב׳',4.9,65,18)],trafficAware:true,source:'Google Maps',departure})})});
  await page.locator('#query').fill('בר פתוח עד 20 דקות נסיעה');await page.locator('#find').click();await page.locator('.venue').first().waitFor();
  const heroAfter=await page.locator('.hero-stage').boundingBox();assert.ok(await page.locator('.hero-art').isVisible());assert.ok(Math.abs(heroBefore.height-heroAfter.height)<2);assert.ok(Math.abs(heroBefore.width-heroAfter.width)<2);assert.equal(await page.locator('#locationNotice').count(),0);assert.equal(await page.locator('.privacy-link').count(),0);assert.equal(requestBody.minutes,20);assert.equal(requestBody.lat,32.32778);assert.equal(requestBody.kind,'bar');assert.equal(await page.locator('.venue-name').first().innerText(),'מקום בדיקה ב׳');assert.equal(await page.locator('.venue-photo img').count(),2);await page.locator('.venue-photo img').first().waitFor();
  await page.waitForTimeout(700);if(width===390)await page.screenshot({path:'/tmp/yotzim-mobile-results-fixture.png'});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);await page.locator('.details-button').first().click();assert.equal(await page.locator('#detail').evaluate(el=>el.open),true);assert.equal(await page.locator('#detailName').innerText(),'מקום בדיקה ב׳');await page.locator('#detail .close').click();assert.ok(!errors.length,errors.join('\n'));
  console.log('PASS responsive+search+detail',width);await context.close();
 }
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
