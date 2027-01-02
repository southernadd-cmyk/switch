// Exercise the Hub's actual versioned shell and real browser CacheStorage,
// ServiceWorker and Web Locks against a small deterministic opted-in game.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {publicEntries} from '../catalogue.js';
const root=resolve('site'),worker=await readFile(new URL('../tests/fixtures/offline-game-worker.js',import.meta.url));
const hash=b=>createHash('sha256').update(b).digest('hex'),type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp'};
const fixtureCover=await readFile(new URL('../previews/clockwork-nightingale.webp',import.meta.url));
const id='broom',config={schemaVersion:1,id,title:'Broom fixture',description:'Verified offline game fixture',image:'cover.webp',version:'1',launchPath:'./',standalone:true,profileSaves:1,hubs:{switch:true,benny:false}};
const makeRelease=label=>{
 const assets={'index.html':Buffer.from('<!doctype html><html lang="en"><title>Broom fixture</title><link rel="stylesheet" href="game.css"><h1>Loading fixture</h1><button id="score">Score</button><button id="exit">Return to Hub</button><script src="game.js"></script></html>'),'game.css':Buffer.from('body{background:#fff;color:#000}button{padding:15px}'),'game.js':Buffer.from(`document.querySelector('h1').textContent='Release ${label}';const profile=new URL(location.href).searchParams.get('hubProfile');const key='switch-hub-save-v1:'+profile+':broom:offline-fixture';document.querySelector('#score').onclick=()=>{localStorage.setItem(key,String(Number(localStorage.getItem(key)||0)+1))};document.querySelector('#exit').onclick=()=>parent.postMessage({action:'focusBackButton'},location.origin);`),'hub.config.json':Buffer.from(JSON.stringify(config))};
 const files=Object.keys(assets).sort().map(path=>({path,bytes:assets[path].length,sha256:hash(assets[path])}));
 return {assets,manifest:{schemaVersion:1,gameId:id,version:hash(JSON.stringify(files)),entry:'index.html',files,totalBytes:files.reduce((n,f)=>n+f.bytes,0)}};
};
const first=makeRelease('one'),second=makeRelease('two');let release=first,corrupt=false,delayFile=false,delayRequested=false,disconnect=false,network=[],origin,releaseFile,gate;
const discovery=[{id,path:'/broom/'}];
const coverIndex=()=>({schemaVersion:1,covers:[{id,source:origin+'/broom/cover.webp',sha256:hash(fixtureCover)}]});
function snapshot(){return {schemaVersion:1,generatedAt:Date.now(),discovery,coverIndex:coverIndex(),manifests:publicEntries(discovery,coverIndex(),origin).map(e=>e.id===id?{id,manifest:e.manifest,status:200,raw:config}:{id:e.id,manifest:e.manifest,status:404})}}
const server=createServer(async(req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname;network.push(p);
 if(disconnect){req.socket.destroy();return}
 const send=(kind,body,status=200)=>{if(!res.destroyed){res.writeHead(status,{'Content-Type':kind,'Cache-Control':'no-store'});res.end(body)}};
 try{
  if(p==='/switch/catalogue-snapshot.json')return send(type['.json'],JSON.stringify(snapshot()));
  if(p==='/switch/catalogue-index.json')return send(type['.json'],JSON.stringify(discovery));
  if(p==='/switch/cover-index.json')return send(type['.json'],JSON.stringify(coverIndex()));
  if(p==='/switch/previews/broom.webp')return send(type['.webp'],fixtureCover);
  if(p==='/broom/offline-manifest.json')return send(type['.json'],JSON.stringify(release.manifest));
  if(p==='/broom/offline-worker.js')return send(type['.js'],worker);
  if(p.startsWith('/broom/')){
   const name=p.slice(7)||'index.html';if(!Object.hasOwn(release.assets,name))throw Error('path');
   if(name==='game.js'&&delayFile){delayRequested=true;await gate}
   return send(type[extname(name)],name==='game.js'&&corrupt?Buffer.from('corrupt file'):release.assets[name]);
  }
  if(p.startsWith('/switch/')){
   const f=resolve(root,p.slice(8)||'index.html');if(!f.startsWith(root+'/'))throw Error('path');
   return send(type[extname(f)]||'application/octet-stream',await readFile(f));
  }
 }catch{}
 send('text/plain','Not found',404);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({...process.env.CHECK_BROWSER?{executablePath:process.env.CHECK_BROWSER}:{}});
const META='switch-hub-offline-meta-v1',prefix='switch-hub-offline-v1:broom:';
const entry=origin+'/switch/?view=library';
const title=(p,text)=>p.locator('#offline-title').filter({hasText:text}).waitFor();
const button=(p,label)=>p.getByRole('button',{name:label,exact:true});
const openCard=async p=>{await p.locator('#menu [data-game=broom]').waitFor({timeout:35000});await p.locator('#menu [data-game=broom]').click()};
const pointer=p=>p.evaluate(async ({origin,META})=>{const r=await caches.match(origin+'/broom/offline-installed.json',{cacheName:META});return r?await r.json():null},{origin,META});
const versions=p=>p.evaluate(prefix=>caches.keys().then(keys=>keys.filter(k=>k.startsWith(prefix))),prefix);
const setup=async (context,auto=false)=>{
 await context.addInitScript(auto=>{
  if(location.pathname.startsWith('/switch/')){
   localStorage.setItem('switch-hub-welcome-dismissed-v1','true');
   if(!localStorage.getItem('switch-hub-v1'))localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:auto,ttsEnabled:false,scanInterval:1000,waitForSpeech:true,parking:'off'}));
   window.__localSpeech=true;window.__utterances=[];
   const network={name:'Network voice',lang:'en-GB',localService:false},local={name:'Local voice',lang:'en-GB',localService:true};
   Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(text){this.text=text}},configurable:true});
   Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>window.__localSpeech?[network,local]:[network],cancel(){},speak(u){window.__utterances.push({text:u.text,voice:u.voice?.name});u.onstart?.();queueMicrotask(()=>u.onend?.())}},configurable:true});
  }
 },auto);
};
async function select(p,label,auto){
 const target=p.locator('button:visible').filter({has:p.locator('strong').filter({hasText:new RegExp('^'+label.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')+'$')})});await target.waitFor();
 const selected=()=>target.evaluate(b=>b.classList.contains('scanned'));
 if(auto)await p.waitForFunction(text=>document.querySelector('.scanned strong')?.textContent===text,label,{timeout:25000});
 else for(let n=0;n<30&&!await selected();n++){await p.keyboard.press('Space');await p.waitForTimeout(80)}
 assert.ok(await selected(),'Scan reached '+label);
 await p.keyboard.press('Enter');await p.waitForTimeout(120);console.log('Scanned and selected',label);
}
async function download(p,auto=false){
 await select(p,'Offline options',auto);await select(p,'Download for offline play',auto);
 await title(p,'Confirm offline download');
 assert.doesNotMatch(await p.locator('#offline-text').innerText(),/bytes/);
 assert.equal(await pointer(p),null);
 await select(p,'Confirm download',auto);await p.locator('#offline-text').filter({hasText:'Ready to play offline'}).waitFor();
 assert.equal((await pointer(p)).version,first.manifest.version);
}
async function checkGame(p,label='one'){
 const g=p.frameLocator('#game');await g.getByRole('heading',{name:'Release '+label}).waitFor({timeout:20000});
 const src=new URL(await p.locator('#game').getAttribute('src'));
 assert.equal(src.searchParams.get('hubOffline'),'1');assert.equal(src.searchParams.get('hubOfflineVersion'),label==='one'?first.manifest.version:second.manifest.version);assert.match(src.searchParams.get('hubProfile'),/^[a-f0-9]{32}$/);
 await p.locator('#status').filter({hasText:'Playing Broom fixture'}).waitFor();
 return {g,profile:src.searchParams.get('hubProfile')};
}
try{
 const context=await browser.newContext({viewport:{width:1366,height:768}});await setup(context,false);
 let p=await context.newPage();await p.goto(entry);await p.waitForFunction(()=>navigator.serviceWorker.controller!==null);await openCard(p);
 await p.waitForFunction(()=>document.querySelector('#info-image').naturalWidth>0);
 assert.match(await p.locator('#info-image').getAttribute('src'),/previews\/broom.webp\?asset=/);
 assert.ok(await p.evaluate(async()=> (await (await caches.open('switch-hub-media-v1')).keys()).some(r=>r.url.includes('/previews/broom.webp?asset='))));
 // Explicit consent and cancellation before any package files are installed.
 await select(p,'Offline options',false);await select(p,'Download for offline play',false);await title(p,'Confirm offline download');
 await select(p,'Cancel',false);assert.equal(await pointer(p),null);assert.deepEqual(await versions(p),[]);
 // Cancel a partially downloaded release. No pointer or leaked staged cache.
 await select(p,'Download for offline play',false);await title(p,'Confirm offline download');
 delayFile=true;delayRequested=false;gate=new Promise(r=>{releaseFile=r});await select(p,'Confirm download',false);
 for(let n=0;n<300&&!delayRequested;n++)await p.waitForTimeout(30);assert.ok(delayRequested,'Expected an in-progress game file request: '+await p.locator('#offline-text').innerText());
 await select(p,'Cancel download',false);await title(p,'Cancel this download?');assert.equal(await p.locator('#offline-controls .scanned').count(),0);await select(p,'Yes, cancel download',false);delayFile=false;releaseFile();
 await button(p,'Download for offline play').waitFor();assert.equal(await pointer(p),null);assert.deepEqual(await versions(p),[]);
 await select(p,'Download for offline play',false);await select(p,'Confirm download',false);
 await p.locator('#offline-text').filter({hasText:'Ready to play offline'}).waitFor();
 assert.equal((await pointer(p)).version,first.manifest.version);
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-recent-v1')||'[[],[],[],[]]')[0].length),0);
 // Close the Hub before ever playing. Reopen with an actual hard-disconnected
 // host and offline network state; no pre-existing game page or game worker client.
 await p.close();disconnect=true;await context.setOffline(true);p=await context.newPage();await p.goto(entry);
 await p.locator('#menu [data-game=broom]').waitFor({timeout:35000});await openCard(p);
 // Cold network cut: retained game metadata has no cover hint, but the verified
 // Hub preview was cached on the earlier online information screen.
 await p.waitForFunction(()=>document.querySelector('#info-image').naturalWidth>0);
 assert.match(await p.locator('#info-image').getAttribute('src'),/previews\/broom.webp$/);
 await select(p,'Play offline',false);
 let journey=await checkGame(p);const key='switch-hub-save-v1:'+journey.profile+':broom:offline-fixture';
 await journey.g.locator('#score').click();await journey.g.locator('#exit').click();
 await p.locator('#menu [data-game=broom].scanned').waitFor();assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),'1');
 // Recently played and Home Continue launch the same offline version.
 await select(p,'Recently played',false);await select(p,'Play again: Broom fixture',false);
 journey=await checkGame(p);assert.equal(journey.profile,key.split(':')[1]);await journey.g.locator('#exit').click();
 await p.locator('#menu [data-return-recent=true].scanned').waitFor();
 await select(p,'Home',false);await select(p,'Broom fixture',false);journey=await checkGame(p);await journey.g.locator('#exit').click();
 await p.locator('#home [data-focus-key=home-primary].scanned').waitFor();
 // Local offline voice fallback; then no-local case must not stall Wait for Speech.
 await p.evaluate(()=>{window.NarbeVoiceManager.updateSettings({ttsEnabled:true,voiceName:'Network voice'});window.NarbeScanManager.updateSettings({autoScan:true,scanSpeedIndex:0,waitForSpeech:true})});
 await p.waitForFunction(()=>window.__utterances.some(u=>u.voice==='Local voice'));
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-v1')).voiceName),'Network voice');
 await p.evaluate(()=>{window.__localSpeech=false;window.__utterances=[]});
 await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('Speech unavailable'));
 await p.waitForFunction(()=>document.querySelector('.scanned')!==null);
 assert.equal(await p.evaluate(()=>window.__utterances.length),0);
 // Reconnect and attempt an invalid update. Previous pointer and saves survive.
 disconnect=false;await context.setOffline(false);await p.evaluate(()=>{window.NarbeVoiceManager.updateSettings({ttsEnabled:false});window.NarbeScanManager.updateSettings({autoScan:false})});await p.goto(entry);
 await openCard(p);await select(p,'Offline options',false);release=second;
 delayFile=true;delayRequested=false;gate=new Promise(r=>{releaseFile=r});
 await select(p,'Check for update',false);await select(p,'Update download',false);
 for(let n=0;n<300&&!delayRequested;n++)await p.waitForTimeout(30);assert.ok(delayRequested,'Expected an in-progress update file request');
 await select(p,'Cancel download',false);await title(p,'Cancel this download?');assert.equal(await p.locator('#offline-controls .scanned').count(),0);await select(p,'Yes, cancel download',false);delayFile=false;releaseFile();
 await button(p,'Check for update').waitFor();assert.equal((await pointer(p)).version,first.manifest.version);assert.deepEqual(await versions(p),[prefix+first.manifest.version]);
 corrupt=true;await select(p,'Check for update',false);await select(p,'Update download',false);
 await p.locator('#offline-text').filter({hasText:/verification failed|larger than expected|could not be reached/}).waitFor();
 assert.equal((await pointer(p)).version,first.manifest.version);assert.deepEqual(await versions(p),[prefix+first.manifest.version]);
 corrupt=false;await select(p,'Check for update',false);await select(p,'Update download',false);
 await p.locator('#offline-text').filter({hasText:'Ready to play offline'}).waitFor();
 assert.equal((await pointer(p)).version,second.manifest.version);assert.deepEqual(await versions(p),[prefix+second.manifest.version]);
 await select(p,'Play offline',false);journey=await checkGame(p,'two');
 // Exclusive removal cannot run while another tab holds the shared play lock.
 const other=await context.newPage();await other.goto(entry);
 const denied=await other.evaluate(async()=>{const {createOfflineManager}=await import('/switch/offline-games.js');const m=createOfflineManager({origin:location.origin,storage:caches,serviceWorker:navigator.serviceWorker,locks:navigator.locks});try{await m.remove('broom');return false}catch{return true}});
 assert.equal(denied,true);assert.equal((await pointer(p)).version,second.manifest.version);
 await other.close();await journey.g.locator('#exit').click();
 await openCard(p);await select(p,'Offline options',false);
 // A bad pinned version is rejected instead of serving the current release.
 const wrong=await context.newPage();const response=await wrong.goto(origin+'/broom/index.html?hubOffline=1&hubOfflineVersion='+first.manifest.version);assert.equal(response.status(),503);await wrong.close();
 // Simulate eviction of a file. The manager must not offer an incomplete game.
 await p.evaluate(async ({name,origin})=>{await (await caches.open(name)).delete(origin+'/broom/game.js')},{name:prefix+second.manifest.version,origin});
 await select(p,'Back',false);await select(p,'Offline options',false);
 await p.locator('#offline-text').filter({hasText:'incomplete'}).waitFor();assert.equal(await button(p,'Play offline').count(),0);
 // Remove only offline content, not saved game data or unrelated databases.
 await p.evaluate(async()=>{await new Promise((ok,no)=>{const r=indexedDB.open('offline-fixture-save');r.onsuccess=()=>{r.result.close();ok()};r.onerror=no})});
 await select(p,'Remove download',false);await select(p,'Remove download',false);
 await p.locator('#offline-text').filter({hasText:'Download removed'}).waitFor();
 assert.equal(await pointer(p),null);assert.deepEqual(await versions(p),[]);assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),'1');assert.ok(await p.evaluate(async()=>(await indexedDB.databases()).some(d=>d.name==='offline-fixture-save')));
 await context.close();
 console.log('PASS verified download, consent/cancel, cold offline reopen, Library/Home/Recent, profile saves, local/no-local speech, cancelled/failed/successful update, cross-tab lock, version mismatch, eviction and removal');
 // Actual compact one-switch journey, including download confirmation and offline launch.
 release=first;const phone=await browser.newContext({viewport:{width:390,height:844}});await setup(phone,true);
 const mobile=await phone.newPage();await mobile.goto(entry);await mobile.waitForFunction(()=>navigator.serviceWorker.controller!==null);await openCard(mobile);delayFile=true;delayRequested=false;gate=new Promise(r=>{releaseFile=r});
 await select(mobile,'Offline options',true);await select(mobile,'Download for offline play',true);await title(mobile,'Confirm offline download');
 await select(mobile,'Confirm download',true);await select(mobile,'Cancel download',true);await title(mobile,'Cancel this download?');
 assert.equal(await pointer(mobile),null);assert.ok(delayRequested);
 await select(mobile,'Keep downloading',true);await title(mobile,'Downloading');
 delayFile=false;releaseFile();await mobile.locator('#offline-text').filter({hasText:'Ready to play offline'}).waitFor();
 assert.equal((await pointer(mobile)).version,first.manifest.version);
 disconnect=true;await phone.setOffline(true);await select(mobile,'Play offline',true);journey=await checkGame(mobile);
 await journey.g.locator('#exit').click();await mobile.locator('#menu [data-game=broom].scanned').waitFor();await phone.close();
 console.log('PASS compact one-switch download and offline launch/return');
}finally{releaseFile?.();await browser.close();server.closeAllConnections();server.close()}
