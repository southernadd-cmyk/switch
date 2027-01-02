import { showGamePage } from './catalogue-page.mjs';
import { chromium } from 'playwright';
import { readFile,mkdir } from 'node:fs/promises';
import { resolve,extname } from 'node:path';
import assert from 'node:assert/strict';
import { createGameplayVisualAudit } from './gameplay-visual-probe.mjs';
const visual=createGameplayVisualAudit('merlin');

// Route only the actual built Hub. Merlin's published entry page, receiver,
// manifest, rules, storage and art are real; the game is never seeded.
const origin='https://southernadd-cmyk.github.io',root=resolve('site');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
await mkdir('hub-audit',{recursive:true});
const browser=await chromium.launch({args:['--disable-webgl']});
try{
 const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce',serviceWorkers:'block'});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route(origin+'/switch/**',async route=>{
  const u=new URL(route.request().url());
  const file=resolve(root,'.'+(u.pathname==='/switch/'?'/index.html':u.pathname.slice('/switch'.length)));
  try{
   if(!file.startsWith(root+'/'))throw Error('invalid path');
   await route.fulfill({status:200,contentType:types[extname(file)]||'application/octet-stream',body:await readFile(file)});
  }catch{await route.fulfill({status:404,body:''})}
 });
 // Match the verified game Canvas-fallback journey, independent of GPU/CDN
 // availability. Existing Hub integration also retains the visual tests.
 await page.route('https://cdn.jsdelivr.net/**',r=>r.abort());
 await context.addInitScript(()=>{
  if(window===top&&!localStorage.getItem('switch-hub-v1'))
   localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:true,scanInterval:1000,ttsEnabled:false,enhancedSpeech:false,reducedMotion:true,parking:'off'}));
 });
 try{
  const response=await page.request.get(origin+'/merlin/hub.config.json',{maxRedirects:0,timeout:20000});
  assert.equal(response.status(),200,'published Merlin manifest');
  const manifest=await response.json();
  assert.equal(manifest.keyboardNavigation,1,'published native keyboard capability');
  assert.equal(manifest.profileSaves,1,'profile-scoped saved battle');
  await page.goto(origin+'/switch/?view=library');
  const hubButton=(selector,label)=>page.locator(selector+' button').filter({hasText:label,visible:true});
  const card=page.locator('#menu [data-game="merlin"][aria-description*="Open game information."]').filter({visible:true});
  const playButton=hubButton('#info-controls',/Play MERLIN/i);
  await hubButton('#menu','Accessibility settings').click();
  await hubButton('#settings','Advanced accessibility').click();
  await hubButton('#advanced-controls','Scanning options').click();
  await hubButton('#advanced-controls','Keyboard navigation: Off').click();
  assert.ok(await hubButton('#advanced-controls','Keyboard navigation: On').isVisible());
  async function hubGo(locator,key='Enter'){
   await locator.waitFor({state:'visible',timeout:20000});
   for(let n=0;n<80;n++){
    if(await locator.evaluate(e=>e===document.activeElement)){await page.keyboard.press(key);return}
    await page.keyboard.press('Tab');
   }
   throw Error('Hub Tab navigation did not reach '+await locator.innerText());
  }
  await hubGo(hubButton('#advanced-controls','Back to settings'));
  await hubGo(hubButton('#settings','Back to games'),'Space');
  await showGamePage(page,'merlin',more=>hubGo(more));
  await hubGo(card);
  assert.match(await page.locator('#info-content').innerText(),/Keyboard mode: navigate between controls and choose/i);
  await hubGo(playButton);
  let frame=await page.locator('#game').elementHandle().then(el=>el.contentFrame());
  assert.ok(frame,'real Merlin iframe');
  await frame.waitForURL(u=>u.origin===origin&&u.pathname.startsWith('/merlin/')&&u.searchParams.getAll('hubKeyboard').join(',')==='1'&&/^[a-f0-9]{32}$/.test(u.searchParams.get('hubProfile')||''),{timeout:30000});
  await frame.locator('#choices button[data-id=new]').waitFor({timeout:60000});
  const profile=new URL(frame.url()).searchParams.get('hubProfile');
  const saveKey='switch-hub-save-v1:'+profile+':merlin:battle';
  const saved=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)||'null'),saveKey);
  const button=id=>frame.locator('#choices button[data-id="'+id+'"]');
  const active=()=>frame.evaluate(()=>document.hasFocus()?document.activeElement?.dataset.id:null);
  const title=t=>frame.waitForFunction(t=>document.querySelector('#title')?.textContent.includes(t),t);
  async function focus(id){
   await button(id).waitFor({state:'visible',timeout:20000});
   for(let i=0;i<100;i++){if(await active()===id)return;await page.keyboard.press('Tab')}
   throw Error('Merlin Tab navigation did not reach '+id+' on '+await frame.locator('#title').innerText());
  }
  async function go(id,key='Enter'){await focus(id);await page.keyboard.press(key)}
  async function first(prefix){const id=await frame.locator('#choices button[data-id^="'+prefix+'"]').first().getAttribute('data-id');await go(id);return id}
  async function chooseSquare(){
   if(await frame.locator('#choices button[data-id^="row-"]').count())await first('row-');
   return first('square-');
  }
  await title('The ancient clearing');await focus('new');
  assert.equal(await frame.locator('#game').getAttribute('data-keyboard-navigation'),'true');
  assert.equal(await frame.locator('#scan-status').isVisible(),false);
  await frame.waitForFunction(()=>window.NarbeScanManager.getSettings().autoScan&&window.NarbeScanManager.getSettings().scanInterval===1000&&!window.NarbeVoiceManager.getSettings().ttsEnabled,null,{timeout:20000});
  await page.keyboard.press('Tab');assert.equal(await active(),'how');
  await page.keyboard.press('Shift+Tab');assert.equal(await active(),'new');
  assert.equal(await button('new').evaluate(b=>b.matches(':focus-visible')&&parseFloat(getComputedStyle(b).outlineWidth)>=3),true,'native focus is visible');
  await page.waitForTimeout(2300);
  assert.equal(await active(),'new','saved auto scan does not take over native focus');
  assert.equal(await frame.locator('#choices button.scan').count(),0);

  await go('settings','Space');await title('Settings');
  for(let i=0;i<5;i++){
   assert.equal(await frame.locator('[data-id="auto"],[data-id="speed"],[data-id="sensitivity"]').count(),0);
   await go('page');
  }
  await go('back');assert.equal(await active(),'settings');
  await go('how');await go('practice','Space');await title('Tutorial 1/5');
  await go('next');await go('cast');await title('Summon Giant Rat');
  assert.equal(await frame.locator('#board-controls').isVisible(),false,'virtual switch-only board controls are not exposed');
  let cell=await chooseSquare();await title('Summon here?');
  await visual.capture(page,frame,'tutorial-confirmation');
  await go('cancel');assert.equal(await active(),cell,'cancel restores the actual square');await go(cell);await go('yes','Space');await title('Tutorial 3/5');
  await go('move');await chooseSquare();await go('yes');await title('Tutorial 4/5');
  await go('attack');await chooseSquare();await go('yes');await title('Tutorial 5/5');await go('done');
  assert.equal(await saved(),null,'practice never creates a real battle');

  await go('new');await title('Prepare for battle');
  await focus('level');const level=await button('level').innerText();
  await page.keyboard.down('Enter');await page.keyboard.down('Enter');await page.keyboard.up('Enter');
  assert.equal(await active(),'level','setup redraw keeps focus');
  assert.equal(await button('level').innerText(),'Computer level: '+(Number(level.split(': ')[1])%8+1),'held key activates once');
  await go('start');await title('Choose a spell');const initial=await saved();assert.ok(initial?.players?.length>=2,'real new battle');
  await visual.capture(page,frame,'spell-selection');
  await go('board');await title('Inspect battlefield');await go('board-page');
  const row=await first('row-');await title('row');await go('board-page');
  cell=await first('square-');await title('Square information');
  await visual.capture(page,frame,'square-information');
  await go('back');assert.equal(await active(),cell,'inspection Back restores square on the correct page');
  await go('back');assert.equal(await active(),row,'Back to rows restores correct row and page');
  await page.screenshot({path:'hub-audit/merlin-keyboard-board.png'});
  await go('back');await title('Choose a spell');assert.deepEqual(await saved(),initial,'inspection changes no battle state');

  // Real unseeded rival casting and movement. Pause stops automatic events,
  // and the player can advance one event at a time by ordinary keyboard.
  await go('skip');await go('yes');await go('pause','Space');await button('next').waitFor();
  await visual.capture(page,frame,'rival-pause');
  const paused=await saved();await page.waitForTimeout(2400);
  assert.deepEqual(await saved(),paused,'rivals frozen while paused');
  for(let i=0;i<100;i++){
   if((await frame.locator('#title').innerText()).includes('Move and fight'))break;
   await go('next');
  }
  await title('Move and fight');const movedPhase=await saved();
  assert.equal(movedPhase.phase,'move','completed genuine rival casting');
  await go('army');await chooseSquare();await go('back');await go('back');await title('Move and fight');
  assert.deepEqual(await saved(),movedPhase,'unit inspection changes no battle state');
  await visual.capture(page,frame,'movement');
  await page.screenshot({path:'hub-audit/merlin-keyboard-battle.png'});

  async function leave(){
   await go('pause');await title('Paused');
   const before=await saved();await page.waitForTimeout(500);assert.deepEqual(await saved(),before);
   await go('exit');await go('yes','Space');
   await page.locator('#menu').waitFor({state:'visible',timeout:15000});
   assert.equal(await page.locator('#player').isVisible(),false);
   assert.equal(await card.evaluate(e=>e===document.activeElement),true,'game-owned exit restores original Hub card focus');
   assert.equal(await page.locator('#game').evaluate(e=>e.contentWindow.location.href),'about:blank','game frame disposed');
   assert.equal(await card.evaluate(e=>e.classList.contains('scanned')),false,'native Hub remains scanner-free');
   return before;
  }
  const before=await leave();
  assert.equal(await page.evaluate(()=>localStorage.getItem('merlin-battle-v1')),null,'standalone save untouched');
  await page.screenshot({path:'hub-audit/merlin-keyboard-return.png'});
  // Reopen through the real Hub player, not by assigning the iframe URL.
  await showGamePage(page,'merlin',more=>hubGo(more));
  await hubGo(card);await hubGo(playButton);
  frame=await page.locator('#game').elementHandle().then(el=>el.contentFrame());
  await frame.waitForURL(u=>u.origin===origin&&u.pathname.startsWith('/merlin/')&&u.searchParams.get('hubKeyboard')==='1'&&u.searchParams.get('hubProfile')===profile,{timeout:30000});
  await button('continue').waitFor({timeout:60000});
  assert.equal(await frame.locator('#game').getAttribute('data-keyboard-navigation'),'true');
  await go('continue','Space');await title('Move and fight');assert.deepEqual(await saved(),before,'native relaunch restores actual battle');
  await leave();

  // Reload returns to ordinary switch scanning without changing preferences
  // or creating a different save identity. Use the actual scanner to continue.
  await page.reload();await showGamePage(page,'merlin');await card.click();await playButton.click();
  frame=await page.locator('#game').elementHandle().then(el=>el.contentFrame());
  await frame.waitForURL(u=>u.origin===origin&&u.pathname.startsWith('/merlin/')&&u.searchParams.get('hubProfile')===profile,{timeout:30000});
  await button('continue').waitFor({timeout:60000});
  assert.equal(new URL(frame.url()).searchParams.has('hubKeyboard'),false);
  assert.equal(await frame.locator('#game').getAttribute('data-keyboard-navigation'),null);
  await frame.waitForFunction(()=>window.NarbeScanManager.getSettings().autoScan&&window.NarbeScanManager.getSettings().scanInterval===1000&&!window.NarbeVoiceManager.getSettings().ttsEnabled,null,{timeout:20000});
  if(await frame.locator('#game').getAttribute('data-choice-selected')==='parked')await frame.locator('body').press('Enter');
  await frame.waitForFunction(()=>document.querySelector('#game').dataset.choiceSelected==='continue',null,{timeout:15000});
  await frame.locator('body').press('Enter');await title('Move and fight');
  assert.deepEqual(await saved(),before,'ordinary switch relaunch restores exact battle');
  await page.locator('#back').click();await page.locator('#menu').waitFor({state:'visible',timeout:15000});
  assert.deepEqual(errors,[],'no uncaught page errors');
  await visual.finish();
  console.log('PASS real Hub → published Merlin: native launch, tutorial, paged board, cancellation, real battle, rival pause, game-owned exit, profile continuity and switch relaunch');
 }catch(e){await page.screenshot({path:'hub-audit/merlin-keyboard-failure.png'}).catch(()=>{});throw e}
 finally{await context.close()}
}finally{await browser.close()}
