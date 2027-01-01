// A legacy installed shell, then two releases on the same origin with the
// host's ten-minute HTTP cache. Do not clear storage or close the other tab.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import {chromium} from 'playwright';

const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json'};
const paths=['index.html','style.css','app.js','core.js','carers.js','catalogue.js','protocol.js','offline-games.js','favicon.svg','fonts/Lexend.woff2','fonts/Mooli-Regular.woff2','offline-worker.js'];
const candidate=Object.fromEntries(await Promise.all(paths.map(async p=>[p,await readFile('site/'+p)])));
const hiddenId='hub-update-preview-fixture',hiddenPath='/hub-update-preview-fixture/';
const fixture="{id:'"+hiddenId+"',title:'Hidden fixture',path:'"+hiddenPath+"'},";
candidate['catalogue.js']=Buffer.from(candidate['catalogue.js'].toString().replace('export const hiddenGames=[','export const hiddenGames=['+fixture));
const id=candidate['offline-worker.js'].toString().match(/VERSIONED\+'([a-f0-9]{16})'/)?.[1];
assert.ok(id,'Build the Hub with version-offline before running this test');
const prefix='switch-hub-shell-v3-',later=id==='bbbbbbbbbbbbbbbb'?'cccccccccccccccc':'bbbbbbbbbbbbbbbb';
const old={...candidate};
for(const p of paths.slice(0,9))old[p]=await readFile(p);
old['catalogue.js']=old['catalogue.js'].toString().replace(/^export const hiddenGames=.*$/m,'export const hiddenGames=[];');
// Legacy semantics: precache and claim control, with no skipWaiting.
const legacyName='switch-hub-shell-v2-legacy-fixture';
old['offline-worker.js']=`
const cacheName=${JSON.stringify(legacyName)},files=${JSON.stringify(paths.slice(0,-1))};
const base=new URL('./',self.location.href);
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files.map(f=>new URL(f,base))))));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url),p=u.pathname.slice(base.pathname.length)||'index.html';
 if(u.origin===base.origin&&u.pathname.startsWith(base.pathname)&&files.includes(p))
  e.respondWith(caches.match(new URL(p,base),{cacheName}).then(r=>r||fetch(e.request)));
});`;
const next=Object.fromEntries(paths.map(p=>[p,/\.(?:html|css|js)$/.test(p)?candidate[p].toString().replaceAll(id,later):candidate[p]]));
let assets=old;
const server=createServer((req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname;
 const send=(kind,body)=>{res.writeHead(200,{'Content-Type':kind,'Cache-Control':'max-age=600'});res.end(body)};
 if(p==='/switch/catalogue-index.json')return send(mime['.json'],'[]');
 if(p.startsWith('/switch/')){
  const name=p.slice(8)||'index.html';
  if(Object.hasOwn(assets,name))return send(mime[extname(name)],assets[name]);
 }
 for(const [path,game,title,listed] of [['/taxi/','taxi','Switch Cab',true],[hiddenPath,hiddenId,'Hidden fixture',false]]){
  if(p===path+'hub.config.json')return send(mime['.json'],JSON.stringify({schemaVersion:1,id:game,title,description:'Update fixture',version:'1',launchPath:'./',standalone:true,hubs:{switch:listed,benny:listed}}));
  if(p===path)return send(mime['.html'],'<!doctype html><html lang="en"><title>Fixture game</title><h1>Game in progress</h1></html>');
 }
 res.writeHead(404);res.end();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{});
try{
 const context=await browser.newContext({viewport:{width:1000,height:760}});
 const root='http://127.0.0.1:'+server.address().port+'/switch/',preview=root+'?preview='+hiddenId;
 const player=await context.newPage(),returning=await context.newPage();
 returning.on('pageerror',error=>console.error('Returning page:',error));
 const card=(p,id)=>p.locator('#menu [data-game='+id+']');
 const asset=(p,name,version)=>p.evaluate(async({name,version})=>{
  const r=await fetch(new URL(name+'?shell='+version,location.href));return r.text();
 },{name,version});
 const settled=(p,name)=>p.waitForFunction(async key=>{
  const reg=await navigator.serviceWorker.getRegistration();
  return reg?.active?.state==='activated'&&!reg.waiting&&!reg.installing&&!!navigator.serviceWorker.controller&&await caches.has(key);
 },name);
 // Prevent desktop speech from making this unrelated switch-safety test depend
 // on the machine's available speech engine. Set large text through the actual UI.
 await context.addInitScript(()=>{if(window===top&&!localStorage.getItem('switch-hub-v1'))localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:false,ttsEnabled:false}))});
 await player.goto(root+'?view=library');
 await settled(player,legacyName);
 await player.getByRole('button',{name:'Accessibility settings'}).click();
 await player.getByRole('button',{name:'Advanced accessibility'}).click();
 await player.getByRole('button',{name:'Larger text: Off'}).click();
 await player.getByRole('button',{name:'Back to settings'}).click();
 await player.getByRole('button',{name:'Back to games'}).click();
 const storage=()=>player.evaluate(()=>({selected:JSON.parse(localStorage.getItem('switch-hub-profiles-v1')).selected,ids:localStorage.getItem('switch-hub-save-identities-v1')}));
 const before=await storage();
 await card(player,'taxi').click();
 await player.getByRole('button',{name:'Play Switch Cab'}).click();
 const game=player.frameLocator('#game');
 await game.getByRole('heading',{name:'Game in progress'}).waitFor();
 await game.locator('body').evaluate(b=>b.dataset.turn='3');
 await returning.goto(preview);
 await settled(returning,legacyName);
 assert.equal(await card(returning,hiddenId).count(),0);
 // Emulate a mixed deployment: everything returns 200, but the edge still
 // serves the preceding app module. The old worker must remain in control.
 assets={...candidate,'app.js':old['app.js']};
 const failed=await returning.evaluate(async()=>{
  const reg=await navigator.serviceWorker.getRegistration();
  return new Promise((resolve,reject)=>{
   reg.addEventListener('updatefound',()=>{
    const w=reg.installing;w.addEventListener('statechange',()=>{if(w.state==='redundant')resolve(true);if(w.state==='activated')resolve(false)});
   },{once:true});
   reg.update().catch(reject);
  });
 });
 assert.equal(failed,true,'A partial or mixed deployment must not take control');
 assert.equal(await returning.evaluate(k=>caches.has(k),prefix+id),false);
 await settled(returning,legacyName);
 // An ordinary reload discovers the fixed worker. The legacy worker may still
 // supply that response, but doesn't hold the new worker at waiting afterward.
 await player.evaluate(()=>{window.fixtureController=navigator.serviceWorker.controller});
 assets=candidate;
 await returning.reload();
 await player.waitForFunction(()=>navigator.serviceWorker.controller!==window.fixtureController);
 await settled(returning,prefix+id);
 assert.equal(await game.locator('body').getAttribute('data-turn'),'3');
 await returning.reload();
 await card(returning,hiddenId).waitFor();
 assert.equal(await returning.locator('html').getAttribute('data-large-text'),'true');
 assert.deepEqual(await storage(),before);
 assert.equal(await game.locator('body').getAttribute('data-turn'),'3');
 assert.equal(await returning.locator('script[src^="app.js"]').getAttribute('src'),'app.js?shell='+id);
 console.log('PASS legacy upgrade activates after an ordinary reload with a game running in another tab; next navigation uses the fixed preview and keeps player settings');
 // The next worker takes over without making pages use mismatched modules.
 await player.evaluate(()=>{window.fixtureController=navigator.serviceWorker.controller});
 assets=next;
 await returning.reload();
 // The first visit after a deployment opens the shell that deployment serves, so
 // a returning player is never shown a superseded Hub and asked to reload.
 assert.equal(await returning.locator('script[src^="app.js"]').getAttribute('src'),'app.js?shell='+later);
 console.log('PASS a returning visit opens the deployed shell on its first navigation');
 await player.waitForFunction(()=>navigator.serviceWorker.controller!==window.fixtureController);
 await settled(returning,prefix+later);
 assert.match(await asset(returning,'app.js',id),new RegExp('hub shell '+id));
 assert.match(await asset(returning,'app.js',later),new RegExp('hub shell '+later));
 await returning.reload();
 assert.equal(await returning.locator('script[src^="app.js"]').getAttribute('src'),'app.js?shell='+later);
 assert.equal(await game.locator('body').getAttribute('data-turn'),'3');
 const keys=await returning.evaluate(()=>caches.keys());
 assert.deepEqual(keys.filter(k=>k.startsWith('switch-hub-shell-')),[prefix+id,prefix+later]);
 console.log('PASS later upgrade serves matching modules to in-flight old pages; excessive old caches are removed');
 await context.setOffline(true);
 await returning.reload();
 await returning.getByRole('button',{name:'Accessibility settings'}).waitFor();
 assert.equal(await returning.locator('html').getAttribute('data-large-text'),'true');
 assert.match(await returning.locator('#status').innerText(),/Offline/);
 await context.setOffline(false);
 await returning.goto(root+'?view=library');
 await card(returning,'taxi').waitFor();
 assert.equal(await card(returning,hiddenId).count(),0);
 console.log('PASS failed install stays on old shell; updated shell works offline; ordinary catalogue remains unlisted');
}finally{await browser.close();server.close()}
