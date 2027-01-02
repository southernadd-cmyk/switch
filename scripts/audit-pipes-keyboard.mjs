import { showGamePage } from './catalogue-page.mjs';
import { chromium } from 'playwright';
import { readFile,mkdir } from 'node:fs/promises';
import { resolve,extname } from 'node:path';
import assert from 'node:assert/strict';
import { createGameplayVisualAudit } from './gameplay-visual-probe.mjs';
const visual=createGameplayVisualAudit('pipes');

// Use the actual Hub build under test and the published Oh No, Pipes! on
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
  const response=await page.request.get(origin+'/pipes/hub.config.json',{maxRedirects:0,timeout:20000});
  assert.equal(response.status(),200,'published Pipes manifest');
  assert.equal((await response.json()).keyboardNavigation,1,'published native keyboard capability');
  await page.goto(origin+'/switch/?view=library');
  const hubButton=(selector,label)=>page.locator(selector+' button').filter({hasText:label,visible:true});
  const card=page.locator('#menu [data-game="pipes"][aria-description*="Open game information."]').filter({visible:true});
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
  await showGamePage(page,'pipes',more=>hubGo(more));
  await hubGo(card);
  assert.match(await page.locator('#info-content').innerText(),/Keyboard mode: navigate between controls and choose/i);
  await hubGo(hubButton('#info-controls','Play Oh No, Pipes!'));
  let frame=await page.locator('#game').elementHandle().then(el=>el.contentFrame());
  assert.ok(frame,'real game iframe');
  await frame.waitForURL(u=>u.origin===origin&&u.pathname.startsWith('/pipes/')&&u.searchParams.getAll('hubKeyboard').join(',')==='1'&&/^[a-f0-9]{32}$/.test(u.searchParams.get('hubProfile')||''),{timeout:30000});
  await frame.locator('#keyboardActions button').first().waitFor({timeout:30000});
  assert.equal(await frame.evaluate(()=>window.pipesKeyboardNavigation),true);
  assert.equal(await frame.locator('#next').isVisible(),false,'old switch scan control hidden');
  assert.equal(await frame.locator('#choice').isVisible(),false,'no duplicate scan announcement');
  await frame.waitForFunction(()=>scan.getSettings().autoScan&&scan.getSettings().scanInterval===1000&&!speech.getSettings().ttsEnabled,null,{timeout:20000});

  const active=()=>frame.evaluate(()=>{
   const b=document.activeElement;
   return {focused:document.hasFocus(),id:b?.id,choice:b?.dataset.pipesChoice,label:b?.textContent};
  });

  // Reach choices using actual Tab and page buttons. Inspect the current
  // list solely to work out whether earlier/later choices are on another page.
  async function focusAction(label){
   for(let n=0;n<100;n++){
    const current=await active();
    if(current.focused&&current.choice&&current.label.startsWith(label))return;
    const target=await frame.evaluate(label=>{
     const desired=items.findIndex(a=>a.label.startsWith(label));
     const buttons=Array.from(document.querySelectorAll('#keyboardActions button'));
     const first=items.findIndex(a=>a.id===buttons[0]?.dataset.pipesChoice);
     return {desired,first,length:buttons.length,mode,labels:items.map(a=>a.label)};
    },label);
    assert.ok(target.desired>=0,'Missing choice '+label+' in '+JSON.stringify(target));
    const nav=target.desired<target.first?'keyboardPrevious':target.desired>=target.first+target.length?'keyboardNext':null;
    if(nav&&current.focused&&current.id===nav)await page.keyboard.press('Enter');
    else await page.keyboard.press('Tab');
   }
   throw Error('Pipes Tab navigation did not reach '+label+'; '+JSON.stringify(await active()));
  }
  async function go(label,key='Enter'){
   await focusAction(label);
   await page.keyboard.press(key);
  }
  // Everything that is not a row or a placement is on its own page.
  async function control(label,key){await go('Board controls');await go(label,key)}
  await focusAction('How to play');
  await page.keyboard.press('Tab');
  assert.equal((await active()).label,'Start game');
  await page.keyboard.press('Shift+Tab');
  assert.equal((await active()).label,'How to play');
  await page.waitForTimeout(2200);
  assert.equal((await active()).label,'How to play','saved auto scan does not advance native focus');
  assert.equal(await frame.evaluate(()=>controller.getState().parked),false);
  // The actual tutorial exercises both activation keys in quick succession.
  await go('How to play','Space');
  await visual.capture(page,frame,'tutorial');
  for(const [y,x] of [[2,2],[2,3],[3,3]]){
   await go('Row '+y);await go('Place · Col '+x,'Space');
  }
  assert.equal(await frame.evaluate(()=>mode==='practiceDone'&&demo.wet.length===3),true);
  await go('Start game');
  await visual.capture(page,frame,'board-rows');
  const {path,width}=await frame.evaluate(()=>({path:level(round,seed+round*7919).witness,width:b.w}));
  const firstRow='Row '+(Math.floor(path[0]/width)+1);
  await go(firstRow);
  await visual.capture(page,frame,'placement-cell');
  await go('Back to rows','Space');
  assert.equal((await active()).label,firstRow,'Back restores row focus');
  await go(firstRow);
  await go('Place · Col '+(path[0]%width+1),'Space');
  assert.equal(await frame.evaluate(()=>b.used),1);
  await go('Undo placement');
  assert.equal(await frame.evaluate(()=>b.used),0);
  await control('Inspect board');
  await go('Inspect rows');
  await go('Row 1');
  await go('Column 1','Space');
  assert.equal(await frame.evaluate(()=>mode==='readDetail'&&detail.text.length>0),true);
  await visual.capture(page,frame,'board-detail');
  await go('Return to game');
  assert.equal(await frame.evaluate(()=>b.used),0,'inspection is read only');
  await control('Pause');
  await go('Options');
  assert.equal(await frame.evaluate(()=>scan.getSettings().autoScan&&!items.some(a=>a.label.startsWith('Auto Scan'))),true);
  await go('Back');
  assert.equal((await active()).label,'Options','options return restores focus');
  await go('Continue');
  assert.equal(await frame.evaluate(()=>mode==='row'&&b.used===0),true);
  // Finish the dealt board using the real placement controls and normal
  // rules; the witness is a read-only solution generated for this deal.
  for(const i of path){
   await go('Row '+(Math.floor(i/width)+1));
   await go('Place · Col '+(i%width+1),'Space');
  }
  await control('Run water…');
  await go('Run water now','Space');
  await frame.waitForFunction(()=>mode==='result'&&cleared(b),null,{timeout:15000});
  await visual.capture(page,frame,'round-result');
  await page.screenshot({path:'hub-audit/pipes-keyboard-result.png'});
  await go('Next round');
  while(await frame.evaluate(()=>mode==='specialIntro'))await go('Continue');
  assert.equal(await frame.evaluate(()=>round===1&&mode==='row'),true);
  await control('Pause','Space');
  await go('Exit game…');
  await go('Exit to Hub');
  await page.locator('#menu').waitFor({state:'visible',timeout:15000});
  assert.equal(await page.locator('#player').isVisible(),false);
  assert.equal(await card.evaluate(e=>e===document.activeElement),true,'focus restored to launch card');
  assert.equal(await page.locator('#game').evaluate(e=>e.contentWindow.location.href),'about:blank','old frame disposed');
  assert.equal(await card.evaluate(e=>e.classList.contains('scanned')),false,'Hub scanning stays off in keyboard session');
  await page.screenshot({path:'hub-audit/pipes-keyboard-return.png'});

  // Reload starts a normal switch session. The same published capability
  // must not force keyboard mode or overwrite this player's preferences.
  await page.reload();
  await showGamePage(page,'pipes');
  await card.click();
  await hubButton('#info-controls','Play Oh No, Pipes!').click();
  frame=await page.locator('#game').elementHandle().then(el=>el.contentFrame());
  await frame.waitForURL(u=>u.origin===origin&&u.pathname.startsWith('/pipes/'),{timeout:30000});
  await frame.locator('#next').waitFor({state:'visible',timeout:30000});
  assert.equal(new URL(frame.url()).searchParams.has('hubKeyboard'),false);
  assert.equal(await frame.evaluate(()=>window.pipesKeyboardNavigation),false);
  assert.equal(await frame.locator('#keyboardControls').isVisible(),false);
  await frame.waitForFunction(()=>scan.getSettings().autoScan&&scan.getSettings().scanInterval===1000,null,{timeout:20000});
  await page.locator('#back').click();
  await page.locator('#menu').waitFor({state:'visible',timeout:15000});
  assert.deepEqual(errors,[],'no uncaught page errors');
  await visual.finish();
  console.log('PASS real Hub → published Pipes: native navigation, practice, full puzzle, undo, inspection, options, exit and focus, reload to switch mode');
 }catch(e){await page.screenshot({path:'hub-audit/pipes-keyboard-failure.png'}).catch(()=>{});throw e}
 finally{await context.close()}
}finally{await browser.close()}
