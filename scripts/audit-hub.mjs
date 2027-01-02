import {showGamePage} from './catalogue-page.mjs';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {games} from '../core.js';
import {publicEntries,snapshotCatalogue} from '../catalogue.js';
// Release-approved games add one offline-management stop without replacing the original controls.
const offlineApproved=new Set(['broom','headswap','swamp-gate','pipes','the-goblins-rest','football-manager','far-lantern','hell-descent','scree','taxi','thornmoot','dr-gary-pringle','merlin','unremembered','deadsignal','ink-ember','clockwork-nightingale','bass','office','scrapzilla','civ2']);
function expectedInfoControls(game,surprise=false){
 return ['Play '+game.title,'Read information',...(surprise?['Another suggestion']:[]),'Back to games','Home',...(offlineApproved.has(game.id)?['Offline options']:[]),'Share / feedback','Accessibility settings'];
}
const root=resolve('site'), output=resolve('hub-audit');
await mkdir(output,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path.endsWith('/hub.config.json')){res.writeHead(404);res.end();return;}
  // The hub closes games whose page is missing, so launches need a real page.
  if(/^\/(wrestler\/switch|taxi|deadsignal|pipes|merlin)\/$/.test(path)){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><html lang="en"><title>Game fixture</title></html>');return;}
  const file=resolve(root,'.'+(path==='/switch/'?'/index.html':path.replace(/^\/switch\//,'/')));
  if(!file.startsWith(root+'/'))throw Error('Invalid path');
  const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(data);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch();
try{
 // Exercise the actual default entry point before the bookmarked library audits.
 const station=await browser.newPage({viewport:{width:1366,height:768}});
 try{
  await station.addInitScript(()=>localStorage.setItem('switch-hub-v1',JSON.stringify({ttsEnabled:false,autoScan:false})));
  await station.goto('http://127.0.0.1:'+server.address().port+'/switch/');
  const home=station.locator('#home'),menu=station.locator('#menu'),welcome=station.locator('#welcome');
  await welcome.waitFor({state:'visible'});assert.equal(await welcome.getAttribute('open'),'');
  assert.equal(await station.title(),'Welcome. Play at your pace. | Switch Game Hub');
  assert.equal(await welcome.locator('button,a[data-welcome-link]').count(),5);
  assert.equal(await welcome.locator('.scanned').count(),0,'Welcome begins at a neutral stop');
  await station.keyboard.press('Enter');assert.ok(await welcome.isVisible(),'Neutral select cannot dismiss the welcome');
  await station.keyboard.press('Space');assert.equal(await welcome.locator('.scanned').getAttribute('data-speech'),'Enter the Hub');
  await station.waitForTimeout(150);await station.keyboard.press('Enter');await welcome.waitFor({state:'hidden'});
  assert.equal(await station.evaluate(()=>localStorage.getItem('switch-hub-welcome-dismissed-v1')),null,'Normal enter does not save dismissal');
  await home.waitFor({state:'visible'});assert.equal(await menu.isVisible(),false);
  await station.waitForTimeout(150);
  assert.equal(await home.locator('.station-card').count(),3);
  await station.keyboard.press('Space');
  assert.equal(await home.locator('.scanned').getAttribute('data-focus-key'),'home-primary');
  await station.keyboard.press('Enter');
  await menu.waitFor({state:'visible'});
  await menu.locator('[data-game=taxi]').waitFor();
  await menu.locator('[data-game=taxi]').click();
  const info=station.locator('#game-info');
  assert.equal(await info.locator('#info-controls button').count(),7);
  const infoStops=[];
  for(let i=0;i<7;i++){
   await station.waitForTimeout(100);await station.keyboard.press('Space');
   infoStops.push(await info.locator('.scanned strong').innerText());
   if(i===1){
    await station.waitForTimeout(100);await station.keyboard.press('Enter');
    assert.equal(await station.locator('#status').innerText(),'Speech is off. Information is shown above.');
    assert.equal(await info.locator('.scanned strong').innerText(),'Read information','Feedback keeps scan focus');
    assert.ok(await info.locator('#info-content').isVisible(),'Written information remains visible');
   }
  }
  assert.deepEqual(infoStops,['Play Switch Cab','Read information','Back to games','Home','Offline options','Share / feedback','Accessibility settings']);
  await station.keyboard.press('Enter');
  await station.locator('#settings').waitFor({state:'visible'});
  await station.getByRole('button',{name:'Advanced accessibility',exact:true}).click();
  await station.getByRole('button',{name:'Back to settings',exact:true}).click();
  await station.getByRole('button',{name:'Back to game information',exact:true}).click();
  assert.equal(await station.locator('#info-title').innerText(),'Switch Cab');
  assert.equal(await info.locator('.scanned').getAttribute('data-focus-key'),'info-settings','Back from settings restores the game information choice');
  await info.getByRole('button',{name:'Home',exact:true}).click();
  await home.waitFor({state:'visible'});
  await home.getByRole('button',{name:/^Choose a game/}).click();
  await menu.locator('[data-game=taxi]').click();
  await station.getByRole('button',{name:'Play Switch Cab'}).click();
  await station.waitForFunction(()=>document.querySelector('#status').textContent==='Playing Switch Cab');
  await station.locator('#back').click();
  await menu.getByRole('button',{name:'Home',exact:true}).click();
  await home.waitFor({state:'visible'});
  assert.match(await home.locator('.station-primary strong').innerText(),/Switch Cab/);
  await home.locator('.station-primary').click();
  await station.waitForFunction(()=>document.querySelector('#status').textContent==='Playing Switch Cab');
  await station.locator('#back').click();
  await home.waitFor({state:'visible'});
  assert.equal(await home.locator('.scanned').getAttribute('data-focus-key'),'home-primary');
  await home.getByRole('button',{name:/^Surprise me/}).click();
  await station.locator('#game-info').waitFor({state:'visible'});
  assert.equal(await station.locator('#player').isVisible(),false,'Surprise must never launch automatically');
  const first=await station.locator('#info-title').innerText();
  assert.notEqual(first,'Switch Cab','Suggest an unplayed game first');
  // Scheduled publishes also carry a real snapshot that may briefly offer a discovered game.
  const snapshot=await readFile(resolve(root,'catalogue-snapshot.json'),'utf8').then(JSON.parse).catch(()=>null);
  const suggestions=[...games,...(snapshotCatalogue(snapshot,new URL(station.url()).origin)??[])];
  const suggested=suggestions.find(game=>game.title===first);
  assert.ok(suggested,'Surprise chooses a catalogue game');
  assert.deepEqual(await station.locator('#info-controls button strong').allTextContents(),expectedInfoControls(suggested,true),'Surprise retains the exact expected actions');
  await station.locator('#game-info').getByRole('button',{name:'Accessibility settings',exact:true}).click();
  await station.getByRole('button',{name:'Back to game information',exact:true}).click();
  assert.equal(await station.locator('#info-title').innerText(),first,'Returning from settings keeps this surprise');
  await station.getByRole('button',{name:'Another suggestion',exact:true}).click();
  assert.notEqual(await station.locator('#info-title').innerText(),first);
  await station.getByRole('button',{name:'Back to games',exact:true}).click();
  await home.waitFor({state:'visible'});
  assert.equal(await home.locator('.scanned').getAttribute('data-focus-key'),'home-surprise');
  await home.getByRole('button',{name:'Select profile',exact:true}).click();
  await station.locator('#profile-controls button').filter({hasText:'Player 2'}).click();
  await station.getByRole('button',{name:'Back to games',exact:true}).click();
  assert.equal(await home.locator('.station-primary strong').innerText(),'Choose a game','Other profile does not inherit history');
  await station.reload();
  await welcome.waitFor({state:'visible'}); // Enter alone shows it next visit
  await welcome.getByRole('button',{name:'Enter & don’t show again',exact:true}).click();
  await welcome.waitFor({state:'hidden'});
  assert.equal(await station.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-welcome-dismissed-v1'))),true);
  await station.reload();await home.locator('.station-primary').waitFor();assert.equal(await welcome.isVisible(),false,'Dismissal persists across reload');
  await home.getByRole('button',{name:'About',exact:true}).click();
  await station.getByRole('button',{name:'Welcome screen',exact:true}).click();await welcome.waitFor({state:'visible'});
  await welcome.getByRole('button',{name:'Enter the Hub',exact:true}).click();await home.waitFor({state:'visible'});
  assert.equal(await station.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-welcome-dismissed-v1'))),true,'Reopening does not clear dismissal');
  console.log('PASS Welcome and Play Station: first entry, neutral scan, persisted dismissal, About reopen, continue, surprise, return focus');
 }finally{await station.close()}
 // Identical returning-player and deterministic speech fixtures in both
 // startup paths: the missing snapshot/fallback and the valid snapshot.
 const returningPlayer=page=>page.addInitScript(()=>{
   localStorage.setItem('switch-hub-welcome-dismissed-v1','true');
   localStorage.setItem('switch-hub-v1',JSON.stringify({ttsEnabled:true,autoScan:false}));
   localStorage.setItem('switch-hub-recent-v1',JSON.stringify([['taxi'],[],[],[]]));
   window.__speechLog=[];
   Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(text){this.text=text}},configurable:true});
   Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],speak(u){window.__speechLog.push(u.text);u.onstart?.();queueMicrotask(()=>u.onend?.())},cancel(){}},configurable:true});
  });
 // A full Pages build contains a valid startup snapshot. Blocking only the
 // discovery index won't exercise this loading state: the snapshot resolves
 // the game first. Explicitly model a missing snapshot in this test.
 const slowHome=await browser.newPage({viewport:{width:1366,height:768},serviceWorkers:'block'});
 let releaseCatalogue;
 try{
  const hold=new Promise(resolve=>{releaseCatalogue=resolve});
  await slowHome.route('**/catalogue-snapshot.json',route=>route.fulfill({status:404,body:''}));
  await slowHome.route('**/catalogue-index.json',async route=>{await hold;await route.fulfill({json:[]})});
  await returningPlayer(slowHome);
  await slowHome.goto('http://127.0.0.1:'+server.address().port+'/switch/');
  const loading=slowHome.locator('#home .station-loading');
  await loading.waitFor();assert.match(await loading.innerText(),/Loading your last game/);
  assert.equal(await loading.evaluate(e=>e.tagName),'DIV');
  assert.equal(await loading.locator('button,a,[tabindex="0"]').count(),0);
  await slowHome.keyboard.press('Space');
  assert.equal(await slowHome.locator('#home .scanned').getAttribute('data-focus-key'),'home-library');
  releaseCatalogue();
  await slowHome.getByRole('button',{name:/^Switch Cab /}).waitFor();
  assert.equal(await slowHome.locator('#home .scanned').getAttribute('data-focus-key'),'home-library','Loading keeps the current scan stop');
  assert.equal(await slowHome.locator('#home .station-primary').getAttribute('data-speech'),'Play again Switch Cab');
  assert.ok(!(await slowHome.evaluate(()=>window.__speechLog)).some(text=>text==='Play again'||text.includes('Loading your last game')),'No placeholder spoken');
  console.log('PASS Loading-safe Continue: noninteractive placeholder, real game label, stable scan');
 }finally{releaseCatalogue?.();await slowHome.close()}
 // A fresh, complete snapshot must expose the real Continue card even
 // while discovery is stalled, without speaking the temporary placeholder.
 // Use the same registry and 404 fixture manifests as the rest of the audit
 // so this also covers the path in CI's source/fixture build.
 const snapshotHome=await browser.newPage({viewport:{width:1366,height:768},serviceWorkers:'block'});
 let releaseSnapshotIndex;
 try{
  const hold=new Promise(resolve=>{releaseSnapshotIndex=resolve});
  const origin='http://127.0.0.1:'+server.address().port;
  const snapshot={schemaVersion:1,generatedAt:Date.now(),discovery:[],coverIndex:null,manifests:publicEntries([],null,origin).map(e=>({id:e.id,manifest:e.manifest,status:404}))};
  let manifestRequests=0;
  snapshotHome.on("request",request=>{if(new URL(request.url()).pathname.endsWith("/hub.config.json"))manifestRequests++});
  await snapshotHome.route('**/catalogue-snapshot.json',route=>route.fulfill({json:snapshot}));
  await snapshotHome.route('**/catalogue-index.json',async route=>{await hold;await route.fulfill({json:[]})});
  await returningPlayer(snapshotHome);
  await snapshotHome.goto(origin+'/switch/');
  await snapshotHome.getByRole('button',{name:/^Switch Cab /}).waitFor();
  assert.equal(manifestRequests,0,'The Continue card must resolve without any live game manifests');
  assert.equal(await snapshotHome.locator('#home .station-loading').count(),0);
  assert.equal(await snapshotHome.locator('#home .station-primary').getAttribute('data-speech'),'Play again Switch Cab');
  await snapshotHome.keyboard.press('Space');
  assert.equal(await snapshotHome.locator('#home .scanned').getAttribute('data-focus-key'),'home-primary');
  assert.ok(!(await snapshotHome.evaluate(()=>window.__speechLog)).some(text=>text==='Play again'||text.includes('Loading your last game')),'No placeholder spoken');
  releaseSnapshotIndex();
  console.log('PASS Snapshot Continue: direct real game label and first scan stop before discovery');
 }finally{releaseSnapshotIndex?.();await snapshotHome.close()}
 const fresh=await browser.newPage();
 try{
  await fresh.goto('http://127.0.0.1:'+server.address().port+'/switch/?view=library');
  await fresh.waitForFunction(()=>document.querySelectorAll('#menu .comic-game').length===5);
  assert.equal(await fresh.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-v1')).autoScan),true);
  assert.equal(await fresh.locator('#switch-mode').innerText(),'One switch mode');
  assert.equal(await fresh.locator('#hint').innerText(),'Auto scan · Press your switch to choose');
  await fresh.waitForFunction(()=>document.querySelector('#menu .comic-navigation button.scanned')!==null,null,{timeout:10000});
  assert.equal(await fresh.locator('#menu .comic-navigation button.scanned').getAttribute('data-speech'),'Start here');
  // One switch must be able to choose: in the default profile the
  // pause switch selects the highlighted choice instead of pausing.
  await fresh.keyboard.press('Space');
  assert.ok(await fresh.locator('#tutorial').isVisible(),'The pause switch chooses with one switch');
  assert.doesNotMatch(await fresh.locator('#status').innerText(),/Scanning paused/);
 }finally{await fresh.close()}

 // Start here is available without entering Settings, using only switch inputs.
 for(const autoScan of [true,false]){
  const page=await browser.newPage({viewport:{width:320,height:568}});
  try{
   await page.clock.install();
   await page.addInitScript(autoScan=>localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan,ttsEnabled:false,scanInterval:1000})),autoScan);
   await page.goto('http://127.0.0.1:'+server.address().port+'/switch/?view=library');
   await page.waitForFunction(()=>document.querySelector('#menu .comic-game'));
   const before=await page.evaluate(()=>localStorage.getItem('switch-hub-v1'));
   const choose=async label=>{
    const scanned=page.locator('.scanned');
    for(let attempt=0;attempt<6;attempt++){
     if(await scanned.count()&&await scanned.getAttribute('data-speech')===label){await page.keyboard.press('Enter');return}
     if(autoScan)await page.clock.runFor(1000);
     else {await page.clock.runFor(100);await page.keyboard.press('Space')}
    }
    assert.fail('The scan did not reach '+label);
   };
   await choose('Start here');
   assert.equal(await page.locator('#tutorial-title').textContent(),'Learn your switches');
   await choose(autoScan?'Practise one switch':'Practise two switches');
   await choose('Select me');
   await choose('Star');
   await choose('Finish practice');
   assert.equal(await page.locator('#tutorial-title').textContent(),'Well done!');
   await choose('Back to games');
   assert.ok(await page.locator('#menu').isVisible());
   assert.equal(await page.evaluate(()=>localStorage.getItem('switch-hub-v1')),before);
  }finally{await page.close()}
 }

 // Selecting a speech-only action with speech off still acknowledges the
 // selection and resumes auto-scan; it neither changes preferences nor adds a stop.
 const silent=await browser.newPage({viewport:{width:1280,height:720}});
 try{
  await silent.clock.install();
  await silent.addInitScript(()=>localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:true,ttsEnabled:false,scanInterval:1000,parking:'off'})));
  await silent.goto('http://127.0.0.1:'+server.address().port+'/switch/?view=library');
  await silent.locator('#menu [data-game=taxi]').waitFor();
  await silent.locator('#menu [data-game=taxi]').click();
  const selected=silent.locator('#game-info .scanned strong');
  for(let i=0;i<6;i++){
   if(await selected.count()&&await selected.innerText()==='Read information')break;
   await silent.clock.runFor(1000);
  }
  assert.equal(await selected.innerText(),'Read information');
  await silent.keyboard.press('Enter');
  assert.equal(await silent.locator('#status').innerText(),'Speech is off. Information is shown above.');
  assert.equal(await selected.innerText(),'Read information');
  assert.equal(await silent.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-v1')).ttsEnabled),false);
  await silent.clock.runFor(1000);
  assert.equal(await selected.innerText(),'Back to games','Auto-scan continues after silent information feedback');
 }finally{await silent.close()}

 // Deterministic speech engine: verify scan timing and input without relying on
 // installed OS voices. This checks event wiring, not actual acoustic output.
 const timing=await browser.newPage();
 try{
  await timing.addInitScript(()=>{
   localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:true,autoInput:'dual',scanInterval:1000,ttsEnabled:true,waitForSpeech:true,parking:'chosen'}));
   let utterance=null;
   window.__speechLog=[];
   Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(text){this.text=text}},configurable:true});
   Object.defineProperty(window,'speechSynthesis',{value:{
    getVoices:()=>[],get speaking(){return !!utterance},
    speak(u){utterance=u;window.__speechLog.push(u.text);u.onstart?.()},
    cancel(){utterance=null}
   },configurable:true});
   window.__finishSpeech=()=>{const u=utterance;utterance=null;u?.onend?.()};
  });
  await timing.goto('http://127.0.0.1:'+server.address().port+'/switch/?view=library');
  await timing.waitForFunction(()=>document.querySelectorAll('#menu .comic-game').length===5);
  // Start speech with a neutral press, before a choice is highlighted.
  await timing.waitForFunction(()=>document.querySelectorAll('#menu .scanned').length===0);
  await timing.keyboard.press('Enter');
  await timing.waitForFunction(()=>document.querySelector('#menu .scanned')?.dataset.speech==='Start here');
  await timing.waitForTimeout(1150);
  assert.equal(await timing.locator('#menu .scanned').count(),1);
  assert.equal(await timing.locator('#menu .scanned').getAttribute('data-speech'),'Start here');
  await timing.evaluate(()=>window.__finishSpeech());
  await timing.waitForFunction(()=>document.querySelector('#menu .scanned')?.dataset.speech==='Select profile');
  await timing.evaluate(()=>window.__finishSpeech());
  // The library now precedes the secondary tools in the scan. Complete each
  // actual card utterance, in order, rather than assuming the old sidebar order.
  for(const id of await timing.locator('#menu .comic-game').evaluateAll(bs=>bs.map(b=>b.dataset.game))){
   await timing.waitForFunction(id=>document.querySelector('#menu .scanned')?.dataset.game===id,id);
   await timing.evaluate(()=>window.__finishSpeech());
  }
  await timing.waitForFunction(()=>document.querySelector('#menu .scanned')?.dataset.speech==='Achievements');
  await timing.keyboard.press('Space');
  assert.match(await timing.locator('#status').innerText(),/Scanning paused/);
  assert.equal(await timing.locator('#hint').innerText(),'Scanning paused · Press your switch to resume');
  await timing.waitForTimeout(1150);
  assert.equal(await timing.locator('#menu .scanned').getAttribute('data-speech'),'Achievements');
  await timing.keyboard.press('Space');
  await timing.waitForFunction(()=>document.querySelector('#menu .scanned')?.dataset.speech==='Accessibility settings');
  // Choose a normal item, then resume the parked scan with any switch.
  await timing.keyboard.press('Enter');
  assert.ok(await timing.locator('#settings').isVisible());
  assert.match(await timing.locator('#status').innerText(),/Scanning parked/);
  assert.equal(await timing.locator('#hint').innerText(),'Scanning parked · Press your switch to resume');
  await timing.keyboard.press('Space');
  await timing.waitForFunction(()=>document.querySelector('#settings .scanned')!==null);
  assert.doesNotMatch(await timing.locator('#status').innerText(),/Scanning parked/);
  assert.equal(await timing.locator('#settings .scanned').getAttribute('data-speech'),'Set up switches');
  // Chosen parking waits for intentional narration rather than cutting it off.
  await timing.locator('#settings button').filter({hasText:'Test and calibrate switches'}).click();
  assert.ok(await timing.locator('#calibration').isVisible());
  const count=await timing.evaluate(()=>window.__speechLog.length);
  await timing.waitForTimeout(1150);
  assert.equal(await timing.evaluate(()=>window.__speechLog.length),count);
  await timing.keyboard.press('Enter'); // dismiss narration, not select practice target
  assert.match(await timing.locator('#switch-report').innerText(),/Practice selections: 0/);
  await timing.evaluate(()=>window.NarbeScanManager.updateSettings({waitForSpeech:false,parking:'off'}));
  await timing.waitForFunction(()=>document.querySelector('#calibration .scanned')!==null);
  const first=await timing.locator('#calibration .scanned').getAttribute('data-speech');
  await timing.waitForFunction(previous=>document.querySelector('#calibration .scanned')?.dataset.speech!==previous,first);
 }finally{await timing.close()}
 // Exercise the real hub scheduler with a controllable enhanced playback
 // boundary. No production hooks or neural assets are required for this test.
 const enhancedTiming=await browser.newPage();
 try{
  await enhancedTiming.addInitScript(()=>{
   localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:true,autoInput:'dual',scanInterval:1000,ttsEnabled:true,enhancedSpeech:true,enhancedVoice:'edith',waitForSpeech:false,parking:'off'}));
   const native=[];
   window.__nativeLog=native;
   Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(text){this.text=text}},configurable:true});
   Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],speak(u){native.push(u.text);u.onstart?.();queueMicrotask(()=>u.onend?.())},cancel(){}},configurable:true});
   const original=caches.has.bind(caches);
   caches.has=name=>name==='pico-experiment-v1'?Promise.resolve(true):original(name);
  });
  await enhancedTiming.route('**/pico/preview.mjs',route=>route.fulfill({contentType:'text/javascript',body:`
   let ready=false,pending;
   window.__enhancedLog=[];
   window.__finishEnhanced=()=>{const old=pending;pending=null;old?.resolve('played')};
   window.__rejectEnhanced=()=>{const old=pending;pending=null;old?.reject(Error('simulated playback failure'))};
   export async function restorePreview(){ready=true;window.__enhancedRestored=true}
   export function speechReady(){return ready}
   export function previewReady(){return ready}
   export function cancelPreview(){const old=pending;pending=null;old?.resolve('cancelled')}
   export function speakEnhanced(text,prefs){window.__enhancedLog.push({text,voice:prefs.enhancedVoice});return new Promise((resolve,reject)=>pending={resolve,reject})}
  `}));
  await enhancedTiming.goto('http://127.0.0.1:'+server.address().port+'/switch/?view=library');
  // Start speech with a neutral press, before a choice is highlighted.
  await enhancedTiming.waitForFunction(()=>document.querySelectorAll('#menu .scanned').length===0);
  await enhancedTiming.keyboard.press('Enter');
  // Restore the cached voice via the real gesture handler before timing it.
  await enhancedTiming.locator('header').click();
  await enhancedTiming.waitForFunction(()=>window.__enhancedRestored===true);
  await enhancedTiming.evaluate(()=>window.NarbeScanManager.updateSettings({autoScan:false}));
  await enhancedTiming.evaluate(()=>window.NarbeScanManager.updateSettings({autoScan:true}));
  await enhancedTiming.waitForFunction(()=>window.__enhancedLog?.at(-1)?.text==='Start here');
  assert.equal(await enhancedTiming.evaluate(()=>window.NarbeScanManager.getSettings().waitForSpeech),true);
  assert.equal(await enhancedTiming.evaluate(()=>window.__enhancedLog.at(-1).voice),'edith');
  await enhancedTiming.waitForTimeout(1250);
  assert.equal(await enhancedTiming.locator('#menu .scanned').getAttribute('data-speech'),'Start here');
  await enhancedTiming.evaluate(()=>window.__finishEnhanced());
  await enhancedTiming.waitForFunction(()=>window.__enhancedLog?.at(-1)?.text==='Select profile');
  await enhancedTiming.evaluate(()=>window.__finishEnhanced());
  for(const id of await enhancedTiming.locator('#menu .comic-game').evaluateAll(bs=>bs.map(b=>b.dataset.game))){
   await enhancedTiming.waitForFunction(id=>document.querySelector('#menu .scanned')?.dataset.game===id,id);
   await enhancedTiming.evaluate(()=>window.__finishEnhanced());
  }
  await enhancedTiming.waitForFunction(()=>document.querySelector('#menu .scanned')?.dataset.speech==='Achievements'&&window.__enhancedLog?.at(-1)?.text==='Achievements');
  await enhancedTiming.waitForTimeout(1250);
  assert.equal(await enhancedTiming.locator('#menu .scanned').getAttribute('data-speech'),'Achievements');
  await enhancedTiming.evaluate(()=>window.__rejectEnhanced());
  await enhancedTiming.waitForFunction(()=>window.__nativeLog.includes('Achievements'));
  await enhancedTiming.waitForFunction(()=>document.querySelector('#menu .scanned')?.dataset.speech==='Accessibility settings');
  await enhancedTiming.keyboard.press('Space');
  assert.match(await enhancedTiming.locator('#status').innerText(),/Scanning paused/);
  const count=await enhancedTiming.evaluate(()=>window.__enhancedLog.length);
  await enhancedTiming.waitForTimeout(1250);
  assert.equal(await enhancedTiming.evaluate(()=>window.__enhancedLog.length),count);
  console.log('PASS enhanced playback boundary: speech wait, fallback, Pause switch and cancellation');
 }finally{await enhancedTiming.close()}
 for(const [width,height] of [[1920,1080],[1753,772],[1366,768],[1280,720],[1024,768],[768,1024],[390,844]]){
  const page=await browser.newPage({viewport:{width,height}});
  try{
   await page.addInitScript(()=>localStorage.setItem('switch-hub-v1',JSON.stringify({ttsEnabled:false,autoScan:false})));
   await page.goto('http://127.0.0.1:'+server.address().port+'/switch/?view=library');
   await page.waitForFunction(()=>document.querySelectorAll('#menu .comic-game').length===(innerWidth<=600?3:5) && document.querySelectorAll('#menu button').length===(innerWidth<=600?10:11));
   await page.evaluate(()=>document.fonts.ready);
   const logo=page.locator('header img.brand-icon');
   const logoUrl=new URL(await logo.evaluate(img=>img.src));
   const appSrc=await page.locator('script[src^="app.js"]').getAttribute('src');
   const version=new URL(appSrc,page.url()).searchParams.get('shell');
   assert.match(version??'',/^[a-f0-9]{16}$/,'Built Hub must pin shell assets to its build');
   assert.equal(logoUrl.href,new URL('favicon.svg?shell='+version,page.url()).href);
   assert.ok(await logo.evaluate(async img=>{await img.decode();return img.naturalWidth>0&&img.getBoundingClientRect().width>0}));
   const result=await page.evaluate(async()=>{
    
    await document.fonts.load('24px Lexend');await document.fonts.load('600 24px Lexend');
    const rect=e=>e.getBoundingClientRect();
    const tiles=[...document.querySelectorAll('#menu button')].map(b=>{
     const r=rect(b),parent=rect(b.closest('.comic-gallery,.comic-navigation'));return {label:b.innerText,fit:r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&(innerWidth<=600||r.bottom<=innerHeight+1)&&r.top>=parent.top-1&&r.bottom<=parent.bottom+1&&r.left>=parent.left-1&&r.right<=parent.right+1,labels:[...b.querySelectorAll('strong,small,.symbol')].filter(e=>getComputedStyle(e).display!=='none').every(e=>{const t=rect(e);return t.top>=r.top-1&&t.left>=r.left-1&&t.bottom<=r.bottom+1&&t.right<=r.right+1&&e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1})};
    });
    return {tiles,images:document.querySelectorAll('#menu .comic-game img').length,fonts:[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family),scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight};
   });
   assert.equal(result.images,0,'No thumbnail in each game row');assert.ok(await page.locator('#menu .comic-game .game-blurb').evaluateAll(els=>els.every(e=>e.textContent.trim())));assert.equal(await page.locator('.comic-feature, .feature-play').count(),0,'No featured section');assert.ok(await page.locator('.comic-gallery').isVisible());assert.ok(await page.locator('.library-quick').isVisible());assert.ok(await page.locator('.library-tools').isVisible());assert.ok(result.fonts.includes('Lexend')&&!result.fonts.includes('Mooli'),JSON.stringify(result));assert.equal(await page.locator('link[rel=preload][href*=Mooli]').count(),0,'Unused display font must not be preloaded');
   await page.screenshot({path:output+'/layout-'+width+'x'+height+'.png',fullPage:true});
   assert.ok(result.tiles.every(t=>t.fit&&t.labels),JSON.stringify(result));
   assert.ok(result.scrollWidth<=width+1);assert.ok(result.scrollHeight<=height+1,JSON.stringify(result));
   assert.deepEqual(await page.locator('#menu button').evaluateAll(bs=>bs.map(b=>b.closest('nav')?'nav':'gallery')),[...Array(2).fill('nav'),...Array(width<=600?4:5).fill('gallery'),...Array(4).fill('nav')]);
   await page.keyboard.press('Tab');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'home-shortcut','Logo is the first native keyboard stop, not a switch scan stop');
   await page.keyboard.press('Tab');
   assert.equal(await page.locator('#menu .comic-navigation button').first().evaluate(b=>document.activeElement===b),true);
   await page.locator('#menu .comic-navigation button').first().blur();
   assert.equal(await page.locator('#switch-mode').innerText(),'Two switch mode');
   assert.equal(await page.locator('#hint').innerText(),'Next switch: move · Select switch: choose');
   await page.keyboard.press('Space');assert.equal(await page.locator('#menu .scanned').count(),1);
   assert.match(await page.locator('#status').innerText(),/^Start here — Set up or practise with one or two switches/);
   assert.equal(await page.locator('#menu .scanned').evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
   await page.screenshot({path:output+'/hub-'+width+'x'+height+'.png',fullPage:true});
   await showGamePage(page,'taxi');
   await page.locator('#menu .comic-game[data-game=taxi]:not([data-unavailable])').click();
   assert.ok(await page.locator('#info-image').evaluate(async img=>{await img.decode();return !img.hidden&&img.naturalWidth>0}),'Cover remains on the game information page');
   await page.locator('#info-controls button').first().click();
   assert.ok(await page.locator('#player').isVisible());
   assert.match(await page.locator('#game').getAttribute('src'),/\/taxi\/$/);
   await page.locator('#back').click();
   assert.equal(await page.locator('#menu .comic-game[data-game=taxi]:not([data-unavailable])').evaluate(b=>b.classList.contains('scanned')&&document.activeElement===b),true,'Return restores launching card focus');
   // Remove the test-only launch before exercising existing profile/history assertions.
   await page.evaluate(()=>{localStorage.removeItem('switch-hub-recent-v1');localStorage.removeItem('switch-hub-achievements-v1')});
   await page.reload();
   await page.waitForFunction(()=>document.querySelectorAll('#menu .comic-game').length===(innerWidth<=600?3:5));
   assert.equal(await page.locator('#menu button').filter({hasText:'Teachers and carers'}).count(),0);
   await page.locator('#menu button').filter({hasText:'Accessibility settings'}).click();
   await page.locator('#settings button').filter({hasText:'Teachers and carers'}).click();
   assert.ok(await page.locator('#support').isVisible());
   await page.locator('#support-controls button').filter({hasText:'Back to settings'}).click();
   await page.locator('#settings button').filter({hasText:'Back to games'}).click();
   await page.locator('#menu button').filter({hasText:'About'}).click();
   assert.match(await page.locator('#support-title').innerText(),/About Switch Game Hub/);
   assert.equal(await page.locator('#support-text p').count(),1);
   assert.equal(await page.locator('#support-text li').count(),5);
   assert.equal(await page.locator('#support-text li strong').count(),5);
   assert.ok(await page.locator('#support-text').evaluate(e=>parseFloat(getComputedStyle(e).lineHeight)/parseFloat(getComputedStyle(e).fontSize)>=1.34));
   assert.match(await page.locator('#support-text').innerText(),/automatic or manual scanning/);
   assert.ok(await page.locator('#support-controls button').filter({hasText:'Read information'}).isVisible());
   if(width>600)assert.ok(await page.locator('#support-controls').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight+1),'About controls must fit on screen');
   await page.locator('#support-controls button').filter({hasText:'Back to games'}).click();

   await page.locator('#menu button').filter({hasText:'Accessibility settings'}).click();
   await page.locator('#settings button').filter({hasText:'Test and calibrate switches'}).click();
   await page.keyboard.press('Space');
   await page.keyboard.press('Enter');
   assert.match(await page.locator('#switch-report').innerText(),/Practice selections: 1/);
   assert.equal(await page.locator('#status').innerText(),'Practice target — Select this target to practise.');
   await page.locator('#calibration-controls button').filter({hasText:'Input filter:'}).click();
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('narbe-scan-settings')).inputSensitivity),100);
   await page.locator('#calibration-controls button').filter({hasText:'Back to settings'}).click();
   await page.locator('#settings button').filter({hasText:'Back to games'}).click();
   assert.ok(await page.locator('#menu').isVisible());
   // The filter (now 100 ms) deliberately carries over from the previous screen.
   await page.waitForTimeout(150);
   await page.keyboard.press('Space');
   await page.waitForTimeout(150);
   await page.keyboard.press('Space');
   await page.keyboard.press('Enter');
   assert.ok(await page.locator('#profiles').isVisible());
   await page.waitForTimeout(150);
   await page.keyboard.press('Space');
   await page.waitForTimeout(150);
   await page.keyboard.press('Space');
   await page.keyboard.press('Enter');
   assert.equal(await page.locator('#profile-label').innerText(),'Player 2');
   await page.locator('#profile-controls button').filter({hasText:'Back to games'}).click();
   await page.locator('#menu button').filter({hasText:'Accessibility settings'}).click();
   await page.locator('#settings button').filter({hasText:/^Scan: /}).click();
   await page.locator('#settings button').filter({hasText:'Back to games'}).click();
   await page.locator('#menu button').filter({hasText:'Select profile'}).click();
   await page.locator('#profile-controls button').filter({hasText:'Player 1'}).click();
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-v1')).scanInterval),2000);
   await page.locator('#profile-controls button').filter({hasText:'Player 2'}).click();
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-v1')).scanInterval),3000);
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-profiles-v1')).selected),1);
   await page.screenshot({path:output+'/profiles-'+width+'x'+height+'.png',fullPage:true});
   await page.locator('#profile-controls button').filter({hasText:'Back to games'}).click();
   for(const game of games){
    await showGamePage(page,game.id);
    await page.locator('#menu .comic-game').filter({has:page.locator('strong',{hasText:game.title})}).click();
    assert.equal(await page.locator('#info-title').innerText(),game.title);
    assert.match(await page.locator('#info-content').innerText(),/Controls:/);
    assert.match(await page.locator('#info-content').innerText(),/One-switch automatic or two-switch manual scanning\. Keyboard mode: move the highlight or focus a control and choose\./);
    assert.match(await page.locator('#info-content').innerText(),/Age and content \(not a rating\):/);
    assert.equal(await page.locator('#player').isVisible(),false);
    assert.deepEqual(await page.locator('#info-controls button strong').allTextContents(),expectedInfoControls(game),game.id+' game information controls');
    const fit=await page.locator('#info-controls').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight+1);
    assert.ok(fit,game.id+' info controls outside viewport '+width+'x'+height);
    await page.locator('#info-controls button').filter({hasText:'Read information'}).click();
    if(game.id==='office')await page.screenshot({path:output+'/info-'+width+'x'+height+'.png',fullPage:true});
    await page.locator('#info-controls button').filter({hasText:'Back to games'}).click();
   }
   await showGamePage(page,'office');
   await page.locator('#menu .comic-game').filter({has:page.locator('strong',{hasText:'The Office'})}).click();
   await page.locator('#info-controls button').filter({hasText:'Play The Office'}).click();
   assert.ok(await page.locator('#player').isVisible());
   await page.locator('#back').click();
   assert.equal(await page.locator('#menu [data-game="office"]').evaluate(b=>b.classList.contains('scanned')&&document.activeElement===b),true,'Return restores catalogue focus');
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-recent-v1'))),[[],['office'],[],[]]);
   await page.locator('#menu button').filter({hasText:'Recently played'}).click();
   assert.match(await page.locator('#recent-controls').innerText(),/Play again: THE OFFICE - Wrestling Management/);
   await page.locator('#recent-controls button').filter({hasText:'Play again: The Office'}).click();
   assert.ok(await page.locator('#player').isVisible());
   await page.locator('#back').click();
   assert.equal(await page.locator('#menu [data-return-recent="true"]').evaluate(b=>b.classList.contains('scanned')&&document.activeElement===b),true,'Return restores recent navigation focus');
   await page.locator('#menu button').filter({hasText:'Select profile'}).click();
   await page.locator('#profile-controls button').filter({hasText:'Player 1'}).click();
   await page.locator('#profile-controls button').filter({hasText:'Back to games'}).click();
   assert.equal(await page.locator('#menu button').filter({hasText:'Recently played'}).count(),0);
   await page.locator('#menu button').filter({hasText:'Accessibility settings'}).click();
   await page.locator('#settings button').filter({hasText:'Advanced accessibility'}).click();
   await page.locator('#advanced-controls button').filter({hasText:'High contrast:'}).click();
   await page.locator('#advanced-controls button').filter({hasText:'Larger text:'}).click();
   await page.locator('#advanced-controls button').filter({hasText:'Reduced motion:'}).click();
   await page.locator('#advanced-controls button').filter({hasText:'Highlight colour:'}).click();
   assert.deepEqual(await page.evaluate(()=>[document.documentElement.dataset.contrast,document.documentElement.dataset.largeText,document.documentElement.dataset.motion,document.documentElement.dataset.highlight]),['high','true','reduced','cyan']);
   await page.screenshot({path:output+'/advanced-'+width+'x'+height+'.png',fullPage:true});
   await page.locator('#advanced-controls button').filter({hasText:'Speech options'}).click();
   await page.locator('#advanced-controls button').filter({hasText:'Speech speed:'}).click();
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('narbe-voice-settings')).rate),1.25);
   await page.locator('#advanced-controls button').filter({hasText:'Display options'}).click();
   await page.locator('#advanced-controls button').filter({hasText:'Scanning options'}).click();
   const readWait=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('narbe-scan-settings')).waitForSpeech);
   const initialWait=await readWait();
   await page.locator('#advanced-controls button').filter({hasText:'Wait for speech:'}).click();
   assert.equal(await readWait(),!initialWait);
   await page.locator('#advanced-controls button').filter({hasText:'Wait for speech:'}).click();
   assert.equal(await readWait(),initialWait);
   if(!initialWait)await page.locator('#advanced-controls button').filter({hasText:'Wait for speech:'}).click();
   assert.equal(await readWait(),true);
   await page.locator('#advanced-controls button').filter({hasText:'Back to settings'}).click();
   await page.locator('#settings button').filter({hasText:'Back to games'}).click();
   await page.locator('#menu button').filter({hasText:'Select profile'}).click();
   await page.locator('#profile-controls button').filter({hasText:'Player 2'}).click();
   assert.equal(await page.evaluate(()=>document.documentElement.dataset.contrast),'normal');
   await page.locator('#profile-controls button').filter({hasText:'Back to games'}).click();
   await page.locator('#menu button').filter({hasText:'Accessibility settings'}).click();
   await page.locator('#settings button').filter({hasText:'Getting started'}).click();
   const saved=await page.evaluate(()=>localStorage.getItem('switch-hub-v1'));
   await page.locator('#tutorial-controls button').filter({hasText:'Practise two switches'}).click();
   await page.keyboard.press('Space');await page.keyboard.press('Enter');
   assert.equal(await page.locator('#tutorial-title').innerText(),'Choose the correct item');
   await page.waitForTimeout(150);await page.keyboard.press('Space');await page.waitForTimeout(150);await page.keyboard.press('Space');await page.waitForTimeout(150);await page.keyboard.press('Enter');
   assert.equal(await page.locator('#tutorial-title').innerText(),'Return safely');
   await page.waitForTimeout(150);await page.keyboard.press('Space');await page.keyboard.press('Enter');
   assert.equal(await page.locator('#tutorial-title').innerText(),'Well done!');
   await page.locator('#tutorial-controls button').filter({hasText:'Practise again'}).click();
   await page.locator('#tutorial-controls button').filter({hasText:'Practise one switch'}).click();
   await page.waitForFunction(()=>document.querySelector('#tutorial-controls .scanned')?.textContent==='Select me',null,{timeout:8000});
   await page.keyboard.press('Enter');
   assert.equal(await page.locator('#tutorial-title').innerText(),'Choose the correct item');
   assert.equal(await page.evaluate(()=>localStorage.getItem('switch-hub-v1')),saved);
   await page.screenshot({path:output+'/tutorial-'+width+'x'+height+'.png',fullPage:true});
   await page.locator('#tutorial-controls button').filter({hasText:'Back to games'}).click();
   await page.locator('#menu .comic-navigation button').filter({hasText:'Achievements'}).click();
   assert.match(await page.locator('#achievement-controls').innerText(),/First adventure — Earned/);
   await page.locator('#achievement-controls button').filter({hasText:'More milestones'}).click();
   await page.locator('#achievement-controls button').filter({hasText:'More milestones'}).click();
   assert.match(await page.locator('#achievement-controls').innerText(),/Two-switch learner — Earned/);
   await page.screenshot({path:output+'/achievements-'+width+'x'+height+'.png',fullPage:true});
   await page.locator('#achievement-controls button').filter({hasText:'Hide milestones'}).click();
   assert.equal(await page.locator('#achievement-controls button').count(),2);
   await page.locator('#achievement-controls button').filter({hasText:'Show milestones'}).click();
   assert.match(await page.locator('#achievement-controls').innerText(),/First adventure — Earned/);
   await page.locator('#achievement-controls button').filter({hasText:'Back to games'}).click();
   assert.ok(await page.locator('#menu').isVisible());
   await page.locator('#menu button').filter({hasText:'Accessibility settings'}).click();
   assert.equal(await page.locator('#settings button').filter({hasText:'Personal achievements'}).count(),0);
   await page.locator('#settings button').filter({hasText:'Teachers and carers'}).click();
   assert.equal(await page.locator('#support-controls button').count(),7);
   const support=async label=>page.locator('#support-controls :is(button,a)').filter({has:page.locator('strong').filter({hasText:label})}).first().click();
   const fits=async()=>{if(width>600)assert.ok(await page.locator('#support-controls').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight+1),await page.locator('#support-title').innerText()+' fits '+width+'x'+height)};
   await support('Game guide');await page.waitForFunction(()=>document.querySelector('#support-title').textContent==='Game guide');
   await support('All games');await fits();
   await support('Switch Cab');
   assert.match(await page.locator('#support-title').innerText(),/Switch Cab — Challenge, 1 of 4/);await fits();
   await support('Next page');assert.match(await page.locator('#support-title').innerText(),/Possible obstacles/);await fits();
   await page.screenshot({path:output+'/game-guide-'+width+'x'+height+'.png',fullPage:true});
   await support('Back to list');await support('Back to game guide');await support('Back to parents');
   await support('Accessibility options');await support('Speed and timing');
   assert.match(await page.locator('#support-text').innerText(),/how long each choice stays lit/);await fits();
   await support('Back to list');await support('Back to parents');
   await support('Research');await fits();await support('Next page');await support('Settings make a difference');await support('Next page');await fits();
   assert.match(await page.locator('#support-text').innerText(),/Source: Koester and Simpson/);
   const source=page.locator('#support-controls a[data-scan-link]');
   assert.match(await source.getAttribute('href'),/^https:/);assert.equal(await source.getAttribute('rel'),'noopener noreferrer');
   await page.screenshot({path:output+'/research-'+width+'x'+height+'.png',fullPage:true});
   await support('Back to list');await support('Back to parents');
   await support('Practical advice');await support('Set up switches');
   assert.match(await page.locator('#support-text').innerText(),/calibrate switches/);
   await page.locator('#support-controls button').filter({hasText:'Next page'}).click();
   assert.match(await page.locator('#support-text').innerText(),/pause switch/i);
   await support('Back to list');await support('Back to parents');
   await page.locator('#support-controls button').filter({hasText:'Player summaries'}).click();
   await page.locator('#support-controls button').filter({hasText:'Player 2'}).click();
   assert.match(await page.locator('#support-title').innerText(),/Player 2/);
   await page.locator('#support-controls button').filter({hasText:'Next page'}).click();
   assert.match(await page.locator('#support-text').innerText(),/THE OFFICE - Wrestling Management/);
   await page.locator('#support-controls button').filter({hasText:'Next page'}).click();
   assert.match(await page.locator('#support-text').innerText(),/milestones/i);
   if(width>600)assert.ok(await page.locator('#support-controls').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight+1));
   await page.screenshot({path:output+'/support-'+width+'x'+height+'.png',fullPage:true});
   await page.locator('#support-controls button').filter({hasText:'Back to player summaries'}).click();
   await support('Back to parents');
   await page.locator('#support-controls button').filter({hasText:'Back to settings'}).click();
   await page.locator('#settings button').filter({hasText:'Teachers and carers'}).click();
   await page.locator('#support-controls button').filter({hasText:'Manage profiles'}).click();
   const profileKeys=['switch-hub-profiles-v1','switch-hub-recent-v1','switch-hub-achievements-v1','switch-hub-game-awards-v1','switch-hub-game-progress-v1'];
   const snapshot=()=>page.evaluate(keys=>keys.map(k=>JSON.parse(localStorage.getItem(k))),profileKeys);
   const original=await snapshot();
   const ids=await page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-save-identities-v1')));
   await page.evaluate(ids=>{localStorage.setItem('switch-hub-save-v1:'+ids[0]+':pipes:run','p1');localStorage.setItem('switch-hub-save-v1:'+ids[1]+':pipes:run','p2');localStorage.setItem('tideworksArcade','legacy')},ids);
   // Saves kept in databases: one for each player and one from outside the hub.
   await page.evaluate(async ids=>{for(const name of [...ids.slice(0,2).map(id=>'switch-hub-save-v1:'+id+':civ2:files'),'OpenCiv2'])await new Promise((ok,no)=>{const r=indexedDB.open(name);r.onsuccess=()=>{r.result.close();ok()};r.onerror=no})},ids);
   await page.locator('#support-controls button').filter({hasText:'Player 1'}).click();
   assert.match(await page.locator('#support-text').innerText(),/permanently removes/);
   await page.locator('#support-controls button').filter({hasText:'Cancel'}).click();
   assert.deepEqual(await snapshot(),original);
   await page.locator('#support-controls button').filter({hasText:'Player 1'}).click();
   await page.locator('#support-controls button').filter({hasText:'Confirm clear Player 1'}).click();
   await page.waitForFunction(()=>document.querySelector('#support-title').textContent==='Profile cleared',null,{timeout:5000});
   const cleared=await snapshot();
   assert.deepEqual(await page.evaluate(async()=>(await indexedDB.databases()).map(d=>d.name).filter(n=>/civ2:files$|^OpenCiv2$/.test(n)).sort()),['OpenCiv2','switch-hub-save-v1:'+ids[1]+':civ2:files']);
   assert.equal(cleared[0].slots[0],null);
   assert.deepEqual(await page.evaluate(ids=>[localStorage.getItem('switch-hub-save-v1:'+ids[0]+':pipes:run'),localStorage.getItem('switch-hub-save-v1:'+ids[1]+':pipes:run'),localStorage.getItem('tideworksArcade')],ids),[null,'p2','legacy']);
   assert.deepEqual(cleared[0].slots[1],original[0].slots[1]);
   assert.deepEqual(cleared[1][0],[]);
   assert.deepEqual(cleared[2][0],{played:[],practice:false,one:false,two:false,visible:true});
   assert.deepEqual(cleared[3][0],[]);
   assert.deepEqual(cleared[4][0],{});
   for(let k=1;k<5;k++)if(original[k])assert.deepEqual(cleared[k][1],original[k][1]);
   await page.locator('#support-controls button').filter({hasText:'Back to manage profiles'}).click();
   assert.equal(await page.locator('#support-controls button').filter({hasText:'Player 1'}).count(),0);
   await page.locator('#support-controls button').filter({hasText:'Player 2'}).click();
   await page.locator('#support-controls button').filter({hasText:'Confirm clear Player 2'}).click();
   await page.waitForFunction(()=>document.querySelector('#support-title').textContent==='Profile cleared',null,{timeout:5000});
   assert.equal(await page.locator('#switch-mode').innerText(),'One switch mode');
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-profiles-v1')).selected),1);
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-recent-v1'))[1]),[]);
   console.log('PASS individual profile management '+width+'x'+height);
   console.log('PASS teacher and carer area '+width+'x'+height);
   console.log('PASS achievements '+width+'x'+height);
   console.log('PASS tutorial '+width+'x'+height);
   console.log('PASS advanced accessibility '+width+'x'+height);
   console.log('PASS recent games '+width+'x'+height);
   console.log('PASS game information '+width+'x'+height);
   console.log('PASS profiles '+width+'x'+height);
   console.log('PASS calibration '+width+'x'+height);
   console.log('PASS '+width+'x'+height+' '+JSON.stringify(result));
  }finally{await page.close()}
 }
}finally{await browser.close();server.close()}
