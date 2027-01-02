// Real CacheStorage, service workers, switch navigation and clipboard, using six
// small generated game releases. No game assets or network dependencies.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {publicEntries} from '../catalogue.js';
import {offlinePaths,offlineSize} from '../offline-games.js';
import {gameCatalogueSummary} from '../core.js';
const root=resolve('site');
const worker=await readFile(new URL('../tests/fixtures/offline-game-worker.js',import.meta.url));
const hash=b=>createHash('sha256').update(b).digest('hex');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp'};
const ids=['broom','headswap','pipes','scree','taxi','merlin'], releases=new Map();
const config=(id,title)=>({schemaVersion:1,id,title,description:'A deterministic game fixture for the Hub.',version:'1',launchPath:'./',standalone:true,profileSaves:1,hubs:{switch:true,benny:false}});
for(const [i,id] of ids.entries()){
 const raw=config(id,'Fixture '+String.fromCharCode(65+i));
 const assets={'index.html':Buffer.from('<!doctype html><html lang="en"><title>Game fixture</title><h1>Game fixture</h1><button id="return">Return to Hub</button><script src="extra.js"></script></html>'),'hub.config.json':Buffer.from(JSON.stringify(raw)),'extra.js':Buffer.from('/* '+id+' */ document.querySelector("#return").onclick=()=>parent.postMessage({action:"focusBackButton"},location.origin);')};
 const files=Object.keys(assets).sort().map(path=>({path,bytes:assets[path].length,sha256:hash(assets[path])}));
 releases.set(id,{raw,assets,manifest:{schemaVersion:1,gameId:id,version:hash(JSON.stringify(files)),entry:'index.html',files,totalBytes:files.reduce((n,f)=>n+f.bytes,0)}});
}
const discovery=ids.map(id=>({id,path:offlinePaths[id]}));
let origin,disconnect=false,liveBroomVersion='1';
const liveConfig=id=>({...releases.get(id).raw,...(id==='broom'?{version:liveBroomVersion}:{})});
const server=createServer(async(req,res)=>{
 if(disconnect){req.socket.destroy();return}
 const path=new URL(req.url,'http://localhost').pathname;
 const send=(type,body,status=200)=>{if(!res.destroyed){res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store'});res.end(body)}};
 try{
  if(path==='/switch/catalogue-index.json')return send(mime['.json'],JSON.stringify(discovery));
  if(path==='/switch/cover-index.json')return send(mime['.json'],'{"schemaVersion":1,"covers":[]}');
  if(path==='/switch/catalogue-snapshot.json')return send(mime['.json'],JSON.stringify({schemaVersion:1,generatedAt:Date.now(),discovery,coverIndex:null,manifests:publicEntries(discovery,null,origin).map(e=>releases.has(e.id)?{id:e.id,manifest:e.manifest,status:200,raw:liveConfig(e.id)}:{id:e.id,manifest:e.manifest,status:404})}));
  for(const [id,r] of releases){
   const prefix=offlinePaths[id];
   if(!path.startsWith(prefix))continue;
   const name=path.slice(prefix.length)||'index.html';
   if(name==='offline-worker.js')return send(mime['.js'],worker);
   if(name==='offline-manifest.json')return send(mime['.json'],JSON.stringify(r.manifest));
   if(name==='hub.config.json')return send(mime['.json'],JSON.stringify(liveConfig(id)));
   if(r.assets[name])return send(mime[extname(name)],r.assets[name]);
  }
  if(path.startsWith('/switch/')){
   const f=resolve(root,path.slice(8)||'index.html');
   if(!f.startsWith(root+'/'))throw Error('path');
   return send(mime[extname(f)]||'application/octet-stream',await readFile(f));
  }
 }catch{}
 send('text/plain','Not found',404);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
origin='http://127.0.0.1:'+server.address().port;
const entry=origin+'/switch/',browser=await chromium.launch();
const click=(p,label)=>p.getByRole('button',{name:label,exact:true}).click();
const settings=async p=>{await click(p,'Accessibility settings');await click(p,'Manage downloads')};
const idsOnPage=p=>p.locator('#menu .comic-game').evaluateAll(cards=>cards.map(b=>b.dataset.game));
async function selectTarget(p,target,auto=false){
 await target.waitFor();
 const highlighted=()=>target.evaluate(e=>e.classList.contains('scanned'));
 if(auto)await p.waitForFunction(el=>el.classList.contains('scanned'),await target.elementHandle(),{timeout:24000});
 else for(let n=0;n<35&&!await highlighted();n++){await p.keyboard.press('Space');await p.waitForTimeout(90)}
 assert.ok(await highlighted(),'Reached '+await target.innerText());
 await p.keyboard.press('Enter');await p.waitForTimeout(120);
}
const select=(p,label,auto=false)=>selectTarget(p,p.getByRole('button',{name:label,exact:true}),auto);
const report=p=>p.getByRole('link',{name:/Report a problem/});
async function checkReport(p,mode,{auto=false,keyboard=false,offline=false,version='1'}={}){
 const target=report(p);
 const u=new URL(await target.getAttribute('href'));
 assert.equal(u.protocol,'mailto:');assert.equal(u.pathname,'southernadd@googlemail.com');
 assert.equal(u.searchParams.get('subject'),'Switch Game Hub feedback: Fixture A');
 assert.equal(u.searchParams.get('body'),['Game: Fixture A','Version: '+version,'Control mode: '+mode,'Release: '+(offline?'Downloaded copy':'Online listing'),'','What happened?','','What did you expect to happen?','','Please do not include personal information.'].join('\r\n'));
 // Intercept at the browser document so no real mail client opens or email is sent.
 await p.evaluate(()=>{window.reportClicks=0;if(window.reportHandler)document.removeEventListener('click',window.reportHandler,true);window.reportHandler=e=>{if(e.target.closest('a[href^="mailto:"]')){e.preventDefault();window.reportClicks++}};document.addEventListener('click',window.reportHandler,true)});
 if(keyboard){
  for(let n=0;n<10&&!await target.evaluate(e=>e===document.activeElement);n++)await p.keyboard.press('Tab');
  assert.ok(await target.evaluate(e=>e===document.activeElement),'Report link is keyboard focusable');
  await p.keyboard.press('Space');
  await p.keyboard.press('Enter');
  assert.equal(await p.evaluate(()=>window.reportClicks),2);
 }else{
  await selectTarget(p,target,auto);
  assert.equal(await p.evaluate(()=>window.reportClicks),1);
 }
}
async function checkDownloadedCard(p,id){
 const card=p.locator('#menu [data-game='+id+']');
 assert.equal(await card.locator('.offline-badge').innerText(),'Offline');
 assert.equal(await card.locator('.game-blurb').textContent(),gameCatalogueSummary(releases.get(id).raw));
 assert.match(await card.getAttribute('data-speech'),/Downloaded for offline play$/);
 assert.equal(await card.locator('button,a').count(),0,'Badge adds no nested switch stop');
}
async function checkContinue(p,id,{auto=false}={}){
 const card=p.locator('#home [data-focus-key="home-primary"]');
 await card.locator('strong').filter({hasText:releases.get(id).raw.title}).waitFor();
 assert.match(await card.innerText(),/Continue playing/i);
 assert.match(await card.innerText(),/Downloaded for offline play/);
 await selectTarget(p,card,auto);
 await p.locator('#status').filter({hasText:'Playing '+releases.get(id).raw.title}).waitFor();
 const url=new URL(await p.locator('#game').getAttribute('src'));
 assert.equal(url.pathname,offlinePaths[id]+'index.html');
 assert.equal(url.searchParams.get('hubOffline'),'1');
 assert.equal(url.searchParams.get('hubOfflineVersion'),releases.get(id).manifest.version);
}
const start=async(context,auto=false)=>{
 await context.addInitScript(auto=>{
  if(!location.pathname.startsWith('/switch/'))return;
  if(!localStorage.getItem('switch-hub-v1'))localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:auto,ttsEnabled:false,scanInterval:1000,parking:'off'}));
 },auto);
 await context.grantPermissions(['clipboard-read','clipboard-write']);
 const p=await context.newPage();await p.goto(entry+'?view=library');await p.waitForFunction(()=>navigator.serviceWorker.controller!==null);
 return p;
};
try{
 const ctx=await browser.newContext({viewport:{width:1366,height:768}});
 let p=await start(ctx);
 // Install all six real manifest-backed packages, then make one incomplete.
 await p.evaluate(async ids=>{
  const {createOfflineManager}=await import('/switch/offline-games.js');
  const m=createOfflineManager({origin:location.origin,storage:caches,serviceWorker:navigator.serviceWorker,locks:navigator.locks});
  for(const id of ids){const {manifest}=await m.inspect(id);await m.install(id,manifest.version)}
  // Simulate a killed download page: staged data with no committed pointer.
  // A different tab/operation holding the same lock must never be swept.
  const prefix='switch-hub-offline-v1:',orphan=prefix+'broom:'+'a'.repeat(64),idle=prefix+'civ2:'+'b'.repeat(64),busy=prefix+'scree:'+'c'.repeat(64),foreign='other-app-cache';
  for(const name of [orphan,idle,busy,foreign])await caches.open(name);
  await navigator.locks.request(prefix+'scree',{mode:'exclusive'},async()=>{
   await m.list();
   if(await caches.has(orphan)||await caches.has(idle)||!await caches.has(busy)||!await caches.has(foreign))throw Error('Unsafe orphan recovery');
  });
  await m.list();
  if(await caches.has(busy)||!(await m.state('scree')).ready||!(await m.state('broom')).ready)throw Error('Orphan cleanup lost verified data');
  const r=await m.state('headswap');await (await caches.open(r.cacheName)).delete(location.origin+'/headswap/extra.js');
  localStorage.setItem('switch-hub-recent-v1',JSON.stringify([['headswap','broom','pipes'],['taxi'],[],[]]));
  localStorage.setItem('switch-hub-welcome-dismissed-v1','true');
 },ids);
 // The live listing is now newer than the installed release.
 liveBroomVersion='2';
 await p.close();p=await ctx.newPage();await p.goto(entry+'?game=broom');
 await p.locator('#game-info').waitFor();assert.equal(await p.locator('#info-title').innerText(),'Fixture A');
 assert.equal(await p.locator('#player').isVisible(),false);
 const prefs=await p.evaluate(()=>localStorage.getItem('switch-hub-v1'));
 await select(p,'Share / feedback');await select(p,'Copy game link');
 await p.locator('#status').filter({hasText:'Game link copied'}).waitFor();
 assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),entry+'?game=broom');
 assert.equal(await p.evaluate(()=>localStorage.getItem('switch-hub-v1')),prefs);
 await checkReport(p,'Two switches (manual scanning)',{version:'2'});
 await select(p,'Back to game information');assert.equal(await p.locator('#info-controls .scanned').getAttribute('data-focus-key'),'info-share');
 await select(p,'Back to games');
 // Online Continue still shows the latest game even if its download is incomplete.
 await select(p,'Home');
 await p.locator('#home [data-focus-key=home-primary] strong').filter({hasText:'Fixture B'}).waitFor();
 await selectTarget(p,p.locator('#home [data-focus-key=home-library]'));
 // Manager 4 per page, verified and incomplete count, size, Back first.
 await settings(p);const sum=[...releases.values()].reduce((n,r)=>n+r.manifest.totalBytes,0);
 assert.match(await p.locator('#offline-text').innerText(),new RegExp('5 of 6 downloads ready.*'+offlineSize(sum).replace('.','\\.')+'.*Page 1 of 2'));
 assert.deepEqual(await p.locator('#offline-controls strong').allTextContents(),['Back to settings','Fixture A','Fixture B','Fixture C','Fixture D','More downloads']);
 await p.setViewportSize({width:390,height:844});
 assert.ok(await p.locator('#offline-controls button').evaluateAll(bs=>bs.every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})), 'Compact download page fits');
 await p.setViewportSize({width:1366,height:768});
 await select(p,'More downloads');
 assert.deepEqual(await p.locator('#offline-controls strong').allTextContents(),['Back to settings','Fixture E','Fixture F','Previous downloads']);
 await select(p,'Fixture F');await select(p,'Back');
 assert.equal(await p.locator('#offline-controls .scanned strong').innerText(),'Fixture F');
 await select(p,'Previous downloads');await select(p,'Back to settings');await select(p,'Back to games');
 // Online filter only offers the five verified downloads and can launch offline.
 await select(p,'Browse by genre');await select(p,'Downloaded games');
 assert.deepEqual(new Set(await idsOnPage(p)),new Set(ids.filter(id=>id!=='headswap')));
 await checkDownloadedCard(p,'broom');
 await p.locator('#menu [data-game=broom]').click();await p.getByRole('button',{name:'Play offline',exact:true}).waitFor();
 await select(p,'Share / feedback');await checkReport(p,'Two switches (manual scanning)',{offline:true});await select(p,'Back to game information');
 await select(p,'Back to games');
 await p.close();disconnect=true;await ctx.setOffline(true);
 p=await ctx.newPage();await p.goto(entry+'?view=library');
 try{await p.locator('#menu [data-game=broom]').waitFor()}catch(e){console.error('Cold offline state',await p.evaluate(()=>({online:navigator.onLine,menu:document.querySelector('#menu').hidden,home:document.querySelector('#home').hidden,title:document.title,body:document.body.innerText.slice(0,1000),controller:!!navigator.serviceWorker.controller})));throw e}
 assert.equal(await p.locator('.comic-heading:visible').innerText(),'Downloaded games');
 assert.deepEqual(new Set(await idsOnPage(p)),new Set(ids.filter(id=>id!=='headswap')));
 await checkDownloadedCard(p,'broom');
 await p.setViewportSize({width:390,height:844});
 await p.locator('#menu [data-game=broom] .game-blurb').waitFor();
 const badge=p.locator('#menu [data-game=broom] .offline-badge');
 assert.ok(await badge.isVisible());
 await p.setViewportSize({width:1366,height:768});
 // Disconnected home selects the newest ready game in P1's history, not
 // incomplete Headswap or P2's more recent separate record. Verify actual launch.
 await select(p,'Home');await checkContinue(p,'broom');
 assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-recent-v1'))[1]),['taxi']);
 await p.locator('#back').click();
 await p.locator('#home').waitFor();
 await selectTarget(p,p.locator('#home [data-focus-key="home-library"]'));
 await settings(p);assert.match(await p.locator('#offline-text').innerText(),/5 of 6 downloads ready/);
 await select(p,'Fixture B');assert.match(await p.locator('#offline-text').innerText(),/incomplete/);
 assert.equal(await p.getByRole('button',{name:'Play offline',exact:true}).count(),0);
 await select(p,'Back');await select(p,'More downloads');
 // Play from the second page of Manage downloads. The actual game Exit
 // returns to the same manager page and title, rather than the catalogue.
 await select(p,'Fixture F');await select(p,'Play offline');
 await p.locator('#status').filter({hasText:'Playing Fixture F'}).waitFor();
 await p.frameLocator('#game').getByRole('button',{name:'Return to Hub'}).click();
 await p.locator('#offline-controls .scanned strong').filter({hasText:'Fixture F'}).waitFor();
 assert.match(await p.locator('#offline-text').innerText(),/Page 2 of 2/);
 assert.equal(await p.locator('#menu').isVisible(),false);
 await select(p,'Back to settings');await select(p,'Back to games');
 // Cold direct offline link works and not-downloaded link returns safely.
 await p.close();p=await ctx.newPage();await p.goto(entry+'?game=broom');
 await p.locator('#info-title').filter({hasText:'Fixture A'}).waitFor();assert.equal(await p.locator('#player').isVisible(),false);
 await select(p,'Share / feedback');await checkReport(p,'Two switches (manual scanning)',{offline:true});await select(p,'Back to game information');
 await p.close();p=await ctx.newPage();await p.goto(entry+'?game=headswap');
 await p.locator('#status').filter({hasText:'This shared game is unavailable'}).waitFor();assert.equal(await p.locator('#game-info').isVisible(),false);
 // Removing a game releases only its exact Hub-owned worker registration.
 await p.evaluate(async()=>{
  const {createOfflineManager}=await import('/switch/offline-games.js');
  const m=createOfflineManager({origin:location.origin,storage:caches,serviceWorker:navigator.serviceWorker,locks:navigator.locks});
  const before=(await navigator.serviceWorker.getRegistrations()).map(r=>r.scope);
  const scope=location.origin+'/merlin/';
  if(!before.includes(scope))throw Error('Missing prior game worker');
  await m.remove('merlin');
  const after=(await navigator.serviceWorker.getRegistrations()).map(r=>r.scope);
  if(after.includes(scope)||before.filter(s=>s!==scope).some(s=>!after.includes(s))||await m.state('merlin'))throw Error('Removal worker cleanup was not isolated');
 });
 await ctx.close();disconnect=false;liveBroomVersion='1';
 // Compact one-switch user can open a direct link and share/return via scan.
 const phone=await browser.newContext({viewport:{width:390,height:844}});
 let mobile=await start(phone,true);await mobile.close();mobile=await phone.newPage();await mobile.goto(entry+'?game=broom');
 await mobile.locator('#game-info').waitFor();
 await select(mobile,'Share / feedback',true);await select(mobile,'Copy game link',true);
 await mobile.locator('#status').filter({hasText:'Game link copied'}).waitFor();
 await checkReport(mobile,'One switch (automatic scanning)',{auto:true});
 await select(mobile,'Back to game information',true);
 assert.equal(await mobile.locator('#info-title').innerText(),'Fixture A');
 assert.equal(await mobile.locator('#player').isVisible(),false);
 // Keyboard mode is deliberate and session-only. Traverse to the real mailto
 // link with Tab and exercise both activation keys (intercepted).
 await click(mobile,'Accessibility settings');await click(mobile,'Keyboard navigation: Off');
 await click(mobile,'Back to game information');
 await mobile.locator('#info-controls [data-focus-key=info-share]').focus();
 await mobile.keyboard.press('Enter');
 await checkReport(mobile,'Keyboard navigation',{keyboard:true});
 await click(mobile,'Back to game information');
 // Download only Broom, keep an uninstalled game ahead of it in the recent list,
 // and another player's history separate. Cold one-switch home works offline.
 await mobile.evaluate(async()=>{
  const {createOfflineManager}=await import('/switch/offline-games.js');
  const m=createOfflineManager({origin:location.origin,storage:caches,serviceWorker:navigator.serviceWorker,locks:navigator.locks});
  const {manifest}=await m.inspect('broom');await m.install('broom',manifest.version);
  localStorage.setItem('switch-hub-recent-v1',JSON.stringify([['headswap','broom'],['broom'],[],[]]));
  localStorage.setItem('switch-hub-welcome-dismissed-v1','true');
 });
 await mobile.close();disconnect=true;await phone.setOffline(true);
 mobile=await phone.newPage();await mobile.goto(entry);await checkContinue(mobile,'broom',{auto:true});
 await mobile.locator('#back').click();await mobile.locator('#home').waitFor();
 // Repeat via the compact one-switch interface and real iframe exit.
 await select(mobile,'Accessibility settings',true);await select(mobile,'Manage downloads',true);
 await select(mobile,'Fixture A',true);await select(mobile,'Play offline',true);
 await mobile.locator('#status').filter({hasText:'Playing Fixture A'}).waitFor();
 await mobile.frameLocator('#game').getByRole('button',{name:'Return to Hub'}).click();
 await mobile.locator('#offline-controls .scanned strong').filter({hasText:'Fixture A'}).waitFor();
 assert.equal(await mobile.locator('#home').isVisible(),false);
 assert.match(await mobile.locator('#offline-text').innerText(),/Page 1 of 1/);
 // A different active player has no available recents; do not borrow P1's
 // history even though downloads are shared. Offer clear discovery guidance.
 await mobile.evaluate(()=>{localStorage.setItem('switch-hub-recent-v1',JSON.stringify([['broom'],['headswap'],[],[]]));const prefs=JSON.parse(localStorage.getItem('switch-hub-v1'));localStorage.setItem('switch-hub-profiles-v1',JSON.stringify({selected:1,slots:[prefs,prefs,null,null]}));});
 await mobile.reload();
 await mobile.locator('#home [data-focus-key=home-primary]').filter({hasText:'Choose a game'}).waitFor();
 assert.match(await mobile.locator('#home [data-focus-key=home-primary]').innerText(),/No recently played downloads are ready/);
 await phone.close();
 console.log('PASS six-package manager, descriptions and badges, current-profile offline Continue, cold links and one-/two-switch and keyboard feedback drafts');
}finally{await browser.close();server.closeAllConnections();server.close()}
