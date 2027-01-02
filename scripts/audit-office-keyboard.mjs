import { chromium } from 'playwright';
import { readFile,mkdir } from 'node:fs/promises';
import { resolve,extname } from 'node:path';
import assert from 'node:assert/strict';
import { createGameplayVisualAudit } from './gameplay-visual-probe.mjs';
const visual=createGameplayVisualAudit('office');

// Use the actual Hub build under test and the published The Office Switch Edition on
// the same origin. No synthetic host, manifest, buttons or game state.
const origin='https://southernadd-cmyk.github.io',root=resolve('site');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
await mkdir('hub-audit',{recursive:true});
const browser=await chromium.launch({args:['--disable-webgl']});
try{
 const context=await browser.newContext({viewport:{width:1280,height:720},reducedMotion:'reduce',serviceWorkers:'block'});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 // The same built-Hub/live-game route as audit-integration.mjs.
 await page.route(origin+'/switch/**',async route=>{
  const u=new URL(route.request().url());
  const file=resolve(root,'.'+(u.pathname==='/switch/'?'/index.html':u.pathname.slice('/switch'.length)));
  try{
   if(!file.startsWith(root+'/'))throw Error('invalid path');
   await route.fulfill({status:200,contentType:types[extname(file)]||'application/octet-stream',body:await readFile(file)});
  }catch{await route.fulfill({status:404,body:''})}
 });
 // Auto scan remains the player's saved preference; only this Hub session
 // opts in to native keyboard navigation. No game progress is seeded.
 await context.addInitScript(()=>{
  if(window===top&&!localStorage.getItem('switch-hub-v1'))
   localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:true,scanInterval:1000,ttsEnabled:false,enhancedSpeech:false}));
 });
 try{
  const response=await page.request.get(origin+'/wrestler/switch/hub.config.json',{maxRedirects:0,timeout:20000});
  assert.equal(response.status(),200,'published Office manifest');
  assert.equal((await response.json()).keyboardNavigation,1,'published native keyboard capability');
  await page.goto(origin+'/switch/?view=library');
  const hubButton=(selector,label)=>page.locator(selector+' button').filter({hasText:label,visible:true});
  const card=page.locator('#menu [data-game="office"][aria-description*="Open game information."]').filter({visible:true});
  await hubButton('#menu','Accessibility settings').click();
  await hubButton('#settings','Advanced accessibility').click();
  await hubButton('#advanced-controls','Scanning options').click();
  await hubButton('#advanced-controls','Keyboard navigation: Off').click();
  assert.ok(await hubButton('#advanced-controls','Keyboard navigation: On').isVisible());

  async function hubGo(locator,key='Enter'){
   await locator.waitFor({state:'visible',timeout:20000});
   for(let n=0;n<50;n++){
    if(await locator.evaluate(e=>e===document.activeElement)){await page.keyboard.press(key);return}
    await page.keyboard.press('Tab');
   }
   throw Error('Hub Tab navigation did not reach '+await locator.innerText());
  }

  await hubGo(hubButton('#advanced-controls','Back to settings'));
  await hubGo(hubButton('#settings','Back to games'),'Space');
  await hubGo(hubButton('#menu','Browse by genre'));
  await hubGo(hubButton('#genre-controls','All games'));
  for(let i=0;i<5&&!(await card.isVisible().catch(()=>false));i++)await hubGo(hubButton('#menu','More games'));
  await hubGo(card);
  assert.match(await page.locator('#info-content').innerText(),/Keyboard mode: navigate between controls and choose/i);
  await hubGo(hubButton('#info-controls','Play The Office'));
  let frame=await page.locator('#game').elementHandle().then(el=>el.contentFrame());
  assert.ok(frame,'real game iframe');
  await frame.waitForURL(u=>u.origin===origin&&u.pathname.startsWith('/wrestler/switch/')&&u.searchParams.getAll('hubKeyboard').join(',')==='1'&&/^[a-f0-9]{32}$/.test(u.searchParams.get('hubProfile')||''),{timeout:30000});
  await frame.locator('#choices button[data-choice=new]').waitFor({timeout:60000});
  assert.equal(await frame.evaluate(()=>window.officeKeyboardNavigation),true);
  assert.equal(await frame.locator('#parkStatus').isVisible(),false,'old scan status hidden');
  assert.equal(await frame.locator('#choices button.scan').count(),0,'no scanned choice in keyboard mode');
  await frame.waitForFunction(()=>window.NarbeScanManager.getSettings().autoScan&&window.NarbeScanManager.getSettings().scanInterval===1000&&!window.NarbeVoiceManager.getSettings().ttsEnabled,null,{timeout:20000});
  const profile=new URL(frame.url()).searchParams.get('hubProfile');
  const saveKey='switch-hub-save-v1:'+profile+':office:the-office-switch-v22';

  const choice=id=>frame.locator('#choices button[data-choice="'+id+'"]');
  const title=t=>frame.waitForFunction(t=>document.querySelector('#heading')?.textContent===t,t);
  const active=()=>frame.evaluate(()=>document.hasFocus()?document.activeElement?.dataset.choice:null);
  async function focus(id){
   await choice(id).waitFor({state:'visible',timeout:20000});
   for(let i=0;i<100;i++){
    if(await active()===id)return;
    await page.keyboard.press('Tab');
   }
   throw Error('Office Tab navigation did not reach '+id+' on '+await frame.locator('#heading').innerText());
  }
  async function go(id,key='Enter'){await focus(id);await page.keyboard.press(key);}
  await title('Main menu');
  await focus('new');
  await page.keyboard.press('Tab');assert.equal(await active(),'help');
  await page.keyboard.press('Shift+Tab');assert.equal(await active(),'new');
  assert.equal(await choice('new').evaluate(e=>e.matches(':focus-visible')&&parseFloat(getComputedStyle(e).outlineWidth)>=3),true,'visible native keyboard focus');
  await page.waitForTimeout(2300);
  assert.equal(await active(),'new','saved auto scan does not advance native focus');
  assert.equal(await frame.locator('#choices button.scan').count(),0);

  await go('settings','Space');await title('Settings');
  assert.equal(await choice('auto').count(),0);
  assert.equal(await choice('speed').count(),0);
  assert.equal(await frame.evaluate(()=>window.NarbeScanManager.getSettings().autoScan),true);
  // Hold Enter across a genuine settings redraw. Only one activation.
  await focus('picture');
  assert.match(await choice('picture').innerText(),/BETA-VISION: On/);
  await page.keyboard.down('Enter');await page.keyboard.down('Enter');await page.keyboard.up('Enter');
  assert.match(await choice('picture').innerText(),/BETA-VISION: Off/);
  assert.equal(await active(),'picture','settings redraw keeps focus');
  await visual.capture(page,frame,'settings');
  await go('back');await title('Main menu');
  assert.equal(await active(),'settings','Back restores the originating action');

  await go('help');await title('How to play');
  await go('controls','Space');await title('Keyboard controls');
  await go('back');await title('How to play');
  assert.equal(await active(),'controls','help Back restores focus');
  await go('back');await title('Main menu');

  // A new career and a genuine signing through the normal career/UI flow.
  // No fixture career, simulated result or direct engine action is inserted.
  await go('new');await title('You run a wrestling business');
  await go('skip','Space');await title('Meet the new boss');
  await go('relaxed');
  assert.equal(await frame.evaluate(()=>window.OfficeGame.hasSave()&&window.OfficeGame.S.switchDifficulty==='relaxed'),true);
  const initial=await frame.evaluate(()=>({seed:window.OfficeGame.S.careerSeed,cash:window.OfficeGame.S.cash}));
  await go('office');await title('Your desk');
  await visual.capture(page,frame,'career-desk');
  await go('stable');await title('Your stable');
  await go('scout');await title('Find talent');
  // Read the current free-agent data only to choose an affordable division.
  const division=await frame.evaluate(()=>{
   const G=window.OfficeGame,D=window.OfficeData;
   return D.DIVISION_ORDER.find(div=>G.S.free.some(w=>D.divisionOf(w)===div&&G.signingForecast(w.id)?.affordable));
  });
  assert.ok(division,'affordable division');
  await go(division);await title('Free agents');
  await visual.capture(page,frame,'free-agents');
  let recruit;
  for(let i=0;i<40;i++){
   recruit=await frame.evaluate(()=>{
    const G=window.OfficeGame;
    const id=Array.from(document.querySelectorAll('#choices button')).map(b=>b.dataset.choice).find(id=>G.S.free.some(w=>w.id===id)&&G.signingForecast(id)?.affordable);
    const worker=G.S.free.find(w=>w.id===id);
    return worker?{id:worker.id,name:worker.name,fee:worker.fee}:null;
   });
   if(recruit)break;
   await go('next');
  }
  assert.ok(recruit,'affordable visible recruit');
  await go(recruit.id);await title(recruit.name);
  await go('sign','Space');await title('Sign '+recruit.name+'?');
  await visual.capture(page,frame,'sign-confirmation');
  await go('cancel');await title(recruit.name);
  assert.equal(await frame.evaluate(()=>window.OfficeGame.S.roster.length),0,'cancel never signs a wrestler');
  assert.equal(await active(),'sign','cancel restores signing focus');
  await go('sign');await title('Sign '+recruit.name+'?');
  await go('confirm','Space');
  const signed=await frame.evaluate(()=>({seed:window.OfficeGame.S.careerSeed,cash:window.OfficeGame.S.cash,ids:window.OfficeGame.S.roster.map(w=>w.id)}));
  assert.deepEqual(signed,{seed:initial.seed,cash:initial.cash-recruit.fee,ids:[recruit.id]},'real career contract and fee');
  assert.ok(await page.evaluate(key=>localStorage.getItem(key)!==null,saveKey),'profile-scoped career persisted');
  assert.equal(await page.evaluate(()=>localStorage.getItem('the-office-switch-v22')),null,'no standalone career overwritten');
  await visual.capture(page,frame,'post-signing');
  await page.screenshot({path:'hub-audit/office-keyboard-career.png'});

  async function leave(){
   await go('__pause');await title('Pause');
   const before=await frame.evaluate(()=>({season:window.OfficeGame.S.season,week:window.OfficeGame.S.week,cash:window.OfficeGame.S.cash}));
   await page.waitForTimeout(500);
   assert.deepEqual(await frame.evaluate(()=>({season:window.OfficeGame.S.season,week:window.OfficeGame.S.week,cash:window.OfficeGame.S.cash})),before,'pause does not advance the career');
   await go('exit');await title('Exit game?');
   await go('confirm','Space');
   await page.locator('#menu').waitFor({state:'visible',timeout:15000});
   assert.equal(await page.locator('#player').isVisible(),false);
   assert.equal(await card.evaluate(e=>e===document.activeElement),true,'correct launch-card focus after game-owned exit');
   assert.equal(await page.locator('#game').evaluate(e=>e.contentWindow.location.href),'about:blank','old game frame disposed');
   assert.equal(await card.evaluate(e=>e.classList.contains('scanned')),false,'Hub scanner remains stopped in native session');
  }
  await leave();
  await page.screenshot({path:'hub-audit/office-keyboard-return.png'});

  // Relaunch through the same real Hub card; a new iframe must reopen the
  // exact same isolated career (not a default or separate native-only save).
  await hubGo(card);
  await hubGo(hubButton('#info-controls','Play The Office'));
  frame=await page.locator('#game').elementHandle().then(el=>el.contentFrame());
  await frame.waitForURL(u=>u.origin===origin&&u.pathname.startsWith('/wrestler/switch/')&&u.searchParams.get('hubKeyboard')==='1'&&u.searchParams.get('hubProfile')===profile,{timeout:30000});
  await choice('continue').waitFor({timeout:60000});
  assert.equal(await frame.evaluate(()=>window.officeKeyboardNavigation),true);
  await go('continue','Space');
  assert.deepEqual(await frame.evaluate(()=>({seed:window.OfficeGame.S.careerSeed,cash:window.OfficeGame.S.cash,ids:window.OfficeGame.S.roster.map(w=>w.id)})),signed,'native relaunch restores the same signed career');
  await leave();

  // A reload restores normal switch mode and preserves shared scan settings.
  await page.reload();
  await hubButton('#menu','Browse by genre').click();
  await hubButton('#genre-controls','All games').click();
  for(let i=0;i<5&&!(await card.isVisible().catch(()=>false));i++)await hubButton('#menu','More games').click();
  await card.waitFor({timeout:20000});
  await card.click();
  await hubButton('#info-controls','Play The Office').click();
  frame=await page.locator('#game').elementHandle().then(el=>el.contentFrame());
  await frame.waitForURL(u=>u.origin===origin&&u.pathname.startsWith('/wrestler/switch/')&&u.searchParams.get('hubProfile')===profile,{timeout:30000});
  await choice('continue').waitFor({timeout:60000});
  assert.equal(new URL(frame.url()).searchParams.has('hubKeyboard'),false);
  assert.equal(await frame.evaluate(()=>window.officeKeyboardNavigation),false);
  await frame.waitForFunction(()=>window.NarbeScanManager.getSettings().autoScan&&window.NarbeScanManager.getSettings().scanInterval===1000,null,{timeout:20000});
  assert.match(await frame.locator('#controls').innerText(),/ONE SWITCH/);
  // The ordinary switch interface still sees the same saved career.
  // Use the actual auto scanner to reopen the career in switch mode. The
  // Hub's default parking is off; if a fresh screen was parked before the
  // settings message arrived, Enter resumes it without changing progress.
  if(await frame.locator('#parkStatus').innerText().then(t=>/parked/i.test(t))){
   await frame.locator('body').press('Enter');
  }
  await frame.waitForFunction(()=>document.querySelector('#choices button.scan')?.dataset.choice==='continue',null,{timeout:15000});
  await frame.locator('body').press('Enter');
  await frame.waitForFunction(()=>window.OfficeGame.S?.roster?.length===1);
  assert.deepEqual(await frame.evaluate(()=>({seed:window.OfficeGame.S.careerSeed,cash:window.OfficeGame.S.cash,ids:window.OfficeGame.S.roster.map(w=>w.id)})),signed,'normal switch session restores the career');
  await page.locator('#back').click();
  await page.locator('#menu').waitFor({state:'visible',timeout:15000});
  assert.deepEqual(errors,[],'no uncaught page errors');
  await visual.finish();
  console.log('PASS real Hub → published Office: native launch, reverse Tab, held-key guard, real career and signing, game-owned exit focus, profile save and switch-mode relaunch');
 }catch(e){await page.screenshot({path:'hub-audit/office-keyboard-failure.png'}).catch(()=>{});throw e}
 finally{await context.close()}
}finally{await browser.close()}
