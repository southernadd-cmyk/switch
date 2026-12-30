import {showGamePage} from './catalogue-page.mjs';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile,mkdir,writeFile } from 'node:fs/promises';
import { resolve,extname } from 'node:path';
import assert from 'node:assert/strict';
import { games as allGames } from '../core.js';
import { validate } from '../catalogue.js';
import { narrationTokens } from '../experiments/pico/frontend.mjs';

// HUB_AUDIT_GAMES=taxi,pipes checks only those games, so that they can run side by side.
const wanted=process.env.HUB_AUDIT_GAMES?.split(',');
const games=wanted?allGames.filter(g=>wanted.includes(g.id)):allGames;
assert.ok(games.length>0&&games.length===(wanted??allGames).length,'Unknown game in HUB_AUDIT_GAMES');
const origin='https://southernadd-cmyk.github.io', root=resolve('site');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'};
const server=createServer(async(req,res)=>{
 try {
  const path=new URL(req.url,'http://localhost').pathname;
  const file=resolve(root,'.'+(path==='/switch/'?'/index.html':path.slice('/switch'.length)));
  if(!file.startsWith(root+'/'))throw Error('invalid path');
  const data=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'});res.end(data);
 } catch {res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
await mkdir('hub-audit',{recursive:true});
const failures=[],speechAudit=[],displayAudit=[],layoutAudit=[];
const assets=await Promise.all(['lexicon','vocab','labels'].map(n=>readFile('pico-frontend/'+n+'.json','utf8').then(JSON.parse))).catch(()=>null);
// Inspect actual game presentation, not just received protocol messages.
async function verifyDisplay(child,id,enabled,highlight){
 // The shared scanner starts before Merlin finishes loading the battlefield.
 // Match the native keyboard audit's readiness signal on both profile launches.
 if(id==='merlin')await child.locator('#choices button[data-id=new]').waitFor({state:'visible',timeout:60000});
 const expected={enabled,highlight};
 await child.waitForFunction(({id,enabled,highlight})=>{
  const html=document.documentElement,b=document.body,g=document.getElementById('game');
  switch(id){
   case 'office':return b.dataset.hubContrast===String(enabled)&&b.dataset.hubMotion===String(enabled)&&b.dataset.highlightColor===highlight&&b.dataset.uiSize===(enabled?'large':'default')&&b.dataset.textColor===(enabled?'white':'default');
   case 'taxi':return html.dataset.hubContrast===String(enabled)&&html.dataset.hubLarge===String(enabled)&&html.dataset.hubHighlight===highlight&&html.dataset.hubMotion===String(enabled)&&html.dataset.motion===(enabled?'reduced':'standard');
   case 'deadsignal':return html.dataset.hubHighlight===highlight&&html.classList.contains('hc')===enabled&&html.classList.contains('reduce-motion')===enabled&&html.style.fontSize===(enabled?'26px':'18px');
   case 'pipes':return html.dataset.hubContrast===String(enabled)&&html.dataset.hubLarge===String(enabled)&&html.dataset.hubHighlight===highlight;
   case 'merlin':return g?.dataset.hubHighlight===highlight&&g.dataset.hubMotion===String(enabled)&&g.classList.contains('large')===enabled&&g.classList.contains('contrast')===enabled;
  }
 },{id,...expected},{timeout:30000}).catch(async e=>{const state=await child.evaluate(()=>({html:{...document.documentElement.dataset},body:{...document.body.dataset},game:{...document.getElementById('game')?.dataset},classes:document.documentElement.className,font:document.documentElement.style.fontSize})).catch(()=>null);throw Error(id+' display '+JSON.stringify(expected)+' observed '+JSON.stringify(state)+': '+e.message)});
 const observed=await child.evaluate(id=>{
  const h=document.documentElement,b=document.body,g=document.getElementById('game');
  const style=getComputedStyle(id==='office'?b:id==='merlin'?g:h);
  const candidates=[...document.querySelectorAll('button')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility==='visible'&&e.offsetWidth>0);
  const clipped=candidates.filter(e=>{const r=e.getBoundingClientRect();return r.top< -1||r.left< -1||r.bottom>innerHeight+1||r.right>innerWidth+1}).map(e=>e.textContent.trim());
  return {root:{...h.dataset},body:{...b.dataset},game:g?{...g.dataset}:null,classes:{html:h.className,game:g?.className},fontSize:style.fontSize,viewport:[innerWidth,innerHeight],document:[h.scrollWidth,h.scrollHeight],visibleButtons:candidates.length,offscreenButtons:clipped};
 },id);
 displayAudit.push({game:id,expected,observed});
 console.log('PASS '+id+' inherited display '+JSON.stringify(expected)+'; layout observation '+JSON.stringify({viewport:observed.viewport,document:observed.document,offscreenButtons:observed.offscreenButtons}));
}
// Collect actionable geometry evidence without assuming that every game DOM
// button is an essential switch choice (some games render custom controls).
async function auditGameLayout(page,child,id,mode){
 const original=page.viewportSize();
 try{
  for(const [width,height] of [[1280,720],[1024,768],[853,480],[640,360]]){
   await page.setViewportSize({width,height});
   await child.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
   const observed=await child.evaluate(()=>{
    const h=document.documentElement;
    const visible=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility==='visible'&&!e.closest('[hidden],[inert],[aria-hidden="true"]');
    const controls=[...document.querySelectorAll('button,[role="button"],[data-scan],[data-speech],input,select,a[href]')].filter(visible);
    const measurements=controls.map(e=>{
     const r=e.getBoundingClientRect(),s=getComputedStyle(e);
     const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
     const name=(e.getAttribute('aria-label')||e.dataset.speech||e.innerText||e.getAttribute('title')||e.id||'').trim();
     const range=document.createRange();range.selectNodeContents(e);
     const textClipped=['hidden','clip'].includes(s.overflowX)||['hidden','clip'].includes(s.overflowY)
      ?[...range.getClientRects()].some(t=>t.width>0&&t.height>0&&(t.left<r.left-2||t.right>r.right+2||t.top<r.top-2||t.bottom>r.bottom+2)):false;
     return {name,tag:e.tagName,role:e.getAttribute('role'),scan:e.hasAttribute('data-scan'),rect:[r.x,r.y,r.width,r.height],fontSize:s.fontSize,
      outside:r.left< -1||r.top< -1||r.right>innerWidth+1||r.bottom>innerHeight+1,
      small:r.width<24||r.height<24,obscured:!hit||!(e.contains(hit)||hit.contains(e)),textClipped};
    });
    return {viewport:[innerWidth,innerHeight],document:[h.scrollWidth,h.scrollHeight],controls:measurements,
     canvasCount:[...document.querySelectorAll('canvas')].filter(visible).length};
   });
   assert.ok(observed.viewport.every(n=>n>0),id+' invalid game viewport');
   const findings=observed.controls.filter(c=>c.outside||c.small||c.obscured||c.textClipped);
   const summary={outside:findings.filter(c=>c.outside).length,small:findings.filter(c=>c.small).length,obscured:findings.filter(c=>c.obscured).length,clippedText:findings.filter(c=>c.textClipped).length,horizontalOverflow:observed.document[0]>observed.viewport[0]+1,verticalOverflow:observed.document[1]>observed.viewport[1]+1};
   layoutAudit.push({game:id,mode,hostViewport:[width,height],observed,summary});
   console.log('A04b '+id+' '+mode+' '+width+'x'+height+' '+JSON.stringify(summary));
   await page.screenshot({path:'hub-audit/layout-'+id+'-'+mode+'-'+width+'x'+height+'.png'});
  }
 }finally{await page.setViewportSize(original)}
}
try{
 for(const game of games){
  // After a reload the hub's service worker would serve the published hub, not this build.
  const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
  try{
   await page.route(origin+'/switch/**',async route=>{
    const u=new URL(route.request().url());
    const file=resolve(root,'.'+(u.pathname==='/switch/'?'/index.html':u.pathname.slice('/switch'.length)));
    let body;
    try{if(!file.startsWith(root+'/'))throw Error('invalid path');body=await readFile(file)}
    catch{await route.fulfill({status:404,body:''});return}
    await route.fulfill({status:200,contentType:types[extname(file)]||'application/octet-stream',body});
   });
   const response=await page.request.get(origin+game.path+'hub.config.json',{maxRedirects:0,timeout:20000});
   assert.equal(response.status(),200,game.id+' live manifest missing');
   const manifest=await response.json(), entry=validate(manifest,game,origin);
   assert.ok(entry,game.id+' not opted in');
   await page.addInitScript(()=>{
    if(window===window.top)return;
    const events=[];window.__auditSpeech=events;window.__auditOutput=[];
    const wrap=()=>{const manager=window.NarbeVoiceManager;if(!manager||manager.__auditWrapped)return;
     const original=manager.speak;if(typeof original!=='function')return;
     try{manager.speak=function(text,options){if(typeof text==='string'&&text.trim())events.push({text,options:{force:!!options?.force,voice:!!options?.voice,completeUtterance:!!options?.completeUtterance,rate:options?.rate,pitch:options?.pitch,volume:options?.volume}});return original.apply(this,arguments)};manager.__auditWrapped=true}catch{}
    };
    setInterval(wrap,25);
   });
   await page.addInitScript(()=>{if(window===window.top&&!localStorage.getItem('switch-hub-v1'))localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:false,ttsEnabled:false,scanInterval:3000,inputSensitivity:100,spaceBrake:true,enhancedSpeech:true}))});
   await page.goto(origin+'/switch/?view=library');
   await page.locator('#menu button').filter({hasText:'Accessibility settings'}).click();
   await page.locator('#settings button').filter({hasText:'Advanced accessibility'}).click();
   for(const label of ['High contrast:','Larger text:','Reduced motion:','Highlight colour:']){
    await page.locator('#advanced-controls button').filter({hasText:label}).click();
   }
   await page.locator('#advanced-controls button').filter({hasText:'Back to settings'}).click();
   await page.locator('#settings button').filter({hasText:'Back to games'}).click();
   await showGamePage(page,game.id);
   await page.locator('#menu .comic-game').filter({has:page.locator('strong',{hasText:entry.title})}).first().click({timeout:20000});
   await page.locator('#info-controls button').filter({hasText:'Play '+entry.title}).click();
   let child=await page.locator('#game').elementHandle().then(el=>el.contentFrame());
   assert.ok(child,game.id+' iframe missing');
   await child.waitForURL(url=>url.origin===origin&&url.pathname.startsWith(entry.path),{timeout:30000});
   await child.locator('body').waitFor({timeout:30000});
   assert.ok(child,game.id+' frame failed to launch');
   await child.waitForFunction(()=>window.NarbeScanManager?.getSettings?.().scanInterval===3000&&window.NarbeVoiceManager?.getSettings?.().ttsEnabled===false,null,{timeout:20000});
   assert.equal(await child.evaluate(()=>window.parent.NarbeScanManager.getSettings().autoScan),false);
   await verifyDisplay(child,game.id,true,'cyan');
   await auditGameLayout(page,child,game.id,'accessible');
   await page.screenshot({path:'hub-audit/display-'+game.id+'-accessible.png'});
   // Exercise the published adapter against the real hub bridge. The CI
   // build has no neural model, so the shared controller must fall back.
   const routeProbe=await child.evaluate(async gameId=>{
    const host=window.parent,manager=window.NarbeVoiceManager;
    const synth=host.speechSynthesis,platform=window.NarbePlatform.speech;
    const oldSpeak=synth.speak,oldCancel=synth.cancel,oldNative=platform.speak;
    const calls=[];let pending;
    const opts=['office','deadsignal'].includes(gameId)?{completeUtterance:true}:{};
    const settle=t=>Promise.race([t.finished,new Promise(r=>setTimeout(()=>r({reason:'audit-timeout'}),3000))]);
    try{
     synth.speak=u=>{calls.push({route:'parent-device',text:u.text});pending=u};
     synth.cancel=()=>{};
     platform.speak=t=>{calls.push({route:'child-device',text:String(t)});return {started:Promise.resolve(true),finished:Promise.resolve({reason:'end',started:true}),cancel(){}}};
     host.NarbeVoiceManager.updateSettings({ttsEnabled:true,rate:1,pitch:1,volume:1});
     const deadline=Date.now()+3000;
     while(!manager.getSettings().ttsEnabled&&Date.now()<deadline)await new Promise(r=>setTimeout(r,25));
     const ticket=manager.speak('Select profile.',opts);
     const first=calls.filter(c=>c.text==='Select profile.');
     if(pending?.text==='Select profile.')pending.onend?.({});
     const result=await settle(ticket);
     const cancelTicket=manager.speak('Cancel audit.',opts);
     const stale=pending?.onend;
     manager.cancel();
     stale?.({});
     const cancelled=await settle(cancelTicket);
     const unauthorized=host.SwitchHubSpeech.speak(host,'Unauthorized audit.',()=>{});
     return {first,result:result.reason,cancelled:cancelled.reason,unauthorized};
    }finally{
     manager.cancel();
     host.NarbeVoiceManager.updateSettings({ttsEnabled:false});
     synth.speak=oldSpeak;synth.cancel=oldCancel;platform.speak=oldNative;
    }
   },game.id);
   console.log('Live speech bridge '+game.id+': '+JSON.stringify(routeProbe));
   speechAudit.push({game:game.id,phase:'live-bridge',...routeProbe});
   assert.equal(routeProbe.unauthorized,false,game.id+' unauthorized bridge caller');
   assert.equal(routeProbe.result,'end',game.id+' fallback completion');
   assert.equal(routeProbe.cancelled,'cancelled',game.id+' cancellation');
   assert.ok(routeProbe.first.some(c=>c.route==='parent-device'),game.id+' did not use parent fallback');
   assert.ok(!routeProbe.first.some(c=>c.route==='child-device'),game.id+' bypassed shared bridge');
   await child.waitForFunction(()=>window.NarbeVoiceManager.getSettings().ttsEnabled===false);
   // Measure real automatic scan announcements with held device playback
   // tickets. Require a passing probe in every integrated game.
   // A missing announcement is inconclusive, never a successful timing test.
   const timingProbe=await child.evaluate(async()=>{
    const host=window.parent,manager=window.NarbeVoiceManager;
    const synth=host.speechSynthesis,platform=window.NarbePlatform.speech;
    const oldSpeak=synth.speak,oldCancel=synth.cancel,oldNative=platform.speak;
    const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    const events=[];let pending=null;
    function finish(reason='end'){const p=pending;pending=null;p?.finish(reason)}
    function start(text,route,done){finish('cancelled');const event={text:String(text),route,at:performance.now()};events.push(event);pending={event,finish:done};}
    try{
     synth.speak=u=>{start(u.text,'parent',reason=>{if(reason==='end')u.onend?.({})});u.onstart?.({})};
     synth.cancel=()=>finish('cancelled');
     platform.speak=text=>{let resolve;const finished=new Promise(r=>resolve=r);const ticket={started:Promise.resolve(true),finished,cancel(){finish('cancelled')}};start(text,'child',reason=>resolve({reason,started:true}));return ticket};
     host.NarbeVoiceManager.updateSettings({ttsEnabled:true,rate:1,pitch:1,volume:1});
     host.NarbeScanManager.updateSettings({autoScan:true,scanSpeedIndex:0,parking:'off',waitForSpeech:true});
     const deadline=performance.now()+7000;
     while(!pending&&performance.now()<deadline)await sleep(50);
     const settings=window.NarbeScanManager.getSettings();
     if(!pending)return {status:'inconclusive',reason:'No automatic speech ticket observed',settings,events};
     const held=pending.event,initial=events.length;
     await sleep(1400);
     const heldDuringSpeech=pending?.event===held&&events.length===initial;
     const releaseAt=performance.now();
     finish();
     const resumeDeadline=performance.now()+5000;
     while(events.length===initial&&performance.now()<resumeDeadline)await sleep(50);
     const resumed=events.length>initial;
     return {status:!heldDuringSpeech?'advanced-during-speech':!resumed?'no-resume':'pass',heldDuringSpeech,resumed,settings,held:held.text,releaseAt,events};
    }finally{
     host.NarbeScanManager.updateSettings({autoScan:false,scanSpeedIndex:2,parking:'off'});
     host.NarbeVoiceManager.updateSettings({ttsEnabled:false});
     manager.cancel();finish('cancelled');
     synth.speak=oldSpeak;synth.cancel=oldCancel;platform.speak=oldNative;
    }
   }).catch(e=>({status:'inconclusive',reason:String(e)}));
   console.log('Game scan timing '+game.id+': '+JSON.stringify(timingProbe));
   speechAudit.push({game:game.id,phase:'scan-timing',...timingProbe});
   if(timingProbe.status!=='pass'||!timingProbe.heldDuringSpeech||!timingProbe.resumed){
    failures.push(game.id+': automatic scan speech timing: '+JSON.stringify(timingProbe));
   }
   // Continue the remaining audits and preserve evidence even after a failed probe.
   await child.waitForFunction(()=>window.NarbeVoiceManager.getSettings().ttsEnabled===false&&window.NarbeScanManager.getSettings().autoScan===false);
   // Exercise the actual game scanner, without enabling audible native speech.
   await child.waitForFunction(()=>window.NarbeVoiceManager?.__auditWrapped===true);
   if(game.id==='deadsignal'){
    // Dead Signal suppresses speech upstream when muted. Enable its speech
    // preference but intercept the native output, preserving ticket completion.
    await child.evaluate(()=>{
     const platform=window.NarbePlatform?.speech;
     if(!platform)throw Error('Missing speech platform');
     platform.speak=()=>({started:Promise.resolve(true),finished:Promise.resolve({reason:'end',started:true}),cancel(){}});
    });
    await page.evaluate(()=>window.NarbeVoiceManager.updateSettings({ttsEnabled:true}));
    await child.waitForFunction(()=>window.NarbeVoiceManager.getSettings().ttsEnabled===true);
    await child.waitForFunction(()=>document.querySelector('[data-scan]:not([hidden])'));
    for(let n=0;n<12;n++){await child.locator('body').press('Space');await page.waitForTimeout(180)}
    await page.evaluate(()=>window.NarbeVoiceManager.updateSettings({ttsEnabled:false}));
    await child.waitForFunction(()=>window.NarbeVoiceManager.getSettings().ttsEnabled===false);
   }else{
    for(let n=0;n<12;n++){await child.locator('body').press('Space');await page.waitForTimeout(160)}
   }
   const observed=await child.evaluate(()=>window.__auditSpeech||[]);
   if(game.id==='deadsignal')assert.ok(observed.length>0,'Dead Signal speech sampling captured no requests');
   const results=observed.map(request=>{
    const o=request.options;
    const bypass=o.force||o.voice||o.rate!=null||o.pitch!=null||o.volume!=null;
    let coverage='not-tested',reason;
    if(assets){try{narrationTokens(request.text,...assets);coverage='supported'}catch(e){coverage='unsupported';reason=e.message}}
    return {...request,bypass,coverage,reason};
   });
   speechAudit.push({game:game.id,observed:results});
   console.log('Speech audit '+game.id+': '+JSON.stringify({requests:results.length,unsupported:results.filter(r=>r.coverage==='unsupported'),bypassed:results.filter(r=>r.bypass)}));
   await page.evaluate(()=>{window.NarbeScanManager.updateSettings({autoScan:true,scanSpeedIndex:4,parking:'chosen'});});
   await child.waitForFunction(()=>{const p=window.NarbeScanManager?.getSettings?.();return p?.autoScan===true&&p.scanInterval===5000&&p.parking==='chosen'},null,{timeout:20000});
   await child.evaluate(()=>window.NarbeVoiceManager.updateSettings({rate:1.2}));
   await page.waitForFunction(()=>window.NarbeVoiceManager.getSettings().rate===1.2,null,{timeout:20000});
   // A deliberately unavailable name tests persistence independently of the
   // runner's installed voices. Keep TTS off; this is a protocol test.
   const preferred={ttsEnabled:false,voiceName:'Audit unavailable voice',voiceIndex:7,rate:.75,pitch:1.25,volume:.5};
   await page.evaluate(p=>window.NarbeVoiceManager.updateSettings(p),preferred);
   await child.waitForFunction(expected=>{
    const p=window.NarbeVoiceManager?.getSettings?.();
    return p&&Object.entries(expected).every(([k,v])=>p[k]===v);
   },preferred,{timeout:20000});
   await child.evaluate(()=>window.NarbeVoiceManager.updateSettings({rate:1.5,pitch:.75,volume:.25}));
   const changed={...preferred,rate:1.5,pitch:.75,volume:.25};
   await page.waitForFunction(expected=>Object.entries(expected).every(([k,v])=>window.NarbeVoiceManager.getSettings()[k]===v),changed,{timeout:20000});
   console.log('PASS '+game.id+' full speech preference exchange, unavailable voice identity retained');

   // Exercise the real host protocol using the live game's own iframe and published manifest.
   const expected={office:5,taxi:6,deadsignal:4,pipes:4,merlin:5}[game.id];
   assert.equal(entry.achievements.length,expected,game.id+' live achievement manifest incomplete');
   const awards=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-game-awards-v1')||'[[],[],[],[]]'));
   const progress=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-game-progress-v1')||'[{},{},{},{}]'));
   const send=async data=>child.evaluate(data=>window.parent.postMessage(data,location.origin),data);
   const stateRequest=async()=>{
    const state=await child.evaluate(()=>new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>{removeEventListener('message',listen);reject(Error('No achievement state reply'))},5000);
     function listen(e){if(e.source===parent&&e.origin===location.origin&&e.data?.type==='hub-achievements-state'){clearTimeout(timer);removeEventListener('message',listen);resolve(e.data.unlocked)}}
     addEventListener('message',listen);parent.postMessage({type:'hub-achievements-request'},location.origin);
    }));
    return state;
   };
   assert.deepEqual(await stateRequest(),[]);
   // Parent messages, unknown IDs, and direct attempts to bypass counters are rejected.
   await page.evaluate(()=>window.postMessage({type:'hub-achievement-unlocked',achievementId:'unknown'},location.origin));
   await send({type:'hub-achievement-unlocked',achievementId:'unknown'});
   for(const a of entry.achievements.filter(a=>a.progress))await send({type:'hub-achievement-unlocked',achievementId:a.id});
   assert.deepEqual(await stateRequest(),[]);
   const thresholds=new Map();
   for(const a of entry.achievements.filter(a=>a.progress))thresholds.set(a.progress.event,Math.max(thresholds.get(a.progress.event)||0,a.progress.target));
   for(const [eventId,max] of thresholds){
    const emit=occurrenceId=>send({type:'hub-achievement-progress',eventId,occurrenceId});
    await emit('audit-0');await emit('audit-0');await stateRequest();
    assert.equal((await progress())[0][game.id+':'+eventId].length,1);
    for(let n=1;n<max;n++){
     const unlocked=await stateRequest();
     for(const a of entry.achievements.filter(a=>a.progress?.event===eventId))assert.equal(unlocked.includes(a.id),n>=a.progress.target,game.id+' premature or missing '+a.id);
     await emit('audit-'+n);
    }
    await stateRequest();
    assert.equal((await progress())[0][game.id+':'+eventId].length,max);
   }
   for(const a of entry.achievements.filter(a=>!a.progress)){await send({type:'hub-achievement-unlocked',achievementId:a.id});await send({type:'hub-achievement-unlocked',achievementId:a.id});}
   const unlocked=await stateRequest();
   assert.deepEqual([...unlocked].sort(),entry.achievements.map(a=>a.id).sort());
   assert.equal((await awards())[0].length,expected);
   assert.deepEqual((await awards()).slice(1),[[],[],[]]);
   console.log('PASS '+game.id+' '+expected+' live-manifest achievement definitions, thresholds, duplicates and reply');
   await page.screenshot({path:'hub-audit/integration-'+game.id+'.png'});
   await child.evaluate(()=>window.parent.postMessage({action:'focusBackButton'},location.origin));
   await page.locator('#menu').waitFor({state:'visible'});
   assert.equal(await page.locator('#player').isVisible(),false);
   await page.locator('#menu img').evaluateAll(images=>Promise.all(images.map(img=>img.decode().catch(()=>{}))));
   await page.locator('#menu .comic-navigation button').filter({hasText:'Achievements'}).click();
   await page.locator('#achievement-controls button').filter({hasText:'Game achievements'}).click();
   let gameButton=page.locator('#achievement-controls button').filter({has:page.locator('strong',{hasText:entry.title})});
   // Three games a page: keep turning until this game's page, however many games are listed.
   for(let turns=0;turns<100&&!await gameButton.count();turns++)await page.locator('#achievement-controls button').filter({hasText:'More games'}).click();
   await gameButton.click();
   for(let n=0;n<expected;n+=3){
    const visible=await page.locator('#achievement-controls').innerText();
    for(const a of entry.achievements.slice(n,n+3))assert.ok(visible.includes(a.title+' — Earned'),visible);
    if(n+3<expected)await page.locator('#achievement-controls button').filter({hasText:'More achievements'}).click();
   }
   await page.locator('#achievement-controls button').filter({hasText:'Back to personal milestones'}).click();
   await page.locator('#achievement-controls button').filter({hasText:'Back to games'}).click();
   await page.locator('#menu button').filter({hasText:'Select profile'}).click();
   assert.ok(await page.locator('#profiles').isVisible());
   await page.locator('#profile-controls button').filter({hasText:'Player 2'}).click();
   // New profiles intentionally copy the current profile. Explicitly set
   // Player 2 to different display preferences before testing isolation.
   await page.locator('#profile-controls button').filter({hasText:'Back to games'}).click();
   await page.locator('#menu button').filter({hasText:'Accessibility settings'}).click();
   await page.locator('#settings button').filter({hasText:'Advanced accessibility'}).click();
   for(const label of ['High contrast:','Larger text:','Reduced motion:']){
    await page.locator('#advanced-controls button').filter({hasText:label}).click();
   }
   for(let n=0;n<3;n++)await page.locator('#advanced-controls button').filter({hasText:'Highlight colour:'}).click();
   assert.deepEqual(await page.evaluate(()=>{const d=document.documentElement.dataset;return [d.contrast,d.largeText,d.motion,d.highlight]}),['normal','false','normal','yellow']);
   await page.locator('#advanced-controls button').filter({hasText:'Back to settings'}).click();
   await page.locator('#settings button').filter({hasText:'Back to games'}).click();
   await page.locator('#menu button').filter({hasText:'Select profile'}).click();
   const secondVoice={ttsEnabled:false,voiceName:'Audit second player voice',voiceIndex:2,rate:1,pitch:1,volume:.75};
   await page.evaluate(p=>window.NarbeVoiceManager.updateSettings(p),secondVoice);
   const profiles=await page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-profiles-v1')));
   for(const [k,v] of Object.entries(changed))assert.equal(profiles.slots[0][k],v,game.id+' first voice profile '+k);

   await page.locator('#profile-controls button').filter({hasText:'Back to games'}).click();
   await showGamePage(page,game.id);
   await page.locator('#menu .comic-game').filter({has:page.locator('strong',{hasText:entry.title})}).first().click();
   await page.locator('#info-controls button').filter({hasText:'Play '+entry.title}).click();
   // Every launch uses a fresh frame.
   child=await page.locator('#game').elementHandle().then(el=>el.contentFrame());
   await child.waitForURL(url=>url.origin===origin&&url.pathname.startsWith(entry.path),{timeout:30000});
   await child.waitForFunction(expected=>{
    const p=window.NarbeVoiceManager?.getSettings?.();
    return p&&Object.entries(expected).every(([k,v])=>p[k]===v);
   },secondVoice,{timeout:20000});
   await verifyDisplay(child,game.id,false,'yellow');
   await auditGameLayout(page,child,game.id,'default');
   await page.screenshot({path:'hub-audit/display-'+game.id+'-default.png'});
   assert.deepEqual(await stateRequest(),[],game.id+' awards leaked across profiles');
   const first=entry.achievements[0];
   await send(first.progress?{type:'hub-achievement-progress',eventId:first.progress.event,occurrenceId:'audit-0'}:{type:'hub-achievement-unlocked',achievementId:first.id});
   await stateRequest();
   assert.equal((await awards())[0].length,expected);
   if(!first.progress||first.progress.target===1)assert.ok((await awards())[1].includes(game.id+':'+first.id));
   // Sample gameplay in the disposable second profile, after the protocol
   // assertions, so exploring a game cannot contaminate the achievement tests.
   const gameplay={game:game.id,phase:'gameplay',actions:[],observed:[]};
   try{
    await child.waitForFunction(()=>window.NarbeVoiceManager?.__auditWrapped===true,null,{timeout:10000});
    await child.evaluate(()=>{
     const platform=window.NarbePlatform?.speech;
     if(platform)platform.speak=(text,options)=>{window.__auditOutput.push({text:String(text),route:'device-platform',rate:options?.rate,pitch:options?.pitch,volume:options?.volume});return {started:Promise.resolve(true),finished:Promise.resolve({reason:'end',started:true}),cancel(){}}};
     window.__auditSpeech.length=0;window.__auditOutput.length=0;
    });
    await page.evaluate(()=>{window.NarbeScanManager.updateSettings({autoScan:false,parking:'off'});window.NarbeVoiceManager.updateSettings({ttsEnabled:true,rate:1,pitch:1,volume:0})});
    await child.waitForFunction(()=>window.NarbeVoiceManager.getSettings().ttsEnabled===true);
    const starts={
     office:/\b(new game|start game|start career|new career|play game|play|start|begin|new save|new manager)\b/i,
     taxi:/^(learn to drive|relaxed shift|start a taxi shift|start shift)/i,
     deadsignal:/^new expedition/i,
     pipes:/^start game/i,
     merlin:/\b(new game|start game|start battle|play game|play|start|begin|new battle)\b/i
    };
    // Merlin may expose canvas or custom scanner controls rather than buttons.
    // Wait for its initial scanner announcement and inspect semantic controls.
    let start=child.getByRole('button',{name:starts[game.id]}).filter({visible:true}).first();
    if(game.id==='merlin'&&!await start.count()){
     await child.locator('body').press('Space');
     await page.waitForTimeout(350);
     const candidates=child.locator('[data-scan], [data-speech], [role="button"], button').filter({visible:true});
     gameplay.controlSnapshot=await candidates.evaluateAll(els=>els.map(el=>({text:el.textContent?.trim(),label:el.getAttribute('aria-label'),speech:el.getAttribute('data-speech')})).slice(0,40));
     const custom=candidates.filter({hasText:/\b(start|begin|new battle|play)\b/i}).first();
     if(await custom.count())start=custom;
     else {
      // Only select a positively identified start announcement, never a
      // random scan stop such as reset or exit.
      for(let n=0;n<12;n++){
       const latest=await child.evaluate(()=>window.__auditSpeech?.at(-1)?.text||'');
       if(/\b(start|begin|new battle|play game)\b/i.test(latest)&&!/how to play|tutorial|exit|resume|reset/i.test(latest)){
        await child.locator('body').press('Enter');
        gameplay.actions.push('Scanner: '+latest);
        break;
       }
       await child.locator('body').press('Space');await page.waitForTimeout(250);
      }
     }
    }
    // Use the actual scanner for Taxi: pointer clicks can be blocked by
    // the game overlay even when its button is visible.
    if(game.id==='taxi'){
     for(let n=0;n<18;n++){
      const before=await child.evaluate(()=>window.__auditSpeech.length);
      await child.locator('body').press('Space',{timeout:3000});
      await page.waitForTimeout(250);
      const fresh=await child.evaluate(n=>window.__auditSpeech.slice(n).at(-1)?.text||'',before);
      if(/^Learn to drive\. Practise a fare with no pressure\.$/i.test(fresh)){
       await child.locator('body').press('Enter',{timeout:3000});
       gameplay.actions.push('Scanner: '+fresh);break;
      }
     }
    }
    if(await start.count()||gameplay.actions.length){
     if(!gameplay.actions.length){const label=await start.innerText();await start.click({timeout:4000});gameplay.actions.push(label);}
     await page.waitForTimeout(900);
     for(let n=0;n<16;n++){
      await child.locator('body').press('Space',{timeout:3000});
      await page.waitForTimeout(180);
     }
     // Advance one more known, safe choice in each disposable game session.
     // Never select arbitrary highlighted controls.
     const nextLabels={office:/^Skip introduction$/i,taxi:/^Straight on(?:, GPS way)?$/i,deadsignal:/^Launch(?::.*)?$/i,pipes:/^Row 1$/i,merlin:/^Begin as Merlin$/i};
     const next=child.locator('button, [role="button"], [data-scan], [data-speech]').filter({visible:true}).filter({hasText:nextLabels[game.id]}).first();
     if(await next.count()){
      try{
       const label=await next.innerText();
       await next.click({timeout:3000});
       gameplay.actions.push(label);
       await page.waitForTimeout(800);
       for(let n=0;n<12;n++){await child.locator('body').press('Space',{timeout:3000});await page.waitForTimeout(180)}
      }catch(e){gameplay.nextBlocker=String(e)}
     }else {
      // Some games expose scanner speech rather than matching DOM labels.
      // Navigate only to a known spoken choice and select it with Enter.
      const spoken={taxi:/^Straight on, GPS way$/i,deadsignal:/^Launch: Full campaign, Standard\. Begin the expedition\.$/i,pipes:/^Row 1$/i};
      let selected=false;
      if(spoken[game.id]){
       for(let n=0;n<18;n++){
        const before=await child.evaluate(()=>window.__auditSpeech.length);
        await child.locator('body').press('Space',{timeout:3000});
        await page.waitForTimeout(250);
        const fresh=await child.evaluate(n=>window.__auditSpeech.slice(n).at(-1)?.text||'',before);
        if(spoken[game.id].test(fresh)){
         await child.locator('body').press('Enter',{timeout:3000});
         gameplay.actions.push('Scanner: '+fresh);
         selected=true;
         await page.waitForTimeout(900);
         for(let k=0;k<12;k++){await child.locator('body').press('Space',{timeout:3000});await page.waitForTimeout(180)}
         break;
        }
       }
      }
      if(!selected)gameplay.nextBlocker='No matching second-stage control or fresh scanner announcement';
     }
     gameplay.observed=await child.evaluate(()=>window.__auditSpeech||[]);
    }else {gameplay.blocker='No matching visible start button';gameplay.visibleButtons=await child.getByRole('button').filter({visible:true}).allTextContents();}
   }catch(e){gameplay.blocker=String(e)}
   // Preserve partial observations even when a later navigation step fails.
   gameplay.observed=await child.evaluate(()=>window.__auditSpeech||[]).catch(()=>gameplay.observed);
   gameplay.observed=gameplay.observed.map(request=>{
    const o=request.options;
    const bypass=o.force||o.voice||o.rate!=null||o.pitch!=null||o.volume!=null;
    let coverage='not-tested',reason;
    if(assets){try{narrationTokens(request.text,...assets);coverage='supported'}catch(e){coverage='unsupported';reason=e.message}}
    return {...request,bypass,coverage,reason};
   });
   gameplay.output=await child.evaluate(()=>window.__auditOutput||[]).catch(()=>[]);
   gameplay.output=gameplay.output.map(request=>{
    let coverage='not-tested',reason,chunks;
    if(assets){try{chunks=narrationTokens(request.text,...assets).length;coverage='supported'}catch(e){coverage='unsupported';reason=e.message}}
    return {...request,coverage,reason,chunks};
   });
   gameplay.summary={actions:gameplay.actions.length,requests:gameplay.observed.length,deviceOutput:gameplay.output.length,unsupported:gameplay.observed.filter(r=>r.coverage==='unsupported').length,bypassed:gameplay.observed.filter(r=>r.bypass).length,outputUnsupported:gameplay.output.filter(r=>r.coverage==='unsupported').length};
   console.log('Runtime speech summary '+game.id+': '+JSON.stringify(gameplay.summary));
   speechAudit.push(gameplay);
   console.log('Gameplay speech audit '+game.id+': '+JSON.stringify(gameplay));
   // Restore the second profile's exact preferences before persistence checks.
   await page.evaluate(p=>window.NarbeVoiceManager.updateSettings(p),secondVoice);
   // A03f: exercise the actual published game document, not a fixture.
   await page.evaluate(()=>window.NarbeScanManager.updateSettings({autoScan:false,parking:'off'}));
   await child.waitForFunction(()=>window.NarbeScanManager.getSettings().autoScan===false);
   const frameLocator=page.locator('#game');
   assert.equal(await frameLocator.getAttribute('title'),entry.title);
   assert.equal(await page.locator('#player').getAttribute('aria-label'),'Playing '+entry.title);
   assert.equal(await page.getByRole('button',{name:'Return to games from '+entry.title,exact:true}).count(),1);
   const help=await page.locator('#game-exit-help').textContent();
   assert.match(help,/Return to Hub or Exit/);
   assert.doesNotMatch(help,/\b(?:Space|Enter|Tab|Escape)\b/);
   // Capture real keyboard delivery at the window before game handlers.
   // No synthetic key events or fake game controls are inserted.
   await child.evaluate(()=>{
    window.__auditKeys=[];
    window.addEventListener('keydown',e=>window.__auditKeys.push({key:e.key,shift:e.shiftKey,trusted:e.isTrusted}),true);
    document.body.focus();
   });
   await child.locator('body').press('Space');
   assert.ok(await page.locator('#player').isVisible(),game.id+' Space unexpectedly left game');
   const keys=await child.evaluate(()=>window.__auditKeys);
   assert.ok(keys.some(e=>e.key===' '&&e.trusted),game.id+' Space not delivered to real game');
   await child.locator('body').press('Escape');
   // A game may implement its own plain-Escape exit; if so, record that
   // behaviour and relaunch before independently checking the hub shortcut.
   const plainEscapeExited=await page.locator('#menu').isVisible();
   if(plainEscapeExited){
    await page.locator('#menu [data-game="'+game.id+'"]').click();
    await page.getByRole('button',{name:'Play '+entry.title,exact:true}).click();
    child=await page.locator('#game').elementHandle().then(el=>el.contentFrame());
    await child.waitForURL(url=>url.origin===origin&&url.pathname.startsWith(entry.path),{timeout:30000});
    await child.waitForFunction(()=>window.NarbeScanManager?.getSettings?.().autoScan===false,null,{timeout:20000});
   }
   const oldFrame=await page.locator('#game').elementHandle();
   await child.locator('body').press('Shift+Escape');
   await page.locator('#menu').waitFor({timeout:10000});
   assert.equal(await page.locator('#player').isVisible(),false);
   const card=page.locator('#menu [data-game="'+game.id+'"]');
   assert.ok(await card.evaluate(b=>b===document.activeElement&&b.classList.contains('scanned')),game.id+' did not restore keyboard focus and scan highlight');
   assert.equal(await page.locator('#game').getAttribute('title'),'Selected game');
   assert.equal(await oldFrame.evaluate(e=>e.isConnected),false,game.id+' old iframe retained');
   assert.equal(await page.locator('#game').evaluate(e=>e.contentWindow.location.href),'about:blank');
   await page.waitForTimeout(150);
   await page.keyboard.press('Tab');
   assert.ok(await page.evaluate(()=>document.querySelector('#menu').contains(document.activeElement)||document.activeElement===document.body),game.id+' focus trapped after exit');
   console.log('PASS '+game.id+' live keyboard delivery, named frame, Shift+Escape, focus restoration and frame disposal; game-owned Escape exit='+plainEscapeExited);
   await page.reload();
   await showGamePage(page,game.id);
   await page.locator('#menu .comic-game').filter({has:page.locator('strong',{hasText:entry.title})}).first().waitFor();
   assert.equal((await awards())[0].length,expected);
   assert.deepEqual((await awards()).slice(2),[[],[]]);
   for(const [k,v] of Object.entries(secondVoice))assert.equal(await page.evaluate(k=>window.NarbeVoiceManager.getSettings()[k],k),v,game.id+' speech after reload '+k);
   await page.locator('#menu button').filter({hasText:'Select profile'}).click();
   await page.locator('#profile-controls button').filter({hasText:'Player 1'}).click();
   for(const [k,v] of Object.entries(changed))assert.equal(await page.evaluate(k=>window.NarbeVoiceManager.getSettings()[k],k),v,game.id+' restored speech profile '+k);
   assert.deepEqual(await page.evaluate(()=>{const d=document.documentElement.dataset;return [d.contrast,d.largeText,d.motion,d.highlight]}),['high','true','reduced','cyan'],game.id+' display profile restoration');
   console.log('PASS '+game.id+' speech preferences, profile isolation and reload');
   console.log('PASS '+game.id+' achievement UI, profile isolation and reload');
   console.log('PASS '+game.id+' live manifest, iframe startup, shared settings both directions, exit message');
  }catch(error){failures.push(game.id+': '+error.message);console.error(failures.at(-1));await page.screenshot({path:'hub-audit/failure-'+game.id+'.png'}).catch(()=>{});}
  finally{await page.unrouteAll({behavior:'wait'});await page.close()}
 }
}finally{await browser.close();server.close()}
await writeFile('hub-audit/game-speech-requests.json',JSON.stringify(speechAudit,null,2));
await writeFile('hub-audit/game-display-preferences.json',JSON.stringify(displayAudit,null,2));
await writeFile('hub-audit/game-layout-report.json',JSON.stringify({scope:'Live game entry screens; geometry observations for DOM controls, not a complete gameplay or WCAG audit. Canvas controls require manual review.',results:layoutAudit},null,2));
assert.equal(layoutAudit.length,games.length*8,'Incomplete live game layout sampling');
assert.deepEqual(failures,[]);
