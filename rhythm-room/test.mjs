import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base='http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true});
for(const size of [{width:390,height:844},{width:1366,height:900}]){
 const page=await browser.newPage({viewport:size});const errs=[];page.on('pageerror',e=>errs.push(e.message));
 await page.goto(base+'/rhythm/');await page.locator('#cards button').first().waitFor();
 await page.locator('#mute').click();
 assert.equal(await page.locator('#cards button').count(),3);
 await page.locator('#cards button').first().click();await page.locator('#listen').click();
 for(const level of [1,2,3]){
  await page.locator('[data-level="'+level+'"]').click();
  const count=await page.locator('#cards button').count();assert.equal(count,[3,5,10,11][level]);
  await page.locator('#listen').click();await page.locator('#next').isDisabled();
 }
 await page.locator('#choices button').first().click();
 if(await page.locator('#next').isDisabled()){await page.locator('#choices button').nth(1).click();if(await page.locator('#next').isDisabled())await page.locator('#choices button').nth(2).click()}
 assert.equal(await page.locator('#score').textContent(),'1 correct');await page.locator('#next').click();
 for(let n=0;n<4;n++)await page.locator('#build-cards button').nth(n).click();
 assert.equal(await page.locator('#bar .full').count(),4);assert.ok(await page.locator('#play-bar').isEnabled());
 await page.locator('#play-bar').click();await page.locator('#stop').click();await page.locator('#undo').click();assert.equal(await page.locator('#bar .full').count(),3);await page.locator('#clear').click();assert.equal(await page.locator('#bar .full').count(),0);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
 const broken=await page.locator('img').evaluateAll(xs=>xs.filter(x=>!x.complete||x.naturalWidth===0).map(x=>x.src));assert.deepEqual(broken,[]);
 assert.deepEqual(errs,[]);
 await page.screenshot({path:'rhythm-build/room-'+size.width+'.png',fullPage:true});
 await page.close();
}
const p=await browser.newPage();await p.goto(base+'/rhythm/workbook.html');await p.evaluate(()=>document.fonts.ready);await p.locator('.page').last().waitFor();
assert.equal(await p.locator('.page').count(),8);
const over=await p.locator('.page').evaluateAll(xs=>xs.map((e,i)=>({n:i+1,scroll:e.scrollHeight,client:e.clientHeight})).filter(x=>x.scroll>x.client+2));assert.deepEqual(over,[]);
await p.pdf({path:'dist/rhythm/rhythm-workbook.pdf',format:'A4',printBackground:true,preferCSSPageSize:true,displayHeaderFooter:false});
await p.screenshot({path:'rhythm-build/workbook-first.png',fullPage:false});
await browser.close();console.log('Mobile and desktop controls, all difficulty levels, one full rhythm, scoring, image loads and eight-page PDF passed.');
