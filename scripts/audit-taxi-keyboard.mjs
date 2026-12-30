import { showGamePage } from './catalogue-page.mjs';
import { chromium } from 'playwright';
import { readFile,mkdir } from 'node:fs/promises';
import { resolve,extname } from 'node:path';
import assert from 'node:assert/strict';
import { createGameplayVisualAudit } from './gameplay-visual-probe.mjs';
const visual=createGameplayVisualAudit('taxi');

// Use the actual Hub build under test and the published Switch Cab on
// the same origin. No synthetic host, manifest, buttons or game state.
const origin='https://southernadd-cmyk.github.io',root=resolve('site');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
await mkdir('hub-audit',{recursive:true});
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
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
 // Fresh disposable player; keep speech off and set a saved GPS delay
 // so the test can prove keyboard mode overrides timing without rewriting it.
 await context.addInitScript(()=>{
  if(window===top){
   if(!localStorage.getItem('switch-hub-v1'))localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:false,ttsEnabled:false,enhancedSpeech:false}));
   return;
  }
  const id=new URLSearchParams(location.search).get('hubProfile');
  if(location.pathname.startsWith('/taxi/')&&/^[a-f0-9]{32}$/.test(id||'')){
   const key='switch-hub-save-v1:'+id+':taxi:switchcity-settings';
   if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({gfx:0,motion:true,speed:0,sfx:false,music:false,engine:false,nav:0,wait:5000}));
  }
 });
 try{
  const response=await page.request.get(origin+'/taxi/hub.config.json',{maxRedirects:0,timeout:20000});
  assert.equal(response.status(),200,'published Switch Cab manifest');
  assert.equal((await response.json()).keyboardNavigation,1,'published native keyboard capability');
  await page.goto(origin+'/switch/?view=library');
  const hubButton=(selector,label)=>page.locator(selector+' button').filter({hasText:label,visible:true});
  // Opt in through the real settings UI. All subsequent actions use only keys.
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
  const card=page.locator('#menu [data-game="taxi"]').filter({visible:true});
  await showGamePage(page,'taxi',more=>hubGo(more));
  await hubGo(card);
  await hubGo(hubButton('#info-controls','Play Switch Cab'));
  const frame=await page.locator('#game').elementHandle().then(el=>el.contentFrame());
  assert.ok(frame,'real game iframe');
  await frame.waitForURL(u=>u.origin===origin&&u.pathname.startsWith('/taxi/')&&u.searchParams.get('hubKeyboard')==='1',{timeout:30000});
  await frame.locator('#menuList button').first().waitFor({timeout:45000});
  assert.equal(await frame.evaluate(()=>window.taxiKeyboardNavigation),true,'same-origin native receiver');
  assert.equal(await frame.locator('#noGL').isVisible(),false,'WebGL is enabled');
  const active=()=>frame.evaluate(()=>document.hasFocus()?Scan.items[Scan.index]?.id:null);
  async function go(id,key='Enter'){
   for(let n=0;n<50;n++){
    if(await active()===id){await page.keyboard.press(key);return}
    await page.keyboard.press('Tab');
   }
   throw Error('Game Tab navigation did not reach '+id);
  }
  // Native focus should start on the first game choice after iframe load.
  await frame.waitForFunction(()=>document.hasFocus()&&Scan.items[Scan.index]?.id==='practice',null,{timeout:10000});
  await page.keyboard.press('Tab');
  assert.equal(await active(),'relaxed');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await active(),'practice');
  await page.waitForTimeout(1500);
  assert.equal(await active(),'practice','no automatic scanning');
  await go('settings','Space');
  await go('driving');
  await go('wait','Space');
  assert.equal(await frame.evaluate(()=>game.wait),5000,'saved GPS delay unchanged');
  assert.equal(await active(),'wait','redraw restores focus');
  await visual.capture(page,frame,'driving-settings');
  await go('back');await go('back','Space');
  await go('relaxed');
  const city=await frame.evaluate(()=>Scan.items.find(x=>x.id.startsWith('lv')).id);
  await go(city,'Space');
  await frame.waitForFunction(()=>mode==='play'&&!car.moving&&Scan.items.some(x=>x.id==='pause'),null,{timeout:45000});
  await visual.capture(page,frame,'junction-start');
  const before=await frame.evaluate(()=>turnNo);
  await page.waitForTimeout(5400);
  assert.equal(await frame.evaluate(()=>turnNo),before,'no timed GPS drive');
  const road=await frame.evaluate(()=>Scan.items.find(x=>x.id.startsWith('dir')&&!x.danger).id);
  await go(road);
  await frame.getByRole('button',{name:'Pause driving',exact:true}).waitFor();
  assert.equal(await frame.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'Pause driving');
  await page.keyboard.press('Space');
  await frame.locator('#menuTitle').filter({hasText:'Paused'}).waitFor();
  const state=()=>frame.evaluate(()=>({moving:car.moving,menu:menuOpen(),turn:turnNo,x:car.x,y:car.y,p:car.p}));
  const paused=await state();
  assert.equal(paused.moving,true);assert.equal(paused.menu,true);assert.equal(paused.turn,before);
  await page.waitForTimeout(800);
  assert.deepEqual(await state(),paused,'moving pause freezes the turn');
  await visual.capture(page,frame,'driving-pause');
  await go('continue');
  assert.equal((await state()).menu,false,'continue closes pause menu');
  try{
   await frame.waitForFunction(n=>!car.moving&&turnNo>n&&Scan.items.some(x=>x.id==='pause'),before,{timeout:90000,polling:250});
  }catch(e){console.error('Native resume state',JSON.stringify(await state()));throw e}
  await visual.capture(page,frame,'junction-arrival');
  await page.screenshot({path:'hub-audit/taxi-keyboard-junction.png'});
  await go('pause','Space');
  await go('exit');
  await page.locator('#menu').waitFor({state:'visible',timeout:15000});
  assert.equal(await page.locator('#player').isVisible(),false);
  assert.equal(await card.evaluate(e=>e===document.activeElement),true,'focus restored to launch card');
  assert.equal(await page.locator('#game').evaluate(e=>e.contentWindow.location.href),'about:blank','game frame disposed');
  assert.equal(await card.evaluate(e=>e.classList.contains('scanned')),false,'keyboard mode keeps scanner stopped');
  await page.screenshot({path:'hub-audit/taxi-keyboard-return.png'});
  assert.deepEqual(errors,[],'no uncaught page errors');
  await visual.finish();
  console.log('PASS real Hub → published Switch Cab: native keyboard launch, reverse Tab, Enter/Space, no automatic driving, in-flight pause/resume, exit and restored Hub focus');
 }catch(e){await page.screenshot({path:'hub-audit/taxi-keyboard-failure.png'}).catch(()=>{});throw e}
 finally{await context.close()}
}finally{await browser.close()}
