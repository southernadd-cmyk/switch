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
const root=resolve('site');
const worker=await readFile(new URL('../tests/fixtures/offline-game-worker.js',import.meta.url));
const hash=b=>createHash('sha256').update(b).digest('hex');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp'};
const ids=['broom','headswap','pipes','scree','taxi','merlin'], releases=new Map();
const config=(id,title)=>({schemaVersion:1,id,title,description:'A deterministic game fixture for the Hub.',version:'1',launchPath:'./',standalone:true,profileSaves:1,hubs:{switch:true,benny:false}});
for(const [i,id] of ids.entries()){
 const raw=config(id,'Fixture '+String.fromCharCode(65+i));
 const assets={'index.html':Buffer.from('<!doctype html><html lang="en"><title>Game fixture</title><h1>Game fixture</h1><button>Return to Hub</button></html>'),'hub.config.json':Buffer.from(JSON.stringify(raw)),'extra.js':Buffer.from('/* '+id+' */')};
 const files=Object.keys(assets).sort().map(path=>({path,bytes:assets[path].length,sha256:hash(assets[path])}));
 releases.set(id,{raw,assets,manifest:{schemaVersion:1,gameId:id,version:hash(JSON.stringify(files)),entry:'index.html',files,totalBytes:files.reduce((n,f)=>n+f.bytes,0)}});
}
const discovery=ids.map(id=>({id,path:offlinePaths[id]}));
let origin,disconnect=false;
const server=createServer(async(req,res)=>{
 if(disconnect){req.socket.destroy();return}
 const path=new URL(req.url,'http://localhost').pathname;
 const send=(type,body,status=200)=>{if(!res.destroyed){res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store'});res.end(body)}};
 try{
  if(path==='/switch/catalogue-index.json')return send(mime['.json'],JSON.stringify(discovery));
  if(path==='/switch/cover-index.json')return send(mime['.json'],'{"schemaVersion":1,"covers":[]}');
  if(path==='/switch/catalogue-snapshot.json')return send(mime['.json'],JSON.stringify({schemaVersion:1,generatedAt:Date.now(),discovery,coverIndex:null,manifests:publicEntries(discovery,null,origin).map(e=>releases.has(e.id)?{id:e.id,manifest:e.manifest,status:200,raw:releases.get(e.id).raw}:{id:e.id,manifest:e.manifest,status:404})}));
  for(const [id,r] of releases){
   const prefix=offlinePaths[id];
   if(!path.startsWith(prefix))continue;
   const name=path.slice(prefix.length)||'index.html';
   if(name==='offline-worker.js')return send(mime['.js'],worker);
   if(name==='offline-manifest.json')return send(mime['.json'],JSON.stringify(r.manifest));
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
async function select(p,label,auto=false){
 const target=p.getByRole('button',{name:label,exact:true});await target.waitFor();
 const highlighted=()=>target.evaluate(e=>e.classList.contains('scanned'));
 if(auto)await p.waitForFunction(t=>document.querySelector('.scanned strong')?.textContent===t,label,{timeout:24000});
 else for(let n=0;n<35&&!await highlighted();n++){await p.keyboard.press('Space');await p.waitForTimeout(90)}
 assert.ok(await highlighted(),'Reached '+label);
 await p.keyboard.press('Enter');await p.waitForTimeout(120);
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
  const r=await m.state('headswap');await (await caches.open(r.cacheName)).delete(location.origin+'/headswap/extra.js');
 },ids);
 await p.close();p=await ctx.newPage();await p.goto(entry+'?game=broom');
 await p.locator('#game-info').waitFor();assert.equal(await p.locator('#info-title').innerText(),'Fixture A');
 assert.equal(await p.locator('#player').isVisible(),false);
 const prefs=await p.evaluate(()=>localStorage.getItem('switch-hub-v1'));
 await select(p,'Share game');await select(p,'Copy game link');
 await p.locator('#status').filter({hasText:'Game link copied'}).waitFor();
 assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),entry+'?game=broom');
 assert.equal(await p.evaluate(()=>localStorage.getItem('switch-hub-v1')),prefs);
 await select(p,'Back to game information');assert.equal(await p.locator('#info-controls .scanned').getAttribute('data-focus-key'),'info-share');
 await select(p,'Back to games');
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
 await p.locator('#menu [data-game=broom]').click();await p.getByRole('button',{name:'Play offline',exact:true}).waitFor();
 await select(p,'Back to games');
 await p.close();disconnect=true;await ctx.setOffline(true);
 p=await ctx.newPage();await p.goto(entry+'?view=library');
 await p.locator('#menu [data-game=broom]').waitFor();
 assert.equal(await p.locator('.comic-heading:visible').innerText(),'Downloaded games');
 assert.deepEqual(new Set(await idsOnPage(p)),new Set(ids.filter(id=>id!=='headswap')));
 await settings(p);assert.match(await p.locator('#offline-text').innerText(),/5 of 6 downloads ready/);
 await select(p,'Fixture B');assert.match(await p.locator('#offline-text').innerText(),/incomplete/);
 assert.equal(await p.getByRole('button',{name:'Play offline',exact:true}).count(),0);
 await select(p,'Back');await select(p,'Back to settings');await select(p,'Back to games');
 // Cold direct offline link works and not-downloaded link returns safely.
 await p.close();p=await ctx.newPage();await p.goto(entry+'?game=broom');
 await p.locator('#info-title').filter({hasText:'Fixture A'}).waitFor();assert.equal(await p.locator('#player').isVisible(),false);
 await p.close();p=await ctx.newPage();await p.goto(entry+'?game=headswap');
 await p.locator('#status').filter({hasText:'This shared game is unavailable'}).waitFor();assert.equal(await p.locator('#game-info').isVisible(),false);
 await ctx.close();disconnect=false;
 // Compact one-switch user can open a direct link and share/return via scan.
 const phone=await browser.newContext({viewport:{width:390,height:844}});
 let mobile=await start(phone,true);await mobile.close();mobile=await phone.newPage();await mobile.goto(entry+'?game=broom');
 await mobile.locator('#game-info').waitFor();
 await select(mobile,'Share game',true);await select(mobile,'Copy game link',true);
 await mobile.locator('#status').filter({hasText:'Game link copied'}).waitFor();
 await select(mobile,'Back to game information',true);
 assert.equal(await mobile.locator('#info-title').innerText(),'Fixture A');
 assert.equal(await mobile.locator('#player').isVisible(),false);
 await phone.close();
 console.log('PASS six-package manager, repair visibility, online/offline filters, cold links and real one-/two-switch sharing and focus');
}finally{await browser.close();server.closeAllConnections();server.close()}
