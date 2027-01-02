import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {extname} from 'node:path';
import {chromium} from 'playwright';
import {publicEntries,snapshotCatalogue} from '../catalogue.js';
const type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp'};
const paths=['index.html','style.css','app.js','core.js','carers.js','catalogue.js','protocol.js','offline-games.js','offline-worker.js','favicon.svg','fonts/Lexend.woff2','previews/taxi.webp','previews/office.webp'];
let assets=Object.fromEntries(await Promise.all(paths.map(async f=>[f,await readFile('site/'+f)])));
const id=assets['offline-worker.js'].toString().match(/VERSIONED\+'([a-f0-9]{16})'/)[1],next=id==='aaaaaaaaaaaaaaaa'?'bbbbbbbbbbbbbbbb':'aaaaaaaaaaaaaaaa';
const sha=b=>createHash('sha256').update(b).digest('hex');
const originalCover=assets['previews/taxi.webp'];let cover=originalCover,revision=id,optedIn=true,manifestDelay=0,requests=[],origin;
const discovery=[{id:'broom',path:'/broom/'}],manifest=(id,listed=true)=>({schemaVersion:1,id,title:id==='broom'?'Broom, Stop!':id,description:'A switch accessible game',version:'1',launchPath:'./',standalone:true,profileSaves:1,image:'cover.webp',hubs:{switch:listed,benny:true}});
const covers=()=>({schemaVersion:1,covers:[{id:'broom',source:origin+'/broom/cover.webp',sha256:sha(cover)}]});
const snapshot=()=>({schemaVersion:1,generatedAt:Date.now(),discovery,coverIndex:covers(),manifests:publicEntries(discovery,covers(),origin).map(e=>e.id==='broom'?{id:e.id,manifest:e.manifest,status:200,raw:manifest('broom')}:{id:e.id,manifest:e.manifest,status:404})});
const server=createServer(async(req,res)=>{
 const u=new URL(req.url,'http://localhost'),p=u.pathname;requests.push(u.pathname+u.search);
 const send=(kind,body)=>{res.writeHead(200,{'Content-Type':kind,'Cache-Control':'no-store'});res.end(body)};
 if(p==='/switch/catalogue-snapshot.json')return send(type['.json'],JSON.stringify(snapshot()));
 if(p==='/switch/catalogue-index.json')return send(type['.json'],JSON.stringify(discovery));
 if(p==='/switch/cover-index.json')return send(type['.json'],JSON.stringify(covers()));
 if(p==='/switch/previews/broom.webp')return send(type['.webp'],cover);
 if(p==='/broom/cover.webp')return send(type['.webp'],cover);
 if(p==='/broom/hub.config.json'){if(manifestDelay)await new Promise(r=>setTimeout(r,manifestDelay));return send(type['.json'],JSON.stringify(manifest('broom',optedIn)))}
 if(p==='/broom/')return send(type['.html'],'<!doctype html><title>Broom fixture</title><h1>Game loaded</h1>');
 if(p.startsWith('/switch/')){
  const name=p.slice(8)||'index.html';
  if(Object.hasOwn(assets,name)){const data=/\.(?:html|css|js)$/.test(name)?assets[name].toString().replaceAll(id,revision):assets[name];return send(type[extname(name)],data)}
 }
 res.writeHead(404);res.end();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
assert.ok(snapshotCatalogue(snapshot(),origin).find(g=>g.id==='broom'));
const browser=await chromium.launch();
try{
 const context=await browser.newContext({viewport:{width:1366,height:768}});
 await context.addInitScript(()=>{if(window===top){localStorage.setItem('switch-hub-welcome-dismissed-v1','true');if(!localStorage.getItem('switch-hub-v1'))localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:false,ttsEnabled:false}))}});
 const page=await context.newPage();page.on('pageerror',e=>console.error(e));
 const url=origin+'/switch/?view=library',broom=page.locator('#menu [data-game=broom]');
 const settle=key=>page.waitForFunction(async k=>!!navigator.serviceWorker.controller&&await caches.has('switch-hub-shell-v3-'+k),key);
 manifestDelay=1600;
 await page.goto(url);await broom.waitFor();
 assert.ok(!requests.some(r=>r.endsWith('/hub.config.json')),'Catalogue is ready before any remote game manifests');
 assert.ok(!requests.some(r=>r.includes('Mooli-Regular')),'Unused font not fetched');
 await settle(id);
 await broom.click();await page.waitForFunction(()=>document.querySelector('#info-image')?.naturalWidth>0);
 // A snapshot listing may have been withdrawn after the build. A launch must
 // validate it live, not open its stale launch URL or record a game.
 optedIn=false;
 await page.getByRole('button',{name:'Play Broom, Stop!'}).click();
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('could not be verified'));
 assert.equal(await page.locator('#player').isVisible(),false);
 assert.ok(!requests.some(r=>r.startsWith('/broom/?')),'Withdrawn game never launched');
 console.log('PASS instant catalogue, unused font removed, opt-out enforced before launch');
 optedIn=true;manifestDelay=0;
 await page.reload();await broom.waitFor();await broom.click();
 await page.waitForFunction(()=>document.querySelector('#info-image')?.naturalWidth>0);
 // Ensure this asset request was made under the worker, even if the first
 // visit loaded the preview before the controller was installed.
 const key=origin+'/switch/previews/broom.webp?asset='+sha(cover);
 await page.evaluate(async key=>{const r=await fetch(key);if(!r.ok)throw Error('Cover fetch failed')},key);
 assert.ok(await page.evaluate(async key=>!!await (await caches.open('switch-hub-media-v1')).match(key),key));
 await page.getByRole('button',{name:'Play Broom, Stop!'}).click();
 await page.frameLocator('#game').getByRole('heading',{name:'Game loaded'}).waitFor();
 console.log('PASS fresh validated launch reaches game; hashed cover stored');
 const returning=await context.newPage();await returning.goto(url);await returning.waitForFunction(()=>!!navigator.serviceWorker.controller);
 const before=requests.filter(r=>r.includes('Lexend.woff2')).length,coverBefore=requests.filter(r=>r.includes('/switch/previews/broom.webp?asset=')).length;
 revision=next;
 // The shell's cache is created at the start of installation, not when the
 // replacement controls the page. Compare media only after actual activation;
 // otherwise the rapid reloads can race the worker's controller change.
 await returning.evaluate(async()=>{
  window.__auditPreviousWorker=navigator.serviceWorker.controller;
  const r=await navigator.serviceWorker.getRegistration();await r.update();
 });
 await returning.waitForFunction(async k=>{
  const controller=navigator.serviceWorker.controller;
  const registration=await navigator.serviceWorker.getRegistration();
  return !!controller&&controller!==window.__auditPreviousWorker&&controller.state==='activated'&&registration?.active===controller&&await caches.has('switch-hub-shell-v3-'+k);
 },next);
 // Finish the normal background listing validation for this visit before
 // changing the fixture's artwork for the next visit.
 const liveListing=returning.waitForResponse(r=>r.url()===origin+'/broom/hub.config.json'&&r.ok());
 await returning.reload();
 await liveListing;
 await returning.locator('#menu [data-game=broom]').click();
 await returning.waitForFunction(()=>document.querySelector('#info-image')?.naturalWidth>0);
 assert.equal(requests.filter(r=>r.includes('Lexend.woff2')).length,before,'Unchanged font downloaded again');
 assert.equal(requests.filter(r=>r.includes('/switch/previews/broom.webp?asset=')).length,coverBefore,'Unchanged cover downloaded again');
 assert.equal(await page.frameLocator('#game').getByRole('heading',{name:'Game loaded'}).count(),1,'Open game survives update');
 cover=assets['previews/office.webp'];assert.notEqual(sha(cover),sha(originalCover));
 // The earlier reload already verifies upgraded-shell navigation with a
 // running game. Exercise changed media separately via the real catalogue
 // refresh handler: redundant immediate navigations can stall in Chromium
 // before a request reaches the fixture. Keep the same worker/media cache.
 await returning.getByRole('button',{name:'Back to games',exact:true}).click();
 const newKey=origin+'/switch/previews/broom.webp?asset='+sha(cover);
 const refresh=returning.waitForResponse(r=>r.url()===origin+'/broom/hub.config.json'&&r.ok());
 await returning.evaluate(()=>window.dispatchEvent(new Event('online')));
 await refresh;
 // Verify both the live library preview and the information page use the
 // newly indexed content hash, not the previously cached cover.
 await returning.waitForFunction(key=>{
  const image=document.querySelector('#menu img.console-art');
  return image?.currentSrc===key&&image.complete&&image.naturalWidth>0;
 },newKey);
 await returning.locator('#menu [data-game=broom]').click();
 assert.ok(await returning.evaluate(()=>!!navigator.serviceWorker.controller));
 await returning.waitForFunction(key=>{
  const image=document.querySelector('#info-image');
  return image?.currentSrc===key&&image.complete&&image.naturalWidth>0;
 },newKey);
 assert.ok(await returning.evaluate(async key=>!!await (await caches.open('switch-hub-media-v1')).match(key),newKey));
 assert.ok(await returning.evaluate(async key=>!!await (await caches.open('switch-hub-media-v1')).match(key),key),'Prior content-addressed cover survives');
 assert.ok(requests.includes('/switch/previews/broom.webp?asset='+sha(cover)),'Changed artwork should fetch new content');
 assert.equal(await page.frameLocator('#game').getByRole('heading',{name:'Game loaded'}).count(),1,'Open game survives cover update');
 console.log('PASS unchanged fonts and covers survive shell updates; changed cover gets a new content key; running game stays open');
}finally{await browser.close();server.closeAllConnections();server.close()}
