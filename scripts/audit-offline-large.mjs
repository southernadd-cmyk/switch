// Real versioned Hub + CacheStorage and Service Worker, exercising a
// deterministic 906-file package matching Far Lantern's measured size.
// The deterministic large workload is a Pipes fixture, not Far Lantern game data.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {publicEntries} from '../catalogue.js';
const root=resolve('site'),worker=await readFile(new URL('../tests/fixtures/offline-game-worker.js',import.meta.url));
const hash=b=>createHash('sha256').update(b).digest('hex'),type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp'};
const id='pipes',targetBytes=52424177,prefix='switch-hub-offline-v1:pipes:',META='switch-hub-offline-meta-v1';
const config=label=>({schemaVersion:1,id,title:'Pipes large fixture',description:'Large offline package fixture.',version:label,launchPath:'./',standalone:true,profileSaves:1,hubs:{switch:true,benny:false}});
function starter(label){
 return new Map([['index.html',Buffer.from('<!doctype html><html lang="en"><title>Pipes fixture</title><h1>Loading fixture</h1><button id="exit">Return to Hub</button><script src="assets/runtime.js"></script></html>')],['hub.config.json',Buffer.from(JSON.stringify(config(label)))],['assets/runtime.js',Buffer.from(`fetch("assets/blob-0000.bin").then(r=>{if(!r.ok)throw Error("asset");return r.arrayBuffer()}).then(()=>document.querySelector("h1").textContent="Large fixture ${label} ready");document.querySelector("#exit").onclick=()=>parent.postMessage({action:"focusBackButton"},location.origin);`)]]);
}
const blobs=new Map(),sizes=Array.from({length:903},(_,n)=>35000+(n%23)*2000),fixed=[...starter('one').values()].reduce((n,b)=>n+b.length,0);
sizes[sizes.length-1]+=targetBytes-fixed-sizes.reduce((n,b)=>n+b,0);
sizes.forEach((size,n)=>blobs.set('assets/blob-'+String(n).padStart(4,'0')+'.bin',Buffer.alloc(size,n%251)));
function packageFor(label){
 const assets=new Map([...starter(label),...blobs]),files=[...assets].map(([path,b])=>({path,bytes:b.length,sha256:hash(b)})).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0),totalBytes=files.reduce((n,f)=>n+f.bytes,0);
 assert.equal(files.length,906);assert.equal(totalBytes,targetBytes);
 return {assets,manifest:{schemaVersion:1,gameId:id,version:hash(JSON.stringify(files)),entry:'index.html',files,totalBytes}};
}
const first=packageFor('one'),second=packageFor('two');
let release=first,corrupt=false,delayed=false,delayRequested=false,releaseGate,gate,disconnect=false,activeFiles=0,maxFiles=0,origin;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const snapshot=()=>({schemaVersion:1,generatedAt:Date.now(),discovery:[],coverIndex:null,manifests:publicEntries([],null,origin).map(e=>e.id===id?{id,manifest:e.manifest,status:200,raw:config(release===first?'one':'two')}:{id:e.id,manifest:e.manifest,status:404})});
const server=createServer(async(req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname;if(disconnect){req.socket.destroy();return}
 const send=(kind,body,status=200)=>{if(!res.destroyed){res.writeHead(status,{'Content-Type':kind,'Cache-Control':'no-store'});res.end(body)}};
 try{
  if(p==='/switch/catalogue-snapshot.json')return send(type['.json'],JSON.stringify(snapshot()));
  if(p==='/switch/catalogue-index.json')return send(type['.json'],'[]');
  if(p==='/switch/cover-index.json')return send(type['.json'],'{"schemaVersion":1,"covers":[]}');
  if(p==='/pipes/offline-manifest.json')return send(type['.json'],JSON.stringify(release.manifest));
  if(p==='/pipes/offline-worker.js')return send(type['.js'],worker);
  if(p.startsWith('/pipes/')){
   const name=p.slice(7)||'index.html',b=release.assets.get(name);if(!b)throw Error('path');
   if(name.startsWith('assets/')){
    activeFiles++;maxFiles=Math.max(maxFiles,activeFiles);
    try{
     await sleep(40);
     if(delayed&&name==='assets/blob-0000.bin'){delayRequested=true;await gate}
     if(corrupt&&name==='assets/blob-0003.bin'){const bad=Buffer.from(b);bad[0]^=255;return send('application/octet-stream',bad)}
     return send(type[extname(name)]||'application/octet-stream',b);
    }finally{activeFiles--}
   }
   return send(type[extname(name)]||'application/octet-stream',b);
  }
  if(p.startsWith('/switch/')){
   const f=resolve(root,p.slice(8)||'index.html');if(!f.startsWith(root+'/'))throw Error('path');
   return send(type[extname(f)]||'application/octet-stream',await readFile(f));
  }
 }catch{}
 send('text/plain','Not found',404)
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch(process.env.CHECK_BROWSER?{executablePath:process.env.CHECK_BROWSER}:{});
const entry=origin+'/switch/?view=library';
const title=(p,text)=>p.locator('#offline-title').filter({hasText:text}).waitFor();
const button=(p,label)=>p.getByRole('button',{name:label,exact:true});
const pointer=p=>p.evaluate(async ({origin,META})=>{const r=await caches.match(origin+'/pipes/offline-installed.json',{cacheName:META});return r?await r.json():null},{origin,META});
const cacheVersions=p=>p.evaluate(prefix=>caches.keys().then(keys=>keys.filter(k=>k.startsWith(prefix))),prefix);
const openCard=async p=>{await p.locator('#menu [data-game=pipes]').waitFor({timeout:35000});await p.locator('#menu [data-game=pipes]').click()};
async function choose(p,label){
 const target=button(p,label);await target.waitFor();
 for(let n=0;n<30&&!await target.evaluate(b=>b.classList.contains('scanned'));n++){await p.keyboard.press('Space');await p.waitForTimeout(85)}
 assert.ok(await target.evaluate(b=>b.classList.contains('scanned')),label+' reached by switch scanning');
 await p.keyboard.press('Enter');await p.waitForTimeout(120);
}
try{
 const context=await browser.newContext({viewport:{width:1366,height:768}});
 await context.addInitScript(()=>{
  if(window!==top)return;
  if(!localStorage.getItem('switch-hub-v1'))localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:false,ttsEnabled:false,parking:'off'}));
  localStorage.setItem('switch-hub-welcome-dismissed-v1','true');
  window.__receivedUpdates=[];window.__progressAnnouncements=[];
  document.addEventListener('DOMContentLoaded',()=>{
   const node=document.querySelector('#offline-text');
   const announcer=document.querySelector('#download-announcement');
   if(announcer)new MutationObserver(()=>{if(announcer.textContent)window.__progressAnnouncements.push(announcer.textContent)}).observe(announcer,{childList:true,characterData:true,subtree:true});
   if(node)new MutationObserver(()=>{if(/^Received /.test(node.textContent))window.__receivedUpdates.push(node.textContent)}).observe(node,{childList:true,characterData:true,subtree:true});
  });
 });
 let page=await context.newPage();await page.goto(entry);await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);await openCard(page);
 await choose(page,'Offline options');await choose(page,'Download for offline play');await title(page,'Confirm offline download');
 assert.match(await page.locator('#offline-text').innerText(),/52.4 MB/);assert.doesNotMatch(await page.locator('#offline-text').innerText(),/bytes/);assert.equal(await pointer(page),null);
 const start=performance.now();await choose(page,'Confirm download');
 await page.locator('#offline-text').filter({hasText:'Ready to play offline'}).waitFor({timeout:90000});
 const elapsed=performance.now()-start,record=await pointer(page);
 assert.equal(record.version,first.manifest.version);assert.equal(record.totalBytes,targetBytes);assert.equal(record.files.length,906);
 assert.equal(await page.evaluate(async name=>(await (await caches.open(name)).keys()).length,record.cacheName),906);
 const reports=await page.evaluate(()=>window.__receivedUpdates);assert.ok(reports.length>0&&reports.length<=Math.min(205,Math.ceil(elapsed/100)+3),'Progress updates are bounded by percentages, not 906 individual files');
 assert.ok(reports.some(t=>/of 906 files verified/.test(t)));
 const live=page.locator('#download-announcement');assert.equal(await live.getAttribute('role'),'status');assert.equal(await live.getAttribute('aria-live'),'polite');
 const announcements=await page.evaluate(()=>window.__progressAnnouncements);
 assert.ok(announcements.some(s=>/Download \d+ percent received/.test(s)),'A slow transfer has intermediate live progress');
 assert.ok(announcements.includes('Download verified. Ready to play offline.'));
 assert.ok(announcements.length<=12,'Live progress is bounded');assert.ok(maxFiles>=2&&maxFiles<=4,'actual HTTP requests use bounded concurrency');
 console.log('PASS actual versioned Hub 906-file/52,424,177-byte package: '+Math.round(elapsed)+' ms localhost, '+reports.length+' visual progress updates, '+maxFiles+' simultaneous HTTP files');
 release=second;delayed=true;delayRequested=false;gate=new Promise(r=>{releaseGate=r});
 await choose(page,'Check for update');await choose(page,'Update download');
 for(let n=0;n<300&&!delayRequested;n++)await page.waitForTimeout(30);assert.ok(delayRequested);
 await choose(page,'Cancel download');await title(page,'Cancel this download?');await choose(page,'Keep downloading');await title(page,'Downloading');await choose(page,'Cancel download');await title(page,'Cancel this download?');await choose(page,'Yes, cancel download');delayed=false;releaseGate();await button(page,'Check for update').waitFor();
 assert.equal((await pointer(page)).version,first.manifest.version);assert.deepEqual(await cacheVersions(page),[prefix+first.manifest.version]);
 corrupt=true;await choose(page,'Check for update');await choose(page,'Update download');
 await page.locator('#offline-text').filter({hasText:/verification failed|larger than expected/}).waitFor();
 await page.waitForTimeout(250);assert.equal((await pointer(page)).version,first.manifest.version);assert.deepEqual(await cacheVersions(page),[prefix+first.manifest.version]);
 console.log('PASS cancelled and corrupt large-package update retains complete previous release, no staged cache');
 await page.close();disconnect=true;await context.setOffline(true);page=await context.newPage();await page.goto(entry);await openCard(page);
 await choose(page,'Play offline');
 await page.frameLocator('#game').getByRole('heading',{name:'Large fixture one ready'}).waitFor();
 const src=new URL(await page.locator('#game').getAttribute('src'));assert.equal(src.searchParams.get('hubOfflineVersion'),first.manifest.version);assert.match(src.searchParams.get('hubProfile'),/^[a-f0-9]{32}$/);
 await page.frameLocator('#game').locator('#exit').click();await page.locator('#menu [data-game=pipes].scanned').waitFor();
 console.log('PASS old large-package pinned release cold reopens offline and returns to exact Hub choice');
 await context.close();
}finally{releaseGate?.();await browser.close();server.closeAllConnections();server.close()}
