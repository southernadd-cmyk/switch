import {portraitCatalogueLayout,publicEntries} from '../catalogue.js';
import {showGamePage} from './catalogue-page.mjs';
import {chromium,webkit,devices} from 'playwright';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve('site');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/taxi/'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><html lang="en"><title>Game fixture</title><button onclick="parent.postMessage({action:\'focusBackButton\'},location.origin)">Return to games</button></html>');return}
  if(!path.startsWith('/switch/'))throw Error('scope');
  const file=resolve(root,path.slice(8)||'index.html');
  if(!file.startsWith(root+'/'))throw Error('path');
  const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(data);
 }catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
await mkdir('hub-audit',{recursive:true});
const hub='http://127.0.0.1:'+server.address().port+'/switch/?view=library';

async function auditCataloguePaging(browser,device){
 const page=await browser.newPage({...device,viewport:{width:390,height:620},serviceWorkers:'block'});
 try{
  // Seven games on a short phone: two cards per page, with a single final card.
  await page.route('**/catalogue-index.json',r=>r.fulfill({json:[{id:'fixture-alpha',path:'/fixture-alpha/'},{id:'fixture-zulu',path:'/fixture-zulu/'}]}));
  await page.route('**/fixture-*/hub.config.json',r=>{
   const id=new URL(r.request().url()).pathname.split('/')[1];
   return r.fulfill({json:{schemaVersion:1,id,hubs:{switch:true,benny:false},standalone:true,title:id,description:'Paging test fixture',version:'1',launchPath:'./'}});
  });
  await page.addInitScript(()=>localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:true,scanInterval:1000,ttsEnabled:false})));
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now()+1000));
  await page.goto(hub);
  const more=page.locator('#menu .comic-more'),previous=page.locator('#menu .comic-prev');
  await more.waitFor();
  await page.evaluate(()=>document.fonts.ready);
  const scanned=page.locator('#menu .scanned'),cards=page.locator('#menu .comic-game');
  const game=()=>scanned.getAttribute('data-game');
  const status=page.locator('#status');
  const tick=()=>page.clock.runFor(1000);
  const seek=async selector=>{
   for(let step=0;step<20;step++){
    if(await scanned.and(selector).count())return;
    await tick();
   }
   assert.fail('The scan did not reach '+selector);
  };
  const outlineVisible=()=>scanned.evaluate(b=>{
   const r=b.getBoundingClientRect(),s=getComputedStyle(b),p=parseFloat(s.outlineWidth)+parseFloat(s.outlineOffset);
   return s.outlineStyle==='solid'&&r.left-p>=0&&r.top-p>=0&&r.right+p<=innerWidth&&r.bottom+p<=innerHeight;
  });
  assert.equal(await cards.count(),2);
  const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.documentElement.scrollHeight<=innerHeight+1);
  assert.ok(await fits(),'The first page fits without scrolling');
  const pageOneFirst=await cards.first().getAttribute('data-game');
  await seek(more);
  assert.ok(await outlineVisible(),'More games and its full outline are visible on a narrow screen');
  await page.keyboard.press('Enter');
  assert.equal(await status.innerText(),'Page 2 of 4');
  assert.equal(await scanned.count(),0,'Remain neutral during the page announcement');
  const pageTwoFirst=await cards.first().getAttribute('data-game');
  assert.notEqual(pageTwoFirst,pageOneFirst);
  assert.ok(await fits(),'The extra Previous button fits too');
  await tick();
  assert.equal(await game(),pageTwoFirst,'More games starts auto-scan on the first new card');
  assert.ok(await outlineVisible(),'The first new card and its full outline are visible');
  await tick();
  assert.equal(await game(),await cards.nth(1).getAttribute('data-game'),'The next tick continues to the next card');
  await seek(more);
  for(const label of ['Achievements','Accessibility settings','About','Home']){await tick();assert.equal(await scanned.getAttribute('data-speech'),label,'Player tools follow the library in scan order');}
  await tick();
  assert.equal(await scanned.count(),0,'The full scan still wraps through neutral');
  await tick();
  assert.equal(await scanned.getAttribute('data-speech'),'Start here','The next full scan still includes Hub navigation');
  await seek(previous);
  await page.keyboard.press('Enter');
  await tick();
  assert.equal(await game(),pageOneFirst,'Previous games also starts at the first card');
  await seek(more);
  await page.keyboard.press('Enter');await tick();
  for(let number=3;number<=4;number++){
   await seek(more);
   await page.keyboard.press('Enter');await tick();
   assert.ok(await outlineVisible(),'Every page starts with a visible choice');
   assert.ok(await fits(),'The rest of the catalogue fits too');
  }
  await seek(more);
  await page.keyboard.press('Enter');await tick();
  assert.equal(await game(),pageOneFirst,'Back to first page returning to page one starts on its first card');
  await page.keyboard.press('Enter');
  assert.ok(await page.locator('#game-info').isVisible(),'Select opens the highlighted card');

  await page.getByRole('button',{name:'Back to games',exact:true}).click();
  await page.evaluate(()=>window.NarbeScanManager.setAutoScan(false));
  await more.click();
  await tick();
  assert.equal(await game(),pageTwoFirst,'Manual scanning also starts on the first card of the new page');
  await page.keyboard.press('Space');
  assert.equal(await game(),await cards.nth(1).getAttribute('data-game'),'The next manual press moves on from that card');
 }finally{await page.close()}
}

// Model the full current library, including longer real title/genre labels
// and recent history (which adds a fourth navigation stop).
async function auditFullPortraitLibrary(browser,device){
 const extras=[
  ['bass','Beneath a Steel Sky'],['broom','Broom, Stop!'],['football-manager','Football Manager 1990'],
  ['headswap','Headswap'],['hell-descent','Hell Descent'],['ink-ember','Ink & Ember'],
  ['swamp-gate','The Swamp Gate'],['scree','Scree!']
 ].map(([id,title])=>({id,title,path:'/'+id+'/'}));
 const entries=publicEntries(extras,null,hub);
 assert.equal(entries.length,21);
 const titles=new Map(extras.map(e=>[e.id,e.title]));
 titles.set('merlin','Merlin’s Greatest Battle');titles.set('unremembered','SCP: Unremembered');
 const records=new Map(entries.map(e=>[e.manifest,{schemaVersion:1,id:e.id,hubs:{switch:true,benny:false},standalone:true,title:titles.get(e.id)||e.title,description:'Play at your own pace.',version:'1',launchPath:'./'}]));
 for(const [width,height,largeText,expected] of [[360,550,false,2],[390,620,false,2],[390,740,false,3],[320,720,true,2],[390,650,true,2],[390,844,true,3]]){
  const page=await browser.newPage({...device,viewport:{width,height},serviceWorkers:'block'});
  try{
   await page.route('**/catalogue-snapshot.json',r=>r.fulfill({status:404,body:''}));
   await page.route('**/catalogue-index.json',r=>r.fulfill({json:extras}));
   await page.route('**/hub.config.json',r=>{const record=records.get(new URL(r.request().url()).pathname);return record?r.fulfill({json:record}):r.fulfill({status:404,body:''})});
   await page.addInitScript(big=>{
    localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:false,ttsEnabled:false,largeText:big}));
    localStorage.setItem('switch-hub-recent-v1',JSON.stringify([['taxi'],[],[],[]]));
   },largeText);
   await page.goto(hub);
   await page.waitForFunction(()=>document.querySelector('.library-count')?.textContent.includes('21 games'));
   await page.evaluate(()=>document.fonts.ready);
   const cards=page.locator('#menu .comic-game'),more=page.locator('#menu .comic-more'),seen=new Set();
   assert.equal(await cards.count(),expected);
   if(await page.locator('#menu .comic-cards').getAttribute('data-hide-genres')==='true'){
    assert.equal(await cards.locator('.genre-tag').count(),0,'Compact cards omit the hidden visual label');
    assert.match(await cards.first().getAttribute('aria-description'),/^Genres: .*\. Open game information\.$/,'Keep genre information available to assistive technology');
   }
   const pages=Math.ceil(entries.length/expected);
   for(let n=1;n<=pages;n++){
    assert.match(await page.locator('.library-count').innerText(),new RegExp('Page '+n+' of '+pages+'$'));
    const geometry=await page.evaluate(()=>({
     width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,
     clipped:[...document.querySelectorAll('#menu button')].filter(b=>b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1||b.getBoundingClientRect().bottom>innerHeight+1).map(b=>b.innerText)
    }));
    assert.ok(geometry.scrollWidth<=geometry.width+1&&geometry.scrollHeight<=geometry.height+1&&!geometry.clipped.length,JSON.stringify({width,height,largeText,n,geometry}));
    for(const id of await cards.evaluateAll(bs=>bs.map(b=>b.dataset.game))){assert.ok(!seen.has(id),'No duplicate game between pages');seen.add(id)}
    if(n<pages)await more.click();
   }
   assert.equal(seen.size,21);
   await more.click();assert.match(await page.locator('.library-count').innerText(),/Page 1 of /);
   await cards.first().click();assert.ok(await page.locator('#game-info').isVisible(),'Compact entry still opens full game information');
  }finally{await page.close()}
 }
}

const results=[];
try{
 for(const [name,engine,device] of [['Android Chromium',chromium,devices['Pixel 7']],['iOS WebKit',webkit,devices['iPhone 13']]]){
  const browser=await engine.launch();
  try{
   const page=await browser.newPage({...device});
   await page.addInitScript(()=>{if(window===top&&!localStorage.getItem('switch-hub-v1'))localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:false,ttsEnabled:false}))});
   await page.goto(hub);
   const portrait=await page.evaluate(()=>({width:innerWidth,height:innerHeight}));
   await page.waitForFunction(count=>document.querySelectorAll('#menu .comic-game').length===count,portraitCatalogueLayout(portrait.width,portrait.height).capacity);
   // Native focus may come from a keyboard or platform access service;
   // this test simulates the DOM consequences, not the OS scanner itself.
   const settings=page.locator('#menu button').filter({hasText:'Accessibility settings'});
   await settings.focus();await page.keyboard.press('Enter');
   assert.ok(await page.locator('#settings').isVisible(),'Focused native button must activate');
   await page.locator('#settings button').filter({hasText:'Back to games'}).tap();
   await page.evaluate(()=>document.activeElement?.blur());
   await page.waitForTimeout(150);
   await page.keyboard.press('Space');
   assert.equal(await page.locator('#menu .scanned').getAttribute('data-speech'),'Start here');
   await page.keyboard.press('Enter');
   assert.ok(await page.locator('#tutorial').isVisible(),'HID scan opens the same tutorial from Home');
   await page.locator('#tutorial-controls button').filter({hasText:'Back to games'}).tap();
   await showGamePage(page,'taxi',b=>b.tap());
   await page.locator('#menu .comic-game[data-game=taxi]:not([data-unavailable])').tap();
   await page.locator('#info-controls button').first().tap();
   assert.ok(await page.locator('#player').isVisible());
   await page.frameLocator('#game').getByRole('button',{name:'Return to games'}).tap();
   await page.locator('#menu').waitFor({state:'visible'});
   assert.equal(await page.locator('#menu .comic-game[data-game=taxi]:not([data-unavailable])').evaluate(b=>b.classList.contains('scanned')&&document.activeElement===b),true);
   const initial=page.viewportSize(),portraitCount=await page.locator('#menu .comic-game').count();
   await page.setViewportSize({width:844,height:390});
   // This short landscape has three game slots and a paging control. Taxi
   // belongs to the two-card final page, so wait for that page rather than
   // assuming that every page is full.
   await page.waitForFunction(()=>innerWidth>600&&document.querySelector('.comic-cards')?.dataset.capacity==='4'&&document.querySelector('#menu .comic-game[data-game="taxi"]'));
   assert.equal(await page.locator('#menu .comic-game').count(),2);
   assert.ok(await page.evaluate(()=>document.querySelector('#menu .comic-game.scanned')===document.activeElement&&document.activeElement?.dataset.game==='taxi'),'Landscape rotation preserves the returning game');
   await page.setViewportSize(initial);
   // WebKit can retain the focused landscape card until the media-query change
   // fires. Wait for the portrait cards first, then test focus and fit separately.
   await page.waitForFunction(count=>innerWidth<=600&&document.querySelectorAll('#menu .comic-game').length===count,portraitCount);
   assert.ok(await page.evaluate(()=>document.querySelector('#menu .comic-game.scanned')===document.activeElement&&document.activeElement?.dataset.game==='taxi'),'Rotation must preserve focus and scan on the returning game');
   const layout=await page.evaluate(()=>({width:innerWidth,height:innerHeight,scrollHeight:document.documentElement.scrollHeight}));
   assert.ok(layout.scrollHeight<=layout.height+1,'A returning player still fits in portrait: '+JSON.stringify(layout));
   await page.screenshot({path:'hub-audit/mobile-'+(engine===webkit?'webkit':'chromium')+'.png',fullPage:true});
   await auditCataloguePaging(browser,device);
   await auditFullPortraitLibrary(browser,device);
   results.push({name,passed:true});
  }catch(e){results.push({name,passed:false,error:e.stack||String(e)});}
  finally{await browser.close()}
 }
}finally{server.close();await writeFile('hub-audit/mobile-access-report.json',JSON.stringify({scope:'Mobile browser emulation, not physical OS Switch Control or actual game gameplay',results},null,2))}
assert.ok(results.length===2&&results.every(r=>r.passed),JSON.stringify(results));
