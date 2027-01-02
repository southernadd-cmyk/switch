import { showGamePage } from './catalogue-page.mjs';
import { chromium } from 'playwright';
import { readFile,mkdir } from 'node:fs/promises';
import { resolve,extname } from 'node:path';
import assert from 'node:assert/strict';
import { createGameplayVisualAudit } from './gameplay-visual-probe.mjs';
const visual=createGameplayVisualAudit('deadsignal');

// Route only the actual built Hub. Dead Signal's published entry page, receiver,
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
 // Software rendering is sufficient for input coverage; switch to the static
 // presentation using the game's own Display settings, not a seeded profile.
 await page.route('https://cdn.jsdelivr.net/**',r=>r.abort());
 await context.addInitScript(()=>{
  if(window===top&&!localStorage.getItem('switch-hub-v1'))
   localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:true,scanInterval:1000,ttsEnabled:false,enhancedSpeech:false,reducedMotion:true,parking:'off'}));
 });
 try{
  const response=await page.request.get(origin+'/deadsignal/hub.config.json',{maxRedirects:0,timeout:20000});
  assert.equal(response.status(),200,'published Dead Signal manifest');
  const manifest=await response.json();
  assert.equal(manifest.keyboardNavigation,1,'published native keyboard capability');
  assert.equal(manifest.profileSaves,1,'profile-scoped expedition saves');
  assert.equal(manifest.hubs.switch,true);
  assert.equal(manifest.standalone,true);
  await page.goto(origin+'/switch/?view=library');
  const hubButton=(selector,label)=>page.locator(selector+' button').filter({hasText:label,visible:true});
  const card=page.locator('#menu [data-game="deadsignal"][aria-description*="Open game information."]').filter({visible:true});
  const playButton=hubButton('#info-controls',/Play Dead Signal/i);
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
  await showGamePage(page,'deadsignal',more=>hubGo(more));
  await hubGo(card);
  assert.match(await page.locator('#info-content').innerText(),/Keyboard mode: navigate between controls and choose/i);
  await hubGo(playButton);
  let frame=await page.locator('#game').elementHandle().then(el=>el.contentFrame());
  assert.ok(frame,'real Dead Signal iframe');
  const launchPath=u=>u.origin===origin&&u.pathname.startsWith('/deadsignal/')&&/^[a-f0-9]{32}$/.test(u.searchParams.get('hubProfile')||'');
  await frame.waitForURL(u=>launchPath(u)&&u.searchParams.getAll('hubKeyboard').join(',')==='1',{timeout:30000});
  const profile=new URL(frame.url()).searchParams.get('hubProfile');
  const prefix='switch-hub-save-v1:'+profile+':deadsignal:';
  const saved=()=>page.evaluate(key=>localStorage.getItem(key),prefix+'expedition:current');
  const button=id=>frame.locator('button[data-id="'+id+'"]');
  const active=()=>frame.evaluate(()=>document.hasFocus()?document.activeElement?.dataset.id:null);
  const screenId=()=>frame.locator('#app').getAttribute('data-screen',{timeout:60000});
  const screen=id=>frame.waitForFunction(id=>document.querySelector('#app')?.dataset.screen===id,id,{timeout:60000});
  const encounter=()=>frame.waitForFunction(()=>document.querySelector('#app')?.dataset.screen?.startsWith('game-enc-'),null,{timeout:30000});
  const preferences=()=>frame.waitForFunction(()=>window.NarbeScanManager.getSettings().autoScan&&window.NarbeScanManager.getSettings().scanInterval===1000&&!window.NarbeVoiceManager.getSettings().ttsEnabled,null,{timeout:20000});
  async function focus(id){
   await button(id).waitFor({state:'visible',timeout:20000});
   for(let i=0;i<80;i++){
    if(await active()===id)return;
    await page.keyboard.press('Tab');
   }
   throw Error('Dead Signal Tab navigation did not reach '+id+' on '+await screenId());
  }
  async function go(id,key='Enter'){
   for(let i=0;i<8&&!await button(id).count();i++){
    await focus('__more');await page.keyboard.press('Enter');
   }
   await focus(id);await page.keyboard.press(key);
  }
  await screen('title');
  assert.equal(await frame.locator('html').getAttribute('data-keyboard-navigation'),'true');
  await preferences();
  await focus('title-new');await page.keyboard.press('Tab');assert.equal(await active(),'title-tutorial');
  await page.keyboard.press('Shift+Tab');assert.equal(await active(),'title-new');
  assert.equal(await button('title-new').evaluate(b=>b.matches(':focus-visible')&&parseFloat(getComputedStyle(b).outlineWidth)>=3),true,'visible native focus');
  await page.waitForTimeout(2300);assert.equal(await active(),'title-new','saved auto scan does not take over focus');
  assert.equal(await frame.locator('.is-scan-focus').count(),0);assert.equal(await button('__pausescan').count(),0);
  assert.equal(await saved(),null,'new actual profile has no expedition');

  await go('title-settings','Space');await screen('settings');
  for(const id of ['set-mode','set-g-controls','set-g-timing'])assert.equal(await button(id).count(),0);
  await go('set-g-display');await focus('set-text');
  const size=await button('set-text').innerText();
  const oldSize=Number(size.match(/(18|22|26)px/)?.[1]);
  assert.ok([18,22,26].includes(oldSize));
  await page.keyboard.down('Enter');await page.keyboard.down('Enter');await page.keyboard.up('Enter');
  assert.equal(await active(),'set-text');
  assert.match(await button('set-text').innerText(),new RegExp((oldSize===18?22:oldSize===22?26:18)+'px'));
  // Use the real player setting. It avoids reliance on a GPU and retains the
  // native choices/reader station; leave all game state unseeded.
  await focus('set-graphicsEnabled');
  if(/3D presentation: on/i.test(await button('set-graphicsEnabled').innerText()))await go('set-graphicsEnabled','Space');
  assert.match(await button('set-graphicsEnabled').innerText(),/3D presentation: off/i);
  await visual.capture(page,frame,'display-settings');
  await go('__back');assert.equal(await active(),'set-g-display');
  await go('set-back');await screen('title');assert.equal(await active(),'title-settings');
  await go('title-tutorial');await screen('practice');await go('prac-a','Space');
  await go('prac-title');await screen('title');assert.equal(await saved(),null,'tutorial did not create an expedition');

  await go('title-new');await screen('launch');
  await go('launch-diff');await go('__back');assert.equal(await active(),'launch-diff');
  // The full campaign has its own authored arrival encounter. The short
  // expedition provides the stable real bridge-to-Kestrel route for this audit.
  await go('launch-mode');await go('launch-m-slice');await go('launch-start');
  await screen('opening');await go('opening-skip');await screen('game-bridge');
  const initial=await saved();assert.ok(initial,'a real expedition was saved');
  await go('__reader-open');await go('__reader-close');assert.equal(await active(),'__reader-open');
  await go('br-nav');await screen('game-nav');
  await visual.capture(page,frame,'navigation');
  await go('back-main');await screen('game-bridge');assert.equal(await active(),'br-nav');
  await visual.capture(page,frame,'bridge');
  await page.screenshot({path:'hub-audit/deadsignal-keyboard-bridge.png'});
  await go('br-nav');await screen('game-nav');
  await go('nav-kestrel');await button('confirm-cancel').waitFor();
  assert.equal(await active(),'confirm-cancel','safe default confirmation focus');
  await visual.capture(page,frame,'jump-confirmation');
  await go('confirm-cancel','Space');assert.equal(await active(),'nav-kestrel');
  assert.equal(await saved(),initial,'cancelled jump changed no save');
  await go('nav-kestrel');await go('confirm-ok');await encounter();
  const jumped=await saved();assert.ok(jumped&&jumped!==initial,'committed jump updated expedition');
  await go('ch-sweep','Space');
  const afterChoice=await saved();assert.ok(afterChoice&&afterChoice!==jumped,'real encounter choice committed');
  const resumeScreen=await screenId();assert.match(resumeScreen,/^game-enc-/);
  await visual.capture(page,frame,'encounter');
  await page.screenshot({path:'hub-audit/deadsignal-keyboard-encounter.png'});

  async function leave(){
   await go('enc-more');await go('enc-pause');await screen('game-pause');
   if(!visual.has('pause'))await visual.capture(page,frame,'pause');
   const before=await saved();
   await focus('pa-abandon');await page.keyboard.down('Enter');await button('confirm-cancel').waitFor();
   assert.equal(await active(),'confirm-cancel');
   await page.keyboard.down('Enter');await page.keyboard.up('Enter');
   assert.equal(await button('confirm-cancel').isVisible(),true,'held Enter does not dismiss modal');
   await go('confirm-cancel','Space');assert.equal(await active(),'pa-abandon');
   assert.equal(await saved(),before,'cancelled abandonment preserves expedition');
   await go('pa-quit');await screen('title');
   const persisted=await saved();assert.ok(persisted,'save-and-return persisted expedition');
   await go('title-exit-hub');await go('confirm-ok','Space');
   await page.locator('#menu').waitFor({state:'visible',timeout:15000});
   assert.equal(await page.locator('#player').isVisible(),false);
   assert.equal(await card.evaluate(e=>e===document.activeElement),true,'game-owned exit restores Hub card focus');
   await page.waitForFunction(()=>document.querySelector('#game')?.contentWindow?.location.href==='about:blank',null,{timeout:15000});
   assert.equal(await card.evaluate(e=>e.classList.contains('scanned')),false,'native Hub remains scanner-free');
   return persisted;
  }
  const before=await leave();
  assert.equal(await page.evaluate(()=>localStorage.getItem('deadsignal.save.expedition.current')),null,'standalone save untouched');
  await page.screenshot({path:'hub-audit/deadsignal-keyboard-return.png'});
  await showGamePage(page,'deadsignal',more=>hubGo(more));
  await hubGo(card);await hubGo(playButton);
  frame=await page.locator('#game').elementHandle().then(el=>el.contentFrame());
  await frame.waitForURL(u=>launchPath(u)&&u.searchParams.getAll('hubKeyboard').join(',')==='1'&&u.searchParams.get('hubProfile')===profile,{timeout:30000});
  await screen('title');assert.equal(await frame.locator('html').getAttribute('data-keyboard-navigation'),'true');
  await go('title-continue','Space');await screen(resumeScreen);
  assert.equal(await saved(),before,'native relaunch restores exact encounter save');
  const second=await leave();

  // Reload disables the session-only keyboard mode without changing the
  // retained automatic scan preferences or the selected profile identity.
  await page.reload();await showGamePage(page,'deadsignal');await card.click();await playButton.click();
  frame=await page.locator('#game').elementHandle().then(el=>el.contentFrame());
  await frame.waitForURL(u=>launchPath(u)&&u.searchParams.get('hubProfile')===profile,{timeout:30000});
  await screen('title');assert.equal(new URL(frame.url()).searchParams.has('hubKeyboard'),false);
  assert.equal(await frame.locator('html').getAttribute('data-keyboard-navigation'),null);
  await preferences();
  await frame.evaluate(()=>window.focus());
  await frame.waitForFunction(()=>window.__deadsignal?.scanner.currentId==='title-continue',null,{timeout:20000});
  await frame.locator('body').press('Enter');await screen(resumeScreen);
  assert.equal(await saved(),second,'ordinary switch relaunch restores exact encounter save');
  await page.locator('#back').click();await page.locator('#menu').waitFor({state:'visible',timeout:15000});
  assert.deepEqual(errors,[],'no uncaught browser errors');
  await visual.finish();
  console.log('PASS real Hub → published Dead Signal: native launch, tutorial, reader, committed jump/encounter, cancel, game-owned exit, profile continuity and ordinary switch relaunch');
 }catch(e){await page.screenshot({path:'hub-audit/deadsignal-keyboard-failure.png'}).catch(()=>{});throw e}
 finally{await context.close()}
}finally{await browser.close()}
