// Regression checks for switch players: activation after a game, failed games,
// input filtering, catalogue recovery and offline-shell freshness. Uses fixture games.
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
import {games,gameGenres,gameCatalogueSummary} from '../core.js';
const root=resolve('site');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json'};
let gameMode='ok',manifestsDown=false,indexDown=false,slowGame=null,nativeGameId=null,expanded=false,optimizedFixture=false,missingOptimized=false;
const extras=[{id:'broom',title:'Broom, Stop!',path:'/broom/'},{id:'bass',title:'Beneath a Steel Sky',path:'/bass/'},{id:'scree',title:'Scree!',path:'/scree/'},{id:'headswap',title:'Headswap',path:'/headswap/'},{id:'swamp-gate',title:'The Swamp Gate',path:'/swamp-gate/'},{id:'ink-ember',title:'Ink & Ember',path:'/ink-ember-unity/'}];
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/switch/catalogue-index.json'&&expanded){if(indexDown){res.writeHead(503);res.end();return}res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(extras));return}
 if(optimizedFixture&&path==='/switch/cover-index.json'){
  res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({schemaVersion:1,covers:[{id:'broom',source:'http://127.0.0.1:'+server.address().port+'/broom/cover.webp'}]}));return;
 }
 if(optimizedFixture&&(path==='/switch/previews/broom.webp'||path==='/broom/cover.webp')){
  if(missingOptimized&&path.startsWith('/switch/')){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':'image/webp'});res.end(await readFile(resolve(root,'previews/taxi.webp')));return;
 }
 const game=[...games,...(expanded?extras:[])].find(g=>path.startsWith(g.path));
 if(game){
  if(path.endsWith('hub.config.json')){
   if(manifestsDown||game.id===slowGame){res.writeHead(503);res.end();return}
   res.writeHead(200,{'Content-Type':'application/json'});
   res.end(JSON.stringify({schemaVersion:1,id:game.id,title:game.title,description:'Fixture',version:'1',launchPath:'./',standalone:true,hubs:{switch:true,benny:true},...(optimizedFixture&&game.id==='broom'?{image:'cover.webp'}:{}),...(game.id===nativeGameId?{keyboardNavigation:1}:{})}));return;
  }
  if(gameMode==='stall'||gameMode==='stallAsset'&&path.endsWith('/stall.png'))return;
  if(gameMode==='drop'){req.socket.destroy();return}
  res.writeHead(gameMode==='missing'?404:200,{'Content-Type':'text/html'});
  if(gameMode==='manual-keyboard'){
   res.end(`<!doctype html><h1>Pick one</h1><button tabindex="-1">First</button><button>Second</button><input>
    <script>
     const scan='narbe-scan-settings';
     const choices=document.querySelectorAll('button');
     window.actions=[];
     for(const b of choices)b.onclick=()=>actions.push(b.textContent);
     window.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();actions.push(e.key)}
     });
     window.addEventListener('message',e=>{if(e.data.type===scan+'-changed')window.received=e.data.settings});
     parent.postMessage({type:scan+'-request'},location.origin);
    </script>`);return;
  }
  res.end('<!doctype html><html lang="en"><title>Fixture</title><h1>Fixture</h1>'+(gameMode==='stallAsset'?'<img src="stall.png" alt="">':'')+'</html>');return;
 }
 // Voice worker under test with stand-in assets; one is missing.
 if(path.startsWith('/switch/pico/')){
  const worker=path.endsWith('/cache-worker.js');
  res.writeHead(path.endsWith('/model.onnx')?404:200,{'Content-Type':worker?'text/javascript':'text/plain'});
  res.end(worker?await readFile('experiments/pico/cache-worker.js'):'fixture');return;
 }
 try{
  const file=resolve(root,path.replace(/^\/switch\//,'')||'index.html');
  if(!path.startsWith('/switch/')||!file.startsWith(root+sep))throw Error('scope');
  const data=await readFile(file);
  res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'max-age=600'});res.end(data);
 }catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/switch/?view=library';
const browser=await chromium.launch();
async function open(prefs={},{clock=false,serviceWorkers='block'}={}){
 const context=await browser.newContext({viewport:{width:1280,height:720},serviceWorkers}),page=await context.newPage();
 page.setDefaultTimeout(10000);
 if(clock)await page.clock.install();
 await page.addInitScript(p=>{if(window===top&&!localStorage.getItem('switch-hub-v1'))localStorage.setItem('switch-hub-v1',JSON.stringify(p))},{autoScan:false,ttsEnabled:false,...prefs});
 await page.goto(url);
 await page.waitForFunction(()=>document.querySelectorAll('#menu .comic-game').length===5);
 return page;
}
const scanned=page=>page.evaluate(()=>document.querySelector('.scanned')?.dataset.speech??null);
const statusText=page=>page.locator('#status').textContent();
// Native keyboard mode through the settings screens, as a keyboard user reaches it.
async function keyboardOn(page){
 await page.locator('#menu').getByRole('button',{name:'Accessibility settings',exact:true}).click();
 await page.locator('#settings').getByRole('button',{name:'Keyboard navigation: Off',exact:true}).click();
 await page.locator('#settings').getByRole('button',{name:'Keyboard navigation: On',exact:true}).waitFor();
 await page.locator('#settings').getByRole('button',{name:'Back to games',exact:true}).click();
 await page.locator('#menu').waitFor();
}
async function scanTo(page,selector){
 for(let i=0;i<20;i++){
  if(await page.locator(selector).evaluate(b=>b.classList.contains('scanned')))return;
  await page.waitForTimeout(100);await page.keyboard.press('Space');
 }
 throw Error('Scan never reached '+selector);
}
async function playAndExit(page,id){
 await launchFromCard(page,id);
 await page.frameLocator('#game').locator('h1').waitFor();
 await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Playing '));
 await page.frames()[1].evaluate(()=>parent.postMessage({action:'closeApp'},location.origin));
 await page.locator('#menu').waitFor();
}
let failures=0;
// Games launch from their information screen: open the card, then its Play button.
async function launchFromCard(page,id='taxi'){await page.locator('#menu .comic-game[data-game='+id+']:not([data-unavailable])').evaluate(b=>b.click());await page.locator('#info-controls button').first().evaluate(b=>b.click())}
async function check(name,run){
 gameMode='ok';manifestsDown=false;nativeGameId=null;expanded=false;optimizedFixture=false;missingOptimized=false;
 try{await run();console.log('PASS '+name)}catch(error){failures++;console.error('FAIL '+name+': '+error.message)}
}
async function credited(page,id){
 return page.evaluate(id=>{
  const history=JSON.parse(localStorage.getItem('switch-hub-recent-v1')||'null');
  const achievements=JSON.parse(localStorage.getItem('switch-hub-achievements-v1')||'null');
  return {recent:history?.[0]?.includes(id)??false,milestone:achievements?.[0]?.played?.includes(id)??false};
 },id);
}
try{
 await check('obsolete announcements clear on keyboard and profile changes',async()=>{
  const page=await open();
  try{
   // Simulate a desktop without a speech engine, creating a real failed-speech announcement.
   await page.evaluate(()=>Object.defineProperty(window.speechSynthesis,'speak',{configurable:true,value(){throw Error('Device speech unavailable')}}));
   const click=(id,name)=>page.locator('#'+id).getByRole('button',{name,exact:true}).click();
   await click('menu','Accessibility settings');await click('settings','Speech: Off');
   await click('settings','Advanced accessibility');await click('advanced','Scanning options');
   await click('advanced','Keyboard navigation: Off');
   await click('advanced','Back to settings');await click('settings','Back to games');
   await page.locator('#menu [data-game=taxi]').click();
   // The title read creates the speech error; return while still in keyboard mode.
   await page.waitForFunction(()=>document.querySelector('#status-announcement').textContent.includes('Speech unavailable'));
   await click('game-info','Back to games');
   assert.equal(await page.locator('#status-announcement').textContent(),'');
   await click('menu','Accessibility settings');await click('settings','Advanced accessibility');await click('advanced','Scanning options');await click('advanced','Keyboard navigation: On');
   assert.equal(await page.locator('#status-announcement').textContent(),'');
   await click('advanced','Back to settings');await click('settings','Speech: On');await click('settings','Back to games');
   await click('menu','Select profile');
   await page.locator('#profiles button').filter({hasText:'Player 2'}).click();
   assert.ok(!(await page.locator('#status-announcement').textContent()).includes('Speech unavailable'));
   assert.doesNotMatch(await statusText(page),/Keyboard navigation —/);
  }finally{await page.context().close()}
 });
 await check('catalogue back/forward, genre filtering, and return identity on expanded gallery',async()=>{
  expanded=true;const page=await open();
  try{
   await page.locator('#menu .comic-more').waitFor();
   const ids=()=>page.locator('#menu button[data-game]').evaluateAll(list=>list.map(b=>b.dataset.game));
   const first=await ids();
   await scanTo(page,'#menu .comic-more');await page.keyboard.press('Enter');
   assert.notDeepEqual(await ids(),first);
   // Desktop and compact landscape must keep all controls visible. Narrow
   // reflow may scroll vertically, but every scan choice remains reachable.
   for(const [width,height] of [[1280,720],[853,480],[320,568]]){
    await page.setViewportSize({width,height});
    const layout=await page.locator('#menu').evaluate(menu=>({
     horizontal:document.documentElement.scrollWidth>innerWidth+1,
     visible:[...menu.querySelectorAll('button')].every(b=>{const r=b.getBoundingClientRect();return r.width>=24&&r.height>=24&&r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1})
    }));
    assert.equal(layout.horizontal,false);if(width>=853)assert.ok(layout.visible,'All gallery controls visible at '+width);
   }
   await page.setViewportSize({width:1280,height:720});
   await page.waitForTimeout(100);await scanTo(page,'#menu .comic-prev');await page.keyboard.press('Enter');
   assert.deepEqual(await ids(),first);
   await page.locator('#menu').getByRole('button',{name:'Browse by genre',exact:true}).click();
   await page.locator('#genre-controls').getByRole('button',{name:'More genres',exact:true}).click();
   await page.locator('#genre-controls').getByRole('button',{name:'Puzzle',exact:true}).click();
   assert.deepEqual((await ids()).sort(),['bass','broom','pipes','swamp-gate']);
   await playAndExit(page,'broom');
   assert.deepEqual((await ids()).sort(),['bass','broom','pipes','swamp-gate']);
   assert.equal(await page.locator('#menu .scanned').getAttribute('data-game'),'broom');
   await page.locator('#menu').getByRole('button',{name:'Browse by genre',exact:true}).click();
   await page.locator('#genre-controls').getByRole('button',{name:'All games',exact:true}).click();
   assert.deepEqual(await ids(),first);
  }finally{await page.context().close()}
 });
 await check('text-first library fits expanded catalogue and keeps art on details',async()=>{
  expanded=true;const page=await open();
  try{
   await page.setViewportSize({width:1366,height:768});
   await page.waitForFunction(()=>document.querySelectorAll('#menu .comic-game').length===8);
   await scanTo(page,'#menu .comic-game[data-game=broom]');
   assert.equal(await page.locator('.console-preview').getAttribute('data-preview-game'),'broom','Preview follows the switch cursor');
   assert.match(await page.locator('.console-preview .preview-title').innerText(),/Broom/);
   const seen=new Set();
   for(let i=0;i<2;i++){
    const cards=await page.locator('#menu .comic-game').evaluateAll(bs=>bs.map(b=>({
     id:b.dataset.game,description:b.querySelector('.game-blurb')?.textContent,
     accessible:b.getAttribute('aria-labelledby')?.includes(b.querySelector('.game-blurb')?.id),
     fits:b.getBoundingClientRect().bottom<=innerHeight+1
    })));
    for(const card of cards){assert.ok(card.description&&card.accessible&&card.fits,JSON.stringify(card));seen.add(card.id)}
    assert.equal(await page.locator('#menu .comic-game img').count(),0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1));
    if(i===0)await page.locator('#menu .comic-more').click();
   }
   assert.equal(seen.size,games.length+extras.length);
   await page.locator('#menu .comic-more').click(); // wrap to first page
   const card=page.locator('#menu .comic-game').first(),id=await card.getAttribute('data-game');
   await card.click();await page.locator('#info-title').waitFor();
   await page.getByRole('button',{name:'Back to games',exact:true}).click();
   assert.equal(await page.locator('#menu .scanned').getAttribute('data-game'),id);
  }finally{await page.context().close()}
 });
 await check('optimized discovered-game art loads on highlight and falls back to original',async()=>{
  expanded=true;optimizedFixture=true;const page=await open();
  try{
   await page.setViewportSize({width:1366,height:768});
   await scanTo(page,'#menu .comic-game[data-game=broom]');
   const art=page.locator('.console-preview img');
   await art.waitFor({state:'visible'});
   await page.waitForFunction(()=>{const i=document.querySelector('.console-preview img');return i?.complete&&i?.naturalWidth>0});
   assert.match(await art.getAttribute('src'),/\/switch\/previews\/broom\.webp$/);
   await page.locator('#menu .comic-game[data-game=broom]').click();
   assert.match(await page.locator('#info-image').getAttribute('src'),/\/switch\/previews\/broom\.webp$/);
   await page.getByRole('button',{name:'Back to games',exact:true}).click();
   missingOptimized=true;
   await page.route('**/switch/previews/broom.webp',route=>route.fulfill({status:404,body:''}));
   await page.locator('#menu .comic-game[data-game=broom]').click();
   await page.waitForFunction(()=>{const i=document.querySelector('#info-image');return i.src.endsWith('/broom/cover.webp')&&i.complete&&i.naturalWidth>0});
   assert.match(await page.locator('#info-image').getAttribute('src'),/\/broom\/cover\.webp$/);
  }finally{await page.context().close()}
 });
 await check('large-text desktop keeps the console preview and accessible titles',async()=>{
  expanded=true;const page=await open({largeText:true});
  try{
   await page.setViewportSize({width:1748,height:775});
   await page.waitForFunction(()=>document.querySelectorAll('#menu .comic-game').length===5);
   await scanTo(page,'#menu .comic-game[data-game=deadsignal]');
   const preview=page.locator('.console-preview');
   assert.ok(await preview.isVisible(),'Larger text must not disable the wide screen preview');
   assert.equal(await preview.getAttribute('data-preview-game'),'deadsignal');
   assert.match(await preview.locator('.preview-title').innerText(),/Dead Signal/);
   await preview.locator('img').waitFor({state:'visible'});
   await page.waitForFunction(()=>document.querySelector('.console-preview img')?.complete&&document.querySelector('.console-preview img')?.naturalWidth>0);
   assert.equal(await preview.locator('button').count(),0,'Preview is not an extra switch stop');
   assert.ok(await page.locator('#menu .comic-game[data-game=deadsignal] strong').evaluate(e=>parseFloat(getComputedStyle(e).fontSize)>=20));
   const seen=new Set();
   for(let i=0;i<3;i++){
    for(const id of await page.locator('#menu .comic-game').evaluateAll(bs=>bs.map(b=>b.dataset.game)))seen.add(id);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),'Large desktop library fits');
    if(i<2)await page.locator('#menu .comic-more').click();
   }
   assert.equal(seen.size,games.length+extras.length);
   // The physical monitor can be large while browser zoom consumes CSS pixels.
   // Resizing through both short desktop thresholds must retain the focused title.
   await page.locator('#menu .comic-more').click();
   await scanTo(page,'#menu .comic-game[data-game=deadsignal]');
   for(const [width,height] of [[1400,622],[1170,518],[1024,501]]){
    await page.setViewportSize({width,height});
    // A resized browser may report the new viewport before its media-query
    // change handler, font metrics and responsive catalogue redraw settle.
    // Wait for the complete expected state, not just the old preview id.
    const settled=await page.waitForFunction(({width,height})=>{
     const title=document.querySelector('#menu .comic-game[data-game=deadsignal] strong'),p=document.querySelector('.console-preview');
     if(!title||!p){delete window.__resizeAudit;return false}
     // Playwright's predicate must be synchronous: an unresolved Promise is
     // truthy. Require the same connected elements and viewport to remain valid
     // across polling frames before returning a coherent measurement.
     const fontSize=parseFloat(getComputedStyle(title).fontSize),previewVisible=p.getBoundingClientRect().width>0&&p.getBoundingClientRect().height>0&&getComputedStyle(p).visibility!=='hidden',selected=document.querySelector('#menu .comic-game.scanned')?.dataset.game,fit=document.documentElement.scrollHeight<=innerHeight+1;
     if(innerWidth!==width||innerHeight!==height||document.documentElement.dataset.largeText!=='true'||p.dataset.previewGame!=='deadsignal'||!previewVisible||selected!=='deadsignal'||!fit||!(fontSize>=19)){delete window.__resizeAudit;return false}
     const now=performance.now(),last=window.__resizeAudit;
     if(!last||last.title!==title||last.p!==p||last.width!==width||last.height!==height||last.fontSize!==fontSize){window.__resizeAudit={title,p,width,height,fontSize,at:now};return false}
     if(now-last.at<40)return false;
     delete window.__resizeAudit;
     return {fontSize,previewVisible,selected,fit};
    },{width,height},{timeout:5000});
    const measured=await settled.jsonValue();await settled.dispose();
    assert.ok(measured.previewVisible,'Short desktop keeps console at '+width+'x'+height);
    assert.equal(measured.selected,'deadsignal');
    assert.ok(measured.fit,'Short desktop fits at '+width+'x'+height);
    assert.ok(measured.fontSize>=19,'Larger game title at '+width+'x'+height+': '+measured.fontSize+'px');
   }
   // A short preview with overflowing content must offer native keyboard
   // focus even though its contents are not extra switch choices.
   const limit=await page.addStyleTag({content:'#menu .console-preview{max-height:90px!important}'});
   await page.waitForFunction(()=>{const p=document.querySelector('.console-preview');return p.scrollHeight>p.clientHeight&&p.tabIndex===0});
   assert.equal(await preview.locator('button').count(),0);
   await preview.focus();assert.equal(await page.evaluate(()=>document.activeElement?.className),'console-preview');
   await limit.evaluate(e=>e.remove());
   await page.setViewportSize({width:390,height:844});
   assert.equal(await preview.isVisible(),false,'Narrow layout uses readable text cards');
   assert.ok(await page.locator('#menu .comic-game small').first().isVisible());
  }finally{await page.context().close()}
 });
 await check('first-run welcome shares switch scanning, modal isolation and safe external links',async()=>{
  for(const prefs of [{autoScan:false},{autoScan:true,autoInput:'single',scanInterval:1000},{autoScan:true,autoInput:'dual',scanInterval:1000}]){
   const page=await browser.newPage({viewport:{width:1366,height:768},serviceWorkers:'block'});
   try{
    await page.addInitScript(p=>localStorage.setItem('switch-hub-v1',JSON.stringify(p)),{ttsEnabled:false,...prefs});
    await page.goto(url.split('?')[0]);const welcome=page.locator('#welcome');
    await welcome.waitFor({state:'visible'});
    assert.equal(await welcome.locator('button,a[data-welcome-link]').count(),5);
    assert.equal(await welcome.locator('.scanned').count(),0);
    const urls=await welcome.locator('a[data-welcome-link]').evaluateAll(as=>as.map(a=>[a.href,a.target,a.rel]));
    assert.deepEqual(urls.map(a=>a[0]),['https://switchedgames.org/','https://github.com/southernadd-cmyk/switch']);
    assert.ok(urls.every(a=>a[1]==='_blank'&&a[2].includes('noopener')));
    assert.equal(await page.evaluate(()=>document.activeElement?.id),'welcome-title','Modal starts at its heading, not a stray background button');
    // Native modal prevents focusing or clicking background controls.
    await page.locator('#home .station-primary').focus();
    assert.ok(await page.evaluate(()=>document.querySelector('#welcome').contains(document.activeElement)));
    if(!prefs.autoScan){
     await page.keyboard.press('Enter');assert.ok(await welcome.isVisible(),'Neutral select does nothing');
     const order=['Enter the Hub','Enter and do not show again','Visit Benny’s Hub. Opens in a new browser tab.','View GitHub project. Opens in a new browser tab.','Parents, teachers and carers'];
     const geometry=()=>welcome.locator('button,a[data-welcome-link]').evaluateAll(bs=>bs.map(b=>{const r=b.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(n=>Math.round(n*10)/10)}));
     const baseline=await geometry();
     for(const label of order){await page.keyboard.press('Space');await page.waitForTimeout(160);assert.equal(await scanned(page),label);assert.deepEqual(await geometry(),baseline,'Welcome choices stay still during scanning')}
     await page.keyboard.press('Space');assert.equal(await scanned(page),null,'Welcome wraps via neutral');
     await page.keyboard.press('Tab');assert.ok(await page.evaluate(()=>document.querySelector('#welcome').contains(document.activeElement)));
     // Select a real link using the switch scanner. Intercept only the external
     // response with a fixture; the popup and its destination are genuine.
     await page.context().route('https://switchedgames.org/**',route=>route.fulfill({status:200,contentType:'text/html',body:'<title>Benny fixture</title>'}));
     await welcome.locator('#welcome-title').focus();
     await scanTo(page,'#welcome a[href="https://switchedgames.org/"]');
     const popupPromise=page.waitForEvent('popup');await page.keyboard.press('Enter');
     const popup=await popupPromise;await popup.waitForLoadState();assert.equal(popup.url(),'https://switchedgames.org/');await popup.close();
     assert.ok(await welcome.isVisible(),'External link leaves Hub welcome in place');
    }else{
     await welcome.locator('.scanned').waitFor();
     assert.equal(await scanned(page),'Enter the Hub');
     if(prefs.autoInput==='dual'){
      await page.keyboard.press('Space');assert.ok(await welcome.isVisible());assert.equal(await statusText(page),'Scanning paused');
      await page.waitForTimeout(160);await page.keyboard.press('Space');assert.ok(await welcome.isVisible(),'Pause resume never selects');
     }else{await page.keyboard.press('Space');await welcome.waitFor({state:'hidden'});assert.ok(await page.locator('#home').isVisible())}
    }
   }finally{await page.context().close()}
  }
 });
 await check('welcome carer guide opens and returns by switch without dismissing',async()=>{
  for(const {viewport,prefs} of [
   {viewport:{width:1366,height:768},prefs:{autoScan:false}},
   {viewport:{width:390,height:844},prefs:{autoScan:true,autoInput:'single',scanInterval:1000}},
   {viewport:{width:844,height:390},prefs:{autoScan:false,largeText:true}}
  ]){
   const page=await browser.newPage({viewport,serviceWorkers:'block'}),welcome=page.locator('#welcome'),support=page.locator('#support');
   try{
    await page.addInitScript(p=>{if(!localStorage.getItem('switch-hub-v1'))localStorage.setItem('switch-hub-v1',JSON.stringify(p))},{ttsEnabled:false,...prefs});
    await page.goto(url.split('?')[0]);await welcome.waitFor({state:'visible'});
    const choose=async selector=>{
     if(prefs.autoScan)await page.locator(selector+'.scanned').waitFor({timeout:15000});
     else await scanTo(page,selector);
     const bounds=await page.locator(selector).boundingBox();
     assert.ok(bounds.x>=0&&bounds.x+bounds.width<=viewport.width+1,'Selected control fits horizontally');
     await page.waitForTimeout(150);await page.keyboard.press('Enter');
    };
    await choose('#welcome-carers');
    await welcome.waitFor({state:'hidden'});await support.waitFor({state:'visible'});
    assert.equal(await support.locator('h2').innerText(),'Parents, teachers and carers');
    assert.equal(page.context().pages().length,1,'Guide stays in the same tab');
    assert.equal(await page.evaluate(()=>localStorage.getItem('switch-hub-welcome-dismissed-v1')),null);
    if(!prefs.autoScan){
     await choose('#support-controls button[data-status^="Practical advice"]');
     await page.waitForFunction(()=>document.querySelector('#support-title').textContent.startsWith('Practical advice'));
     await choose('#support-controls button[data-status^="Back to parents, teachers and carers"]');
     assert.equal(await support.locator('h2').innerText(),'Parents, teachers and carers');
    }
    await choose('#support-controls button[data-status^="Back to welcome"]');
    await welcome.waitFor({state:'visible'});
    assert.equal(await page.evaluate(()=>document.activeElement?.id),'welcome-title');
    await choose('#welcome-actions .welcome-secondary');
    await welcome.waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>localStorage.getItem('switch-hub-welcome-dismissed-v1')),'true');
    if(!prefs.autoScan){
     await page.locator('#home').getByRole('button',{name:'About',exact:true}).click();
     await page.getByRole('button',{name:'Welcome screen',exact:true}).click();await welcome.waitFor({state:'visible'});
     await choose('#welcome-carers');await support.waitFor({state:'visible'});
     assert.equal(await support.locator('h2').innerText(),'Parents, teachers and carers');
     await choose('#support-controls button[data-status^="Back to welcome"]');
     await welcome.waitFor({state:'visible'});
     assert.equal(await page.evaluate(()=>localStorage.getItem('switch-hub-welcome-dismissed-v1')),'true','Returning from About preserves saved dismissal');
     await choose('#welcome-actions .welcome-primary');await welcome.waitFor({state:'hidden'});
     await page.locator('#home').getByRole('button',{name:'Accessibility settings',exact:true}).click();
     await page.locator('#settings').getByRole('button',{name:'Parents, teachers and carers',exact:true}).click();
     await support.getByRole('button',{name:'Back to settings',exact:true}).waitFor();
     assert.equal(await support.getByRole('button',{name:'Back to welcome',exact:true}).count(),0,'Settings remains a separate return route');
    }
   }finally{await page.context().close()}
  }
 });
 await check('leaving a stalled launch does not earn history or milestones',async()=>{
  gameMode='stall';const page=await open({},{clock:true});
  try{
   await launchFromCard(page);assert.deepEqual(await credited(page,'taxi'),{recent:false,milestone:false});
   await page.locator('#back').click();await page.locator('#menu').waitFor();
   await page.clock.runFor(31000);
   assert.deepEqual(await credited(page,'taxi'),{recent:false,milestone:false});
   gameMode='ok';await playAndExit(page,'taxi');
   assert.deepEqual(await credited(page,'taxi'),{recent:true,milestone:true});
  }finally{await page.context().close()}
 });
 await check('a ready game with a slow image is not closed by the timeout',async()=>{
  gameMode='stallAsset';const page=await open({},{clock:true});
  try{
   await launchFromCard(page);await page.frameLocator('#game').locator('h1').waitFor();
   await page.waitForFunction(()=>document.querySelector('#game').contentDocument.readyState==='interactive');
   assert.deepEqual(await credited(page,'taxi'),{recent:false,milestone:false});
   await page.clock.runFor(31000);
   await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Playing '));
   assert.ok(await page.locator('#player').isVisible());
   assert.deepEqual(await credited(page,'taxi'),{recent:true,milestone:true});
  }finally{await page.context().close()}
 });
 await check('late launch verification cannot close or credit a new launch of the same game',async()=>{
  const page=await open();
  let release,heads=0;const gate=new Promise(r=>release=r);
  try{
   // Exercise browsers without the navigation responseStatus entry.
   await page.addInitScript(()=>{if(window!==top){
    const original=performance.getEntriesByType.bind(performance);
    performance.getEntriesByType=type=>type==='navigation'?[]:original(type);
   }});
   await page.route('**/taxi/**',async route=>{
    if(route.request().method()!=='HEAD'){await route.continue();return}
    if(++heads===1){await gate;await route.fulfill({status:404,body:''})}
    else await route.fulfill({status:200,body:''});
   });
   await launchFromCard(page);await page.frameLocator('#game').locator('h1').waitFor();
   for(let i=0;!heads&&i<100;i++)await page.waitForTimeout(20);assert.equal(heads,1);
   assert.deepEqual(await credited(page,'taxi'),{recent:false,milestone:false});
   await page.locator('#back').click();await page.locator('#menu').waitFor();
   await launchFromCard(page);await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Playing '));
   release();await page.waitForTimeout(150);
   assert.ok(await page.locator('#player').isVisible());
   assert.deepEqual(await credited(page,'taxi'),{recent:true,milestone:true});
   const records=await page.evaluate(()=>[JSON.parse(localStorage.getItem('switch-hub-recent-v1'))[0],JSON.parse(localStorage.getItem('switch-hub-achievements-v1'))[0].played]);
   assert.deepEqual(records,[['taxi'],['taxi']]);
  }finally{release();await page.context().close()}
 });
 await check('manual: Enter selects the highlight, not focus restored after a game',async()=>{
  // Dead Signal returns focus to its own card; the next stop alphabetically is Merlin.
  const page=await open();await playAndExit(page,'deadsignal');
  await page.waitForTimeout(100);await page.keyboard.press('Space');
  assert.equal(await page.evaluate(()=>document.querySelector('.scanned')?.dataset.game),'merlin');
  await page.keyboard.press('Enter');
  assert.ok(await page.locator('#game-info').isVisible());
  assert.equal(await page.locator('#info-title').textContent(),'MERLIN - The Battle of Camlann');
  await page.context().close();
 });
 await check('auto: Enter selects the highlight, not focus restored after a game',async()=>{
  const page=await open({autoScan:true,scanInterval:1000});await playAndExit(page,'deadsignal');
  await page.waitForFunction(()=>document.querySelector('.scanned')?.dataset.game==='merlin');
  await page.keyboard.press('Enter');
  assert.ok(await page.locator('#game-info').isVisible());
  assert.equal(await page.locator('#info-title').textContent(),'MERLIN - The Battle of Camlann');
  await page.context().close();
 });
 await check('game information returns to the card it was opened from',async()=>{
  expanded=true;
  const highlighted=page=>page.evaluate(()=>document.querySelector('.scanned')?.dataset.game??null);
  const page=await open();
  try{
   await scanTo(page,'#menu .comic-game[data-game=broom]');
   await page.keyboard.press('Enter');await page.locator('#game-info').waitFor();
   assert.equal(await page.locator('#info-title').textContent(),'Broom, Stop!');
   await page.locator('#game-info').getByRole('button',{name:'Back to games',exact:true}).click();
   await page.waitForTimeout(150);
   assert.equal(await highlighted(page),'broom','manual scanning returns to the same card');
   await page.keyboard.press('Enter');
   assert.equal(await page.locator('#info-title').textContent(),'Broom, Stop!','the next press acts on that card');
  }finally{await page.context().close()}
  const auto=await open({autoScan:true,scanInterval:1000});
  try{
   await auto.waitForFunction(()=>document.querySelector('.scanned')?.dataset.game==='broom');
   await auto.keyboard.press('Enter');await auto.locator('#game-info').waitFor();
   await auto.locator('#game-info').getByRole('button',{name:'Back to games',exact:true}).click();
   await auto.waitForTimeout(200);
   assert.equal(await highlighted(auto),'broom','automatic scanning returns to the same card');
  }finally{await auto.context().close()}
  const keys=await open();
  try{
   await keyboardOn(keys);
   await keys.locator('#menu .comic-game[data-game=broom]').click();
   await keys.locator('#game-info').waitFor();
   await keys.locator('#game-info').getByRole('button',{name:'Back to games',exact:true}).click();
   await keys.waitForTimeout(150);
   assert.equal(await keys.evaluate(()=>document.activeElement?.dataset.game??null),'broom','keyboard focus returns to the same card');
  }finally{await keys.context().close()}
 });
 await check('manual and keyboard paging land on the first card of the new page',async()=>{
  expanded=true;
  const firstCard=page=>page.evaluate(()=>document.querySelector('#menu .comic-game')?.dataset.game??null);
  const highlighted=page=>page.evaluate(()=>document.querySelector('.scanned')?.dataset.game??null);
  const page=await open();
  try{
   await scanTo(page,'#menu .comic-more');await page.keyboard.press('Enter');
   await page.waitForTimeout(150);
   assert.match(await page.locator('#menu .comic-more').textContent(),/\(2\//);
   const first=await firstCard(page);
   assert.equal(await highlighted(page),first,'manual paging starts on the first card');
   await page.keyboard.press('Space');
   assert.notEqual(await page.evaluate(()=>document.querySelector('.scanned')?.textContent),'Start here','the next press moves on from there');
   // Going back also starts at the first card of the page it returns to.
   await scanTo(page,'#menu .comic-prev');await page.keyboard.press('Enter');
   await page.waitForTimeout(150);
   assert.equal(await highlighted(page),await firstCard(page),'manual paging back starts on the first card');
  }finally{await page.context().close()}
  const keys=await open();
  try{
   await keyboardOn(keys);
   await keys.locator('#menu .comic-more').click();
   await keys.waitForTimeout(150);
   const first=await firstCard(keys);
   assert.equal(await keys.evaluate(()=>document.activeElement?.dataset.game??null),first,'keyboard paging focuses the first card');
   await keys.keyboard.press('Enter');
   assert.ok(await keys.locator('#game-info').isVisible(),'Enter opens that card');
   assert.equal(await keys.locator('#info-title').textContent(),await keys.locator('#menu .comic-game[data-game="'+first+'"] strong').textContent());
  }finally{await keys.context().close()}
 });
 await check('choosing a genre starts at the first card of the filtered gallery',async()=>{
  expanded=true;
  const firstCard=page=>page.evaluate(()=>document.querySelector('#menu .comic-game')?.dataset.game??null);
  const highlighted=page=>page.evaluate(()=>document.querySelector('.scanned')?.dataset.game??null);
  const focused=page=>page.evaluate(()=>document.activeElement?.dataset.game??null);
  // Puzzle sits past the first page of genres in the expanded fixture catalogue.
  const chooseGenre=async(page,name)=>{
   await page.locator('#menu').getByRole('button',{name:'Browse by genre',exact:true}).click();
   const choice=page.locator('#genre-controls').getByRole('button',{name,exact:true});
   if(!await choice.count())await page.locator('#genre-controls').getByRole('button',{name:'More genres',exact:true}).click();
   await choice.click();
  };
  const page=await open();
  try{
   await page.locator('#menu .comic-more').waitFor();
   await chooseGenre(page,'Puzzle');
   const first=await firstCard(page);
   assert.equal(await highlighted(page),first,'manual scanning starts on the first card of the filter');
   assert.match(await statusText(page),/Showing Puzzle games/);
   await page.keyboard.press('Enter');
   assert.ok(await page.locator('#game-info').isVisible(),'the next press opens that card');
   await page.locator('#game-info').getByRole('button',{name:'Back to games',exact:true}).click();
   await page.waitForTimeout(150);
   assert.equal(await highlighted(page),first,'closing information returns to it inside the filter');
   await page.keyboard.press('Space');
   assert.notEqual(await highlighted(page),first,'the next press moves on from the first card');
   assert.ok(await highlighted(page),'scanning continues inside the filtered gallery');
   // Clearing the filter is the same redraw, so it also lands on the first card.
   await chooseGenre(page,'All games');
   assert.equal(await highlighted(page),await firstCard(page),'All games starts on the first card too');
  }finally{await page.context().close()}
  const auto=await open({autoScan:true,scanInterval:2000});
  try{
   await auto.locator('#menu .comic-more').waitFor();
   await chooseGenre(auto,'Puzzle');
   const first=await firstCard(auto);
   await auto.waitForFunction(id=>document.querySelector('.scanned')?.dataset.game===id,first,{timeout:8000});
   assert.equal(await highlighted(auto),first,'automatic scanning starts on the first card of the filter');
  }finally{await auto.context().close()}
  const keys=await open();
  try{
   await keyboardOn(keys);
   await chooseGenre(keys,'Puzzle');
   const first=await firstCard(keys);
   assert.equal(await focused(keys),first,'keyboard focus moves to the first card of the filter');
   await keys.keyboard.press('Enter');
   assert.ok(await keys.locator('#game-info').isVisible(),'Enter opens that card');
  }finally{await keys.context().close()}
 });
 await check('pointer focus does not override the highlight; Tab focus still activates',async()=>{
  const page=await open();
  await page.locator('#menu button').filter({hasText:'About'}).click();
  assert.deepEqual(await page.locator('#support-controls button').allTextContents(),
   ['Read information','Back to games','Email feedback','Accessibility statement','Welcome screen']);
  await page.locator('#support-controls button').filter({hasText:'Read information'}).click();
  await page.keyboard.press('Space');await page.waitForTimeout(80);await page.keyboard.press('Space');
  assert.equal(await scanned(page),'Back to games');
  await page.keyboard.press('Enter');
  assert.ok(await page.locator('#menu').isVisible());
  await page.waitForTimeout(100);
  await page.locator('#menu .comic-game').last().focus();await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement?.dataset.speech),'Achievements','Tab follows the new library-to-tools order');
  await page.keyboard.press('Enter');
  assert.ok(await page.locator('#achievements').isVisible(),'Tab-focused button keeps native activation');
  await page.context().close();
 });
 for(const mode of ['missing','drop','stall'])await check('game failure returns to the hub: '+mode,async()=>{
  gameMode=mode;
  const clock=mode==='stall',page=await open({},{clock});
  await launchFromCard(page);
  if(clock){await page.clock.runFor(28000);assert.ok(await page.locator('#player').isVisible());await page.clock.runFor(3000)}
  await page.locator('#menu').waitFor();
  assert.match(await statusText(page),/could not load/);
  assert.deepEqual(await credited(page,'taxi'),{recent:false,milestone:false});
  gameMode='ok';
  if(clock)await page.clock.runFor(100);else await page.waitForTimeout(100);
  // The failed game's card is highlighted: Enter opens its information, then Play is the first stop.
  await page.keyboard.press('Enter');
  assert.ok(await page.locator('#game-info').isVisible());
  if(clock)await page.clock.runFor(100);else await page.waitForTimeout(100);
  await page.keyboard.press('Space');
  assert.match(await page.evaluate(()=>document.querySelector('#info-controls .scanned')?.innerText??''),/^Play /);
  await page.keyboard.press('Enter');
  await page.frameLocator('#game').locator('h1').waitFor();
  assert.ok(await page.locator('#player').isVisible(),'Retry by switch works');
  await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Playing '));assert.deepEqual(await credited(page,'taxi'),{recent:true,milestone:true});
  await page.context().close();
 });
 await check('a working game is not closed by the load timer',async()=>{
  const page=await open({},{clock:true});
  await launchFromCard(page);
  await page.frameLocator('#game').locator('h1').waitFor();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Playing '));
  assert.equal(await page.locator('#status-announcement').textContent(),await statusText(page),'A loaded game is no longer announced as loading');
  await page.clock.runFor(60000);
  assert.ok(await page.locator('#player').isVisible());
  await page.context().close();
 });
 await check('input filter survives a screen change and measures from release',async()=>{
  const page=await open({autoScan:true,scanInterval:2000,parking:'chosen',inputSensitivity:300});
  await page.waitForFunction(()=>document.querySelector('.scanned')?.dataset.speech==='Select profile');
  await page.keyboard.down('Enter');
  assert.match(await statusText(page),/parked/);
  await page.waitForTimeout(600);
  // Dispatch release and bounce together: no dependence on runner speed.
  await page.evaluate(()=>{for(const type of ['keyup','keydown','keyup'])document.body.dispatchEvent(new KeyboardEvent(type,{key:'Enter',code:'Enter',bubbles:true,cancelable:true}))});
  assert.match(await statusText(page),/parked/,'Bounce after a long hold must not resume scanning');
  await page.keyboard.up('Enter');
  await page.waitForTimeout(400);await page.keyboard.press('Enter');
  assert.notEqual(await scanned(page),null,'A deliberate later press resumes');
  await page.context().close();
 });
 await check('brief manifest failure recovers by itself',async()=>{
  manifestsDown=true;const page=await open();
  assert.equal(await page.locator('#menu .comic-game[data-game=taxi]:not([data-unavailable])').count(),0);
  manifestsDown=false;
  await page.locator('#menu .comic-game[data-game=taxi]:not([data-unavailable])').waitFor();
  await page.context().close();
 });
 await check('discovered games that did not answer join the list later, keeping the highlight',async()=>{
  for(const fault of ['game','index']){
   expanded=true;slowGame=fault==='game'?'bass':null;indexDown=fault==='index';
   const page=await open({autoScan:true,scanInterval:5000});
   try{
    const bass=page.locator('#menu .comic-game[data-game=bass]');
    await page.waitForFunction(()=>document.querySelector('.scanned')?.dataset.speech==='Start here');
    assert.equal(await bass.count(),0,fault);
    slowGame=null;indexDown=false;
    await bass.waitFor();
    assert.equal(await scanned(page),'Start here',fault+': the highlight stays');
   }finally{expanded=false;slowGame=null;indexDown=false;await page.context().close()}
  }
 });
 await check('longer manifest failure can be retried by switch',async()=>{
  manifestsDown=true;const page=await open();
  await page.waitForTimeout(3000);
  await scanTo(page,'[data-game=taxi]');
  assert.match(await scanned(page),/try again/);
  await page.waitForTimeout(100);await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('still unavailable'));
  manifestsDown=false;
  await page.waitForTimeout(100);await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('is ready'));
  await page.waitForTimeout(100);await page.keyboard.press('Enter');
  assert.equal(await page.locator('#info-title').textContent(),'Switch Cab');
  await page.context().close();
 });
 await check('keyboard focus follows new panels and survives setting changes',async()=>{
  const page=await open(),focus=()=>page.evaluate(()=>document.activeElement.dataset.speech??document.activeElement.id);
  const tabTo=async name=>{for(let i=0;i<14;i++){if((await focus()).startsWith(name))return;await page.keyboard.press('Tab')}throw Error('Tab never reached '+name+' from '+await focus())};
  const enter=async()=>{await page.waitForTimeout(100);await page.keyboard.press('Enter')};
  await tabTo('Accessibility settings');await enter();
  assert.equal(await focus(),'settings');
  await page.keyboard.press('Tab');
  assert.equal(await focus(),'Set up switches','Tab starts at the top of the new panel');
  await tabTo('Auto input');
  for(const expected of ['Auto input: Select + Pause (auto only)','Auto input: One switch (auto only)']){await enter();assert.equal(await focus(),expected)}
  await tabTo('Test and calibrate');await enter();await tabTo('Two switches');await enter();
  assert.equal(await focus(),'One switch','A renamed toggle keeps focus');
  await enter();
  await tabTo('Back to settings');await enter();await tabTo('Advanced accessibility');await enter();await tabTo('Speech options');await enter();
  assert.equal(await focus(),'advanced','A different page starts at its top');
  await page.context().close();
 });
 await check('screen reader scan labels are concise and do not duplicate built-in speech',async()=>{
  for(const ttsEnabled of [false,true]){
   const page=await open({ttsEnabled});
   await page.keyboard.press('Space');
   const label=await scanned(page);
   assert.ok(label);
   assert.equal(await page.locator('#scan-announcement').textContent(),ttsEnabled?'':label);
   assert.equal(await page.locator('#status').getAttribute('aria-live'),null);
   assert.equal(await page.locator('#status').getAttribute('role'),null);
   assert.equal(await page.locator('#status-announcement').getAttribute('role'),'status');
   assert.ok((await statusText(page)).length);
   await page.context().close();
  }
 });
 await check('keyboard focus is distinguishable from the switch highlight',async()=>{
  const page=await open();
  await page.keyboard.press('Space');
  const scan=page.locator('#menu button.scanned');
  assert.equal(await scan.count(),1);
  const before=await scan.getAttribute('data-speech');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'home-shortcut');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const focus=page.locator('#menu button:focus-visible');
  assert.equal(await focus.count(),1);
  assert.notEqual(await focus.getAttribute('data-speech'),before);
  assert.equal(await scan.getAttribute('data-speech'),before,'Tab must not move switch selection');
  assert.equal(await focus.evaluate(e=>getComputedStyle(e).outlineStyle),'double');
  assert.equal(await scan.evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await page.locator('#menu button:focus-visible').count(),1);
  assert.equal(await scan.getAttribute('data-speech'),before);
  await page.context().close();
 });
 await check('a mouse-changed setting does not override later scanning',async()=>{
  const page=await open();
  await page.locator('#menu button').filter({hasText:'Accessibility settings'}).click();
  await page.locator('#settings button').filter({hasText:'Auto input: One switch'}).click();
  await page.keyboard.press('Space');await page.waitForTimeout(100);await page.keyboard.press('Space');
  assert.match(await scanned(page),/^Scan interval/);
  await page.keyboard.press('Enter');
  const prefs=await page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-v1')));
  assert.equal(prefs.scanInterval,3000);assert.equal(prefs.autoInput,'dual');
  await page.context().close();
 });
 await check('a single switch always chooses in automatic scanning',async()=>{
  const page=await open({autoScan:true,scanInterval:500,spaceBrake:true});
  await page.waitForFunction(()=>document.querySelector('#menu .scanned')?.dataset.speech==='Start here');
  await page.keyboard.press('Space');
  assert.ok(await page.locator('#tutorial').isVisible(),'The pause switch chooses the highlighted choice with one switch');
  assert.doesNotMatch(await statusText(page),/Scanning paused/);
  await page.context().close();
 });
 await check('the practice screen accepts a single switch',async()=>{
  const page=await open({autoScan:true,scanInterval:500,spaceBrake:true});
  await page.locator('#menu button').filter({hasText:'Accessibility settings'}).click();
  await page.locator('#settings button').filter({hasText:'Test and calibrate switches'}).click();
  await page.waitForFunction(()=>document.querySelector('#calibration .scanned')?.dataset.speech==='Practice target');
  await page.keyboard.press('Space');
  assert.match(await page.locator('#switch-report').innerText(),/Practice selections: 1/,'The one switch selects the practice target');
  await page.context().close();
 });
 await check('the configured pause switch pauses immediately, and any switch resumes',async()=>{
  const page=await open({autoScan:true,scanInterval:2000,autoInput:"dual"});
  await page.waitForFunction(()=>document.querySelector('#menu .scanned')?.dataset.speech==='Start here');
  await page.keyboard.press('Space');
  assert.match(await statusText(page),/Scanning paused/);
  assert.equal(await page.locator('#hint').innerText(),'Scanning paused · Press your switch to resume','The paused hint names one switch');
  // Either switch resumes a paused scan, and resuming does not choose anything.
  await page.keyboard.press('Enter');
  assert.equal(await statusText(page),'Scanning resumed');
  await page.waitForFunction(()=>document.querySelector('#menu .scanned')?.dataset.speech==='Select profile');
  assert.equal(await scanned(page),'Select profile');
  await page.context().close();
 });
 await check('the saved pause switch never selects, even on the fifth press',async()=>{
  const page=await open({autoScan:true,scanInterval:5000});
  await page.locator('#menu button').filter({hasText:'Accessibility settings'}).click();
  await page.locator('#settings button').filter({hasText:'Auto input: One switch'}).click();
  await page.reload();
  assert.equal(await page.locator('#switch-mode').innerText(),'Two switch mode');
  await page.waitForFunction(()=>document.querySelector('#menu .scanned')?.dataset.speech==='Start here');
  for(let i=0;i<12;i++){
   await page.waitForTimeout(100);await page.keyboard.press('Space');
   assert.equal(await statusText(page),i%2?'Scanning resumed':'Scanning paused');
   assert.equal(await scanned(page),'Start here');
   assert.ok(await page.locator('#tutorial').isHidden());
  }
  await page.keyboard.press('Enter');
  assert.ok(await page.locator('#tutorial').isVisible());
  await page.context().close();
 });
 await check('a helper pressing Select never disables one-switch selection',async()=>{
  const page=await open({autoScan:true,scanInterval:1000,spaceBrake:true});
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.querySelector('#menu .scanned')?.dataset.speech==='Start here');
  await page.keyboard.press('Space');
  assert.ok(await page.locator('#tutorial').isVisible());
  await page.context().close();
 });
 await check('a pending catalogue is not an empty genre',async()=>{
  const page=await open();
  let release;
  const hold=new Promise(r=>{release=r});
  await page.route('**/catalogue-index.json',async r=>{await hold;await r.fulfill({json:[]})});
  try{
   await page.reload({waitUntil:'domcontentloaded'});
   await page.getByRole('status').filter({hasText:'Loading games'}).waitFor();
   assert.doesNotMatch(await page.locator('#menu').innerText(),/No games/);
  }finally{release()}
  await page.locator('#menu .comic-game').first().waitFor();
  assert.equal(await page.getByText('Loading games…').count(),0);
  await page.context().close();
 });
 await check('any switch resumes a parked scan',async()=>{
  const page=await open({autoScan:true,scanInterval:1000,spaceBrake:true,parking:'auto',loopsBeforeParking:1});
  await page.waitForFunction(()=>/Scanning parked/.test(document.querySelector('#status').textContent),null,{timeout:25000});
  assert.equal(await page.locator('#hint').innerText(),'Scanning parked · Press your switch to resume');
  await page.keyboard.press('Space');
  await page.waitForFunction(()=>document.querySelector('#menu .scanned')!==null);
  assert.doesNotMatch(await statusText(page),/Scanning parked/,'A single switch resumes a parked scan');
  await page.context().close();
 });
 await check('keyboard can exit from inside the game and recover catalogue focus',async()=>{
  const page=await open();
  await launchFromCard(page);
  await page.frameLocator('#game').locator('h1').waitFor();
  assert.match(await page.locator('#player').getAttribute('aria-label'),/^Playing /);
  assert.match(await page.locator('#back').getAttribute('aria-label'),/^Return to games from /);
  await page.frames()[1].evaluate(()=>{const b=document.createElement('button');b.textContent='Game control';document.body.append(b);b.focus()});
  await page.keyboard.press('Escape');
  assert.ok(await page.locator('#player').isVisible(),'Plain Escape belongs to the game');
  await page.keyboard.press('Shift+Escape');
  await page.locator('#menu').waitFor();
  assert.ok(await page.locator('#menu .comic-game[data-game=taxi]:not([data-unavailable])').evaluate(b=>b===document.activeElement&&b.classList.contains('scanned')));
  assert.equal(await page.locator('#game').getAttribute('title'),'Selected game');
  await page.context().close();
 });

 await check('an accidental switch selection cannot turn off scanning',async()=>{
  const page=await open();
  try{
   await page.locator('#menu').getByRole('button',{name:'Accessibility settings',exact:true}).click();
   const toggle=page.locator('#settings').getByRole('button',{name:'Keyboard navigation: Off',exact:true});
   await scanTo(page,'#settings button[data-speech="Keyboard navigation: Off"]');
   await page.keyboard.press('Enter');
   assert.ok(await toggle.isVisible());
   assert.equal(await page.locator('#settings .scanned').count(),1);
   for(let i=0;i<12&&!await toggle.evaluate(b=>b===document.activeElement);i++)await page.keyboard.press('Tab');
   assert.ok(await toggle.evaluate(b=>b===document.activeElement));
   await page.waitForTimeout(130);await page.keyboard.press('Enter');
   assert.equal(await page.locator('#switch-mode').textContent(),'Keyboard mode');
   assert.equal(await page.locator('#settings .scanned').count(),0);
  }finally{await page.context().close()}
 });

 await check('keyboard fallback: untimed choices, Tab, single activation, exit and switch safety',async()=>{
  gameMode='manual-keyboard';
  const page=await open({autoScan:true,autoInput:'dual',spaceBrake:true,parking:'auto'});
  try{
   await keyboardOn(page);
   await launchFromCard(page);
   await page.frameLocator('#game').locator('h1').waitFor();
   const f=page.frames().find(frame=>frame.parentFrame());
   await f.waitForFunction(()=>window.received?.autoScan===false);
   assert.equal(new URL(f.url()).searchParams.has('hubKeyboard'),false);
   assert.deepEqual(await f.evaluate(()=>[received.spaceBrake,received.parking,parent.NarbeScanManager.getSettings().autoScan]),[false,'off',false]);
   await page.keyboard.press('Space');await page.keyboard.press('Enter');
   await page.keyboard.press('Tab');
   assert.equal(await f.evaluate(()=>document.activeElement.textContent),'First');
   await page.keyboard.press('Enter');
   await page.keyboard.press('Tab');await page.keyboard.press('Space');
   await page.keyboard.press('Shift+Tab');await page.keyboard.press('Enter');
   await page.keyboard.press('Tab');await page.keyboard.press('Tab');await page.keyboard.type('two words');
   assert.equal(await f.locator('input').inputValue(),'two words');
   assert.deepEqual(await f.evaluate(()=>actions),[' ','Enter','First','Second','First']);
   await f.evaluate(()=>parent.NarbeScanManager.updateSettings({...received,scanInterval:4000}));
   await page.keyboard.press('Shift+Escape');
   await page.locator('#menu').waitFor();
   assert.equal(await page.evaluate(()=>document.activeElement.dataset.game),'taxi');
   const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-v1')));
   assert.deepEqual([after.autoScan,after.spaceBrake,after.parking,after.scanInterval],[true,true,'auto',4000]);
   await page.reload();
   await launchFromCard(page);
   await page.frameLocator('#game').locator('h1').waitFor();
   const switched=page.frames().find(frame=>frame.parentFrame());
   await switched.waitForFunction(()=>window.received?.autoScan===true);
   assert.equal(await switched.evaluate(()=>document.querySelector('button').tabIndex),-1);
  }finally{await page.context().close()}
 });

 await check('WCAG-01a/b: native keyboard mode, launch opt-in, practice and return focus',async()=>{
  // Launch Switch Cab natively; opt that fixture in.
  nativeGameId='taxi';
  const page=await open({autoScan:true,scanInterval:1000});
  try{
   const activate=async(id,name,key='Enter')=>{
    const target=page.locator('#'+id).getByRole('button',{name,exact:true});
    await target.waitFor();
    for(let i=0;i<40;i++){
     if(await target.evaluate(b=>b===document.activeElement)){await page.keyboard.press(key);return}
     await page.keyboard.press('Tab')
    }
    throw Error('Tab never reached '+name)
   };
   // Enable through ordinary native focus, not a scanner-only setting.
   await page.locator('#menu').getByRole('button',{name:'Accessibility settings',exact:true}).click();
   await page.locator('#settings').getByRole('button',{name:'Advanced accessibility',exact:true}).click();
   await page.locator('#advanced').getByRole('button',{name:'Scanning options',exact:true}).click();
   await page.locator('#advanced').getByRole('button',{name:'Keyboard navigation: Off',exact:true}).click();
   await page.getByRole('button',{name:'Keyboard navigation: On',exact:true}).waitFor();
   assert.equal(await page.locator('#switch-mode').textContent(),'Keyboard mode');
   await page.waitForTimeout(2200);
   assert.equal(await page.locator('.scanned').count(),0,'Automatic switch cursor must be suspended');
   await activate('advanced','Back to settings','Space');
   await activate('settings','Back to games','Enter');
   await activate('menu','Select profile','Space');
   await activate('profiles','Back to games','Enter');
   await activate('menu','Accessibility settings','Space');
   await activate('settings','Test and calibrate switches','Enter');
   assert.equal(await page.locator('#switch-mode').textContent(),'One switch mode');
   // Practice remains a switch-controlled panel rather than silently becoming
   // native keyboard mode. Return through the existing native Enter path.
   await page.locator('#calibration').getByRole('button',{name:'Back to settings',exact:true}).click();
   assert.equal(await page.locator('#switch-mode').textContent(),'Keyboard mode');
   await activate('settings','Back to games','Space');
   const card=page.locator('#menu .comic-game[data-game=taxi]:not([data-unavailable])');
   assert.equal(await card.getAttribute('data-game'),nativeGameId,'Launched fixture must advertise keyboard navigation');
   await card.focus();await page.keyboard.press('Space');
   const play=page.locator('#info-controls button').first();
   await play.waitFor();assert.ok(await play.evaluate(b=>b===document.activeElement||document.activeElement===document.querySelector('#game-info')),'Native Space opens game information');
   await play.focus();await page.keyboard.press('Space');
   await page.frameLocator('#game').locator('h1').waitFor();
   assert.equal(new URL(page.frames()[1].url()).searchParams.get('hubKeyboard'),'1');
   await page.frames()[1].evaluate(()=>parent.postMessage({action:'closeApp'},location.origin));
   await page.locator('#menu').waitFor();
   assert.equal(await page.locator('#switch-mode').textContent(),'Keyboard mode');
   assert.equal(await page.locator('.scanned').count(),0);
   assert.ok(await card.evaluate(b=>b===document.activeElement),'Game return restores native launch focus');
   await page.keyboard.press('Space');
   await play.waitFor();await play.focus();await page.keyboard.press('Space');
   await page.frameLocator('#game').locator('h1').waitFor();
   await page.frames()[1].evaluate(()=>parent.postMessage({action:'closeApp'},location.origin));
   await page.locator('#menu').waitFor();
   await page.reload();
   assert.equal(await page.locator('#switch-mode').textContent(),'One switch mode','Reload restores switch access');
   await page.locator('#menu .comic-game[data-game=taxi]:not([data-unavailable])').click();await page.locator('#info-controls button').first().click();
   await page.frameLocator('#game').locator('h1').waitFor();
   assert.equal(new URL(page.frames()[1].url()).searchParams.has('hubKeyboard'),false);
  }finally{await page.context().close()}
 });
 await check('A03e: keyboard and accessibility tree across hub panels',async()=>{
  const page=await open();
  try{
   const panel=async(id,name)=>{
    const region=page.locator('#'+id);
    await region.waitFor();
    const snapshot=await region.ariaSnapshot();
    assert.ok(snapshot.includes(name),id+' accessible region name: '+snapshot);
    const issues=await region.evaluate(el=>{
     const errors=[],ids=[...document.querySelectorAll('[id]')].map(e=>e.id);
     if(new Set(ids).size!==ids.length)errors.push('duplicate IDs');
     for(const b of el.querySelectorAll('button')){
      if(b.hidden||!b.getClientRects().length)continue;
      if(b.tabIndex<0)errors.push('unreachable '+b.textContent);
      for(const attr of ['aria-labelledby','aria-describedby']){
       const refs=b.getAttribute(attr);
       if(refs)for(const id of refs.split(/\s+/))if(!document.getElementById(id)?.textContent.trim())errors.push('broken '+attr+' '+id);
      }
     }
     return errors;
    });
    assert.deepEqual(issues,[],id);
    const buttons=region.getByRole('button');
    assert.ok(await buttons.count(),id+' exposes buttons');
    for(const b of await buttons.all())assert.match(await b.ariaSnapshot(),/button ".+?"/,id+' unnamed button');
    assert.equal(await page.locator('main > section:not([hidden])').count(),1);
   };
   const activate=async(id,name,key='Enter')=>{
    const target=page.locator('#'+id).getByRole('button',{name,exact:true});
    await target.waitFor();
    for(let i=0;i<40;i++){
     if(await target.evaluate(b=>b===document.activeElement)){
      await page.waitForTimeout(120);await page.keyboard.press(key);return;
     }
     await page.keyboard.press('Tab');
    }
    throw Error('Tab could not reach '+name+' in '+id);
   };
   await panel('menu','Game selection');
   await activate('menu','Select profile');
   await panel('profiles','Player profiles');
   assert.equal(await page.locator('#profiles [aria-pressed=true]').count(),1);
   await activate('profiles','Back to games');
   await activate('menu','Achievements');
   await panel('achievements','Personal achievements');
   await activate('achievements','Back to games');
   await activate('menu','Accessibility settings');
   await panel('settings','Accessibility settings');
   await activate('settings','Test and calibrate switches');
   await panel('calibration','Switch test & calibration');
   await activate('calibration','Practice target');
   assert.match(await page.locator('#switch-report').textContent(),/1/);
   await activate('calibration','Back to settings');
   await activate('settings','Advanced accessibility');
   await panel('advanced','Display options');
   await activate('advanced','Speech options');
   await panel('advanced','Speech options');
   await activate('advanced','Enhanced voices');
   await panel('advanced','Enhanced voice downloads');
   await activate('advanced','Speech options');
   await activate('advanced','Display options');
   await activate('advanced','Scanning options');
   await panel('advanced','Advanced scanning');
   await activate('advanced','Back to settings');
   await activate('settings','Getting started');
   await panel('tutorial','Learn your switches');
   await activate('tutorial','Practise two switches');
   await panel('tutorial','Find the target');
   await activate('tutorial','Back to games');
   await activate('menu','About');
   await panel('support','');
   await activate('support','Back to games');
   for(const g of games){
    await activate('menu',[g.title,...gameGenres(g),gameCatalogueSummary(g)].join(' '));
    await panel('game-info',g.title);
    await activate('game-info','Back to games');
   }
   await activate('menu','Accessibility settings');
   await activate('settings','Parents, teachers and carers');
   await panel('support','Parents, teachers and carers');
   await activate('support','Manage profiles');
   await panel('support','');
   await activate('support','Back to parents, teachers and carers');
   // Exercise the first, asynchronous carers-module download rather than relying on localhost timing.
   await page.route(/\/carers\.js(?:\?.*)?$/,async route=>{await new Promise(r=>setTimeout(r,250));await route.continue()});
   await activate('support','Research');
   await page.locator('#support').getByRole('heading',{name:/^Research behind the hub(?: — \d+ of \d+)?$/}).waitFor();
   await panel('support','Research behind the hub');
   await activate('support','Play for its own sake');
   await page.locator('#support').getByRole('link',{name:/Open the source/}).waitFor();
   await activate('support','Back to list');
   await activate('support','Back to parents, teachers and carers');
   await activate('support','Back to settings');
   await activate('settings','Back to games');
   await panel('menu','Game selection');
  }finally{await page.context().close()}
 });
 await check('A03e: switch announcement and status semantics',async()=>{
  for(const ttsEnabled of [false,true]){
   const page=await open({ttsEnabled});
   try{
    const scan=page.locator('#scan-announcement'),status=page.locator('#status-announcement');
    assert.equal(await scan.getAttribute('aria-live'),'polite');
    assert.equal(await scan.getAttribute('aria-atomic'),'true');
    assert.equal(await status.getAttribute('aria-atomic'),'true');
    assert.equal(await status.getAttribute('role'),'status');
    for(let i=0;i<4;i++){
     await page.waitForTimeout(120);await page.keyboard.press('Space');
     const label=await scanned(page);
     assert.ok(label);
     assert.equal(await scan.textContent(),ttsEnabled?'':label);
    }
   }finally{await page.context().close()}
  }
 });
 await check('games leave no browser history to restart them',async()=>{
  const page=await open(),before=await page.evaluate(()=>history.length);
  await playAndExit(page);await page.waitForTimeout(200);await playAndExit(page);
  assert.equal(await page.evaluate(()=>history.length),before);
  assert.equal(await page.evaluate(()=>document.querySelector('#game').contentWindow.location.href),'about:blank');
  await page.context().close();
 });
 await check('catalogue changes keep a paused scan paused on the same choice',async()=>{
  manifestsDown=true;const page=await open({autoScan:true,autoInput:'dual',scanInterval:1000});
  // Use the saved two-switch setup; there is no input detection.
  await page.waitForFunction(()=>document.querySelector('.scanned')?.dataset.speech==='Start here');
  await page.keyboard.press('Space');
  assert.match(await statusText(page),/paused/);
  manifestsDown=false;
  await page.locator('#menu .comic-game[data-game=taxi]:not([data-unavailable])').waitFor();
  const held=async when=>{await page.waitForTimeout(1500);assert.equal(await scanned(page),'Start here',when);assert.match(await statusText(page),/paused|Offline/,when)};
  await held('after automatic retry');
  await page.context().setOffline(true);await held('after going offline');
  await page.context().setOffline(false);await held('after reconnecting');
  assert.ok(await page.locator('#menu .comic-game[data-game=taxi]:not([data-unavailable])').isVisible());
  await page.keyboard.press('Space');
  await page.waitForFunction(()=>document.querySelector('.scanned')?.dataset.speech==='Select profile');
  await page.context().close();
 });
 await check('failed saves are shown until saving works again',async()=>{
  const page=await open(),warning=page.locator('#save-warning');
  assert.equal(await warning.isVisible(),false);
  await page.evaluate(()=>{window.realSet=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw new DOMException('full','QuotaExceededError')}});
  const toggle=()=>page.evaluate(()=>window.NarbeScanManager.setAutoScan(!window.NarbeScanManager.getSettings().autoScan));
  await toggle();assert.ok(await warning.isVisible());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1&&[...document.querySelectorAll('#menu button')].every(b=>b.getBoundingClientRect().bottom<=innerHeight)),'Warning must not push choices off screen');
  await page.evaluate(()=>{Storage.prototype.setItem=window.realSet});
  await toggle();assert.equal(await warning.isVisible(),false);
  await page.context().close();
 });
 await check('a failed voice update keeps voices already downloaded',async()=>{
  const page=await open({},{serviceWorkers:'allow'});
  const result=await page.evaluate(async()=>{
   const install=async()=>{
    const registration=await navigator.serviceWorker.register('pico/cache-worker.js',{scope:'pico/'}),worker=registration.installing;
    while(worker.state!=='redundant'&&worker.state!=='activated')await new Promise(r=>setTimeout(r,50));
    return worker.state;
   };
   const first=await install(),emptyRemoved=!await caches.has('pico-experiment-v1');
   await (await caches.open('pico-experiment-v1')).put('pico/eleanor.bin',new Response('kept'));
   const second=await install(),kept=await (await (await caches.open('pico-experiment-v1')).match('pico/eleanor.bin'))?.text();
   return {first,emptyRemoved,second,kept};
  });
  assert.deepEqual(result,{first:'redundant',emptyRemoved:true,second:'redundant',kept:'kept'});
  await page.context().close();
 });
 await check('game titles fit their cards in short windows with larger text',async()=>{
  for(const [width,height] of [[853,480],[800,450],[640,480]]){
   const page=await open({largeText:true});await page.setViewportSize({width,height});await page.evaluate(()=>document.fonts.ready);
   const clipped=await page.evaluate(()=>[...document.querySelectorAll('#menu .comic-game')].filter(b=>{const card=b.getBoundingClientRect(),text=b.querySelector('strong').getBoundingClientRect();return text.top<card.top||text.bottom>card.bottom||text.right>card.right}).map(b=>b.dataset.game));
   assert.deepEqual(clipped,[],width+'x'+height);
   await page.context().close();
  }
 });
}finally{await browser.close();server.closeAllConnections();server.close()}
assert.equal(failures,0,failures+' switch safety checks failed');
