import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const b=await chromium.launch({headless:true});
for(const mobile of [true,false]){
 const page=await b.newPage({viewport:{width:mobile?390:1366,height:mobile?844:900},isMobile:mobile,hasTouch:mobile});
 const errs=[];page.on('pageerror',e=>errs.push(e.message));
 await page.addInitScript(()=>{
  window.__started=[];window.__decoded=[];window.__native=0;window.__peak=0;window.__analyzers=[];
  const start=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(t){const arr=this.buffer.getChannelData(0);let peak=0;for(const x of arr)peak=Math.max(peak,Math.abs(x));window.__started.push({t,seconds:this.buffer.duration,peak});return start.apply(this,arguments)};
  const decode=AudioContext.prototype.decodeAudioData;AudioContext.prototype.decodeAudioData=function(...args){return decode.apply(this,args).then(buf=>{const arr=buf.getChannelData(0);window.__decoded.push({length:buf.length,rate:buf.sampleRate,rms:Math.sqrt(arr.reduce((s,v)=>s+v*v,0)/arr.length)});return buf})};
  const native=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){window.__native++;return native.apply(this,arguments)};
  const connect=AudioNode.prototype.connect;AudioNode.prototype.connect=function(target,...args){const r=connect.call(this,target,...args);if(target===this.context.destination){let a=this.context.createAnalyser();a.fftSize=512;connect.call(this,a);window.__analyzers.push(a);const arr=new Float32Array(a.fftSize);const t=setInterval(()=>{a.getFloatTimeDomainData(arr);window.__peak=Math.max(window.__peak,...arr.map(Math.abs))},10);setTimeout(()=>clearInterval(t),2000)}return r};
 });
 await page.goto('http://127.0.0.1:8765/rhythm/');await page.locator('#cards button').first().waitFor();
 await page.locator('#sound-test').click();await page.waitForFunction('window.__native===1 && window.__decoded.length===1');
 await page.locator('[data-level="3"]').click();
 await page.locator('#cards button').filter({hasText:'El · e · phant · El · e · phant'}).click();
 await page.waitForFunction('window.__started.length===6');
 await page.waitForFunction('window.__peak>.025');
 const d=await page.evaluate('window.__decoded[0]'),s=await page.evaluate('window.__started'),peak=await page.evaluate('window.__peak');
 assert.ok(d.rms>.06 && s.every(x=>x.peak>.6));for(let i=0;i<5;i++)assert.ok(Math.abs(s[i+1].t-s[i].t-60/72/6)<.002);
 await page.locator('#mute').click();await page.locator('#cards button').first().click();await page.waitForTimeout(300);assert.equal(await page.evaluate('window.__started.length'),6);
 await page.locator('#sound-test').click();await page.waitForFunction('window.__native===2');
 await page.locator('#volume').fill('100');assert.equal(await page.locator('#volume-value').evaluate(e=>e.value),'100');
 assert.deepEqual(errs,[]);
 console.log('AUDIBLE_RHYTHM_OUTPUT',mobile?'mobile':'desktop',d,peak,'six exact note starts, mute and native playback checked');await page.close();
}await b.close();