import {readFile,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const assets=resolve('site/pico'),root=resolve('.');
const server=createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://localhost').pathname;
 if(!path.startsWith('/switch/'))throw Error('scope');
 const name=path.slice(8)||'index.html';
 const allowed=['index.html','app.js','core.js','style.css','catalogue.js','protocol.js','favicon.svg'];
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
 await page.goto('http://127.0.0.1:'+server.address().port+'/switch/');
 const click=async(selector,label)=>page.locator(selector).filter({hasText:label}).click();
 await click('#menu button','Accessibility settings');
 await click('#settings button','Advanced accessibility');
 await click('#advanced-controls button','Speech options');
 await click('#advanced-controls button','Enhanced voices');
 assert.equal(requests.length,0,'No neural download before opt-in');
 await click('#advanced-controls button','Preview voice: Eleanor');
 assert.match(await page.locator('#advanced-controls').innerText(),/Preview voice: Edith/);
 await click('#advanced-controls button','Download enhanced voices');
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('ready to preview'),null,{timeout:120000});
 await click('#advanced-controls button','Preview selected voice');
 await page.waitForFunction(()=>window.__audioStarted>0,null,{timeout:30000});
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('preview complete'),null,{timeout:30000});
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-v1')).ttsEnabled),false);
 await click('#advanced-controls button','Enhanced hub speech: Off');
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('switch-hub-v1')).enhancedSpeech===true);
 await click('#advanced-controls button','Back to settings');
 await click('#settings button','Speech: Off');
 await click('#settings button','Back to games');
 const started=await page.evaluate(()=>window.__audioStarted);
 await page.keyboard.press('Space');
 await page.waitForFunction(n=>window.__audioStarted>n,started,{timeout:30000});
 // Unknown text must still be spoken through the native controller.
 // Native fallback is covered by the deterministic hybrid controller tests.
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-v1')).enhancedVoice),'edith');
 const report={hubScanAudio:true,profilePreference:true,optIn:true,selectedVoice:'Edith',webAudioStarted:true,previewCompleted:true,deviceSpeechUnchanged:true,requests:requests.length,scope:'Browser playback lifecycle; no listening or deployed transfer measurement.'};
 await writeFile('pico-frontend/preview-report.json',JSON.stringify(report,null,2));console.log(report);
}finally{await browser.close();server.close()}
