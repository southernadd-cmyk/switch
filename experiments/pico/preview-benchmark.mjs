import {readFile,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const assets=resolve('site/pico'),root=resolve('.');
const server=createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/taxi/'||path.startsWith('/taxi/?')){res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Test game</title>');return}
 if(!path.startsWith('/switch/'))throw Error('scope');
 const name=path.slice(8)||'index.html';
 const allowed=['index.html','app.js','core.js','carers.js','style.css','catalogue.js','protocol.js','favicon.svg'];
 const p=name.startsWith('pico/')?resolve(assets,name.slice(5)):allowed.includes(name)?resolve(root,name):null;
 if(!p||!p.startsWith(root+'/'))throw Error('missing');
 const body=await readFile(p);res.setHeader('Content-Type',/\.(mjs|js)$/.test(p)?'text/javascript':extname(p)==='.wasm'?'application/wasm':extname(p)==='.html'?'text/html':extname(p)==='.css'?'text/css':'application/octet-stream');res.end(body);
}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 const requests=[];
 page.on('request',r=>{if(r.url().includes('/pico/'))requests.push(r.url())});
 await page.addInitScript(()=>{localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:false,ttsEnabled:false}));window.__audioStarted=0;window.__nativeSpeech=[];Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(text){this.text=text}},configurable:true});Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],cancel(){},speak(u){window.__nativeSpeech.push(u.text);u.onstart?.();queueMicrotask(()=>u.onend?.())}},configurable:true});const start=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...args){window.__audioStarted++;return start.apply(this,args)}});
 await page.goto('http://127.0.0.1:'+server.address().port+'/switch/?view=library');
 const click=async(selector,label)=>page.locator(selector).filter({hasText:label}).click();
 await click('#menu button','Accessibility settings');
 await click('#settings button','Advanced accessibility');
 await click('#advanced-controls button','Speech options');
 await page.locator('#advanced-controls button[data-speech="Enhanced voices"]').click();
 assert.equal(requests.length,0,'No neural download before opt-in');
 await click('#advanced-controls button','Enhanced voice: Eleanor');
 assert.match(await page.locator('#advanced-controls').innerText(),/Enhanced voice: Edith/);
 await click('#advanced-controls button','Download enhanced voices');
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('ready to preview'),null,{timeout:120000});
 await click('#advanced-controls button','Preview selected voice');
 await page.waitForFunction(()=>window.__audioStarted>0,null,{timeout:30000});
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('preview complete'),null,{timeout:30000});
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-v1')).ttsEnabled),false);
 await click('#advanced-controls button','Enhanced hub speech: Off');
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('switch-hub-v1')).enhancedSpeech===true);
 await click('#advanced-controls button','Speech options');
 assert.match(await page.locator('#advanced-controls [data-voice-picker]').innerText(),/Voice: Edith \(Enhanced\)/);
 await page.locator('#advanced-controls [data-voice-picker]').click();
 assert.match(await page.locator('#advanced-controls [data-voice-picker]').innerText(),/Voice: Otis \(Enhanced\)/);
 await page.locator('#advanced-controls [data-voice-picker]').click();
 assert.match(await page.locator('#advanced-controls [data-voice-picker]').innerText(),/Voice: Frank \(Enhanced\)/);
 await page.locator('#advanced-controls [data-voice-picker]').click();
 assert.match(await page.locator('#advanced-controls [data-voice-picker]').innerText(),/\(Device\)/);
 await page.locator('#advanced-controls [data-voice-picker]').click();
 await page.waitForFunction(()=>document.querySelector('[data-voice-picker]')?.textContent.includes('Eleanor (Enhanced)'));
 await page.locator('#advanced-controls [data-voice-picker]').click();
 assert.match(await page.locator('#advanced-controls [data-voice-picker]').innerText(),/Voice: Edith \(Enhanced\)/);
 await click('#advanced-controls button','Back to settings');
 await click('#settings button','Speech: Off');
 await click('#settings button','Back to games');
 const started=await page.evaluate(()=>window.__audioStarted);
 await page.keyboard.press('Space');
 await page.waitForFunction(n=>window.__audioStarted>n,started,{timeout:30000});
 // Unknown text must still be spoken through the native controller.
 // Native fallback is covered by the deterministic hybrid controller tests.
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-v1')).enhancedVoice),'edith');
 assert.equal(await page.evaluate(()=>window.SwitchHubSpeech.speak(window,'Select profile.',()=>{})),false);
 // Launch the hub's real taxi entry against an isolated same-origin game document.
 await page.locator('#menu button').filter({hasText:'Switch Cab'}).first().click();
 await page.locator('#info-controls button').filter({hasText:'Play Switch Cab'}).click();
 await page.waitForFunction(()=>document.querySelector('#game').contentWindow?.location.pathname==='/taxi/');
 const frame=page.frames().find(f=>f.url().includes('/taxi/'));
 if(!frame)throw Error('Missing test game frame');
 const before=await page.evaluate(()=>window.__audioStarted);
 const outcome=await frame.evaluate(()=>new Promise(resolve=>{
  if(!parent.SwitchHubSpeech.speak(window,'Select player two.',resolve))resolve('declined');
 }));
 assert.equal(outcome,'ended');
 assert.ok(await page.evaluate(n=>window.__audioStarted>n,before),'Game speech uses shared neural audio');
 const report={gameBridgeAudio:true,hubScanAudio:true,profilePreference:true,optIn:true,selectedVoice:'Edith',webAudioStarted:true,previewCompleted:true,deviceSpeechUnchanged:true,requests:requests.length,scope:'Browser playback lifecycle; no listening or deployed transfer measurement.'};
 await writeFile('pico-frontend/preview-report.json',JSON.stringify(report,null,2));console.log(report);
}finally{await browser.close();server.close()}
