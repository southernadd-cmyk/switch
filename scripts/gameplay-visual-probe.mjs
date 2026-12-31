import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

// Expanded baseline, not a zero-findings gate. The existing native keyboard tests
// remain mandatory; this adds explicit, comparable evidence at real game states.
export const publishedGameplayGames=Object.freeze({
 bass:'/bass/',broom:'/broom/','football-manager':'/footballManager/',headswap:'/headswap/',
 'hell-descent':'/doom/','ink-ember':'/ink-ember-unity/',scree:'/scree/','swamp-gate':'/swamp-gate/',
 unremembered:'/scp/',civ2:'/civ2/','the-goblins-rest':'/goblins-rest/','clockwork-nightingale':'/clockwork-nightingale-playtest/',
 scrapzilla:'/scrapzilla/','far-lantern':'/far-lantern/',thornmoot:'/thornmoot/','dr-gary-pringle':'/afterstep-play/'
});
export const checkpoints = Object.freeze({
 taxi:['driving-settings','junction-start','driving-pause','junction-arrival'],
 pipes:['tutorial','board-rows','placement-cell','board-detail','round-result'],
 office:['settings','career-desk','free-agents','sign-confirmation','post-signing'],
 merlin:['tutorial-confirmation','spell-selection','square-information','rival-pause','movement'],
 deadsignal:['display-settings','bridge','navigation','jump-confirmation','encounter','pause'],
 bass:['room-actions','walk-or-point','choose-map-row'],
 broom:['first-room','word-picker','room-solved'],
 'football-manager':['club-selection','club-office','squad-selection'],
 headswap:['fighter-selection','first-fight-lesson','battle','battle-pause'],
 'hell-descent':['opening-briefing','exploration','pause'],
 'ink-ember':['puzzle-turn','puzzle-row','puzzle-pause'],
 scree:['practice-intro','practice-race','race-options'],
 'swamp-gate':['night-rules','toad-decision','toad-comparison'],
 unremembered:['opening-orders','commander-view','commander-actions'],
 civ2:['engine-menu','first-turn','unit-orders'],
 'the-goblins-rest':['hire-helper','buy-stock','daily-special','first-service'],
 'clockwork-nightingale':['landing','chorus','placing','solved'],
 scrapzilla:['salvage','garage','yard-fight','fight-menu'],
 'far-lantern':['title','story','station','market'],
 thornmoot:['title','story','first-vote','notebook'],
 'dr-gary-pringle':['title','story','first-room','options']
});
export const conditions = Object.freeze(['desktop','compact-853x480','reflow-320','text-spacing','text-200-proxy','forced-colours']);

function round(n){return Math.round(n*100)/100}
export function summarize(sample){
 const controls=sample.controls;
 return {
  controls:controls.length,
  frameUnavailable:sample.frameVisible===false||sample.viewport.some(n=>n===0),
  below24:controls.filter(c=>c.rect[2]<24||c.rect[3]<24).length,
  outsideViewport:controls.filter(c=>c.outside).length,
  fullyOutsideViewport:controls.filter(c=>c.fullyOutside).length,
  noVisibleHit:controls.filter(c=>!c.fullyOutside&&c.hitSamples===0&&c.testedSamples>0).length,
  clippedLabel:controls.filter(c=>c.clippedLabel).length,
  horizontalOverflow:sample.document[0]>sample.viewport[0]+1,
  verticalOverflow:sample.document[1]>sample.viewport[1]+1,
  missingFocus:!sample.focus,
  focusNoVisibleHit:!!sample.focus&&sample.focus.testedSamples>0&&sample.focus.hitSamples===0,
  enlargementNotApplied:Math.max(sample.enlargedRequested||0,sample.enlargedElements||0)>(sample.enlargedVerified||0)
 };
}

// Evaluated in the genuine game iframe. No game-specific state or engine
// methods are changed. Counts express review candidates, not criterion verdicts.
export function measureGameplay(){
 const root=document.documentElement;
 const viewport=[innerWidth,innerHeight];
 const round=n=>Math.round(n*100)/100;
 const visible=e=>{
  if(!e.getClientRects().length||e.closest('[hidden],[inert]'))return false;
  const s=getComputedStyle(e),r=e.getBoundingClientRect();
  return s.visibility==='visible'&&s.display!=='none'&&r.width>0&&r.height>0;
 };
 const name=e=>(e.getAttribute('aria-label')||e.innerText||e.getAttribute('title')||e.getAttribute('alt')||e.getAttribute('placeholder')||e.id||'').trim().replace(/\s+/g,' ').slice(0,180);
 function geometry(e){
  const r=e.getBoundingClientRect(),s=getComputedStyle(e);
  const points=[[.5,.5],[.2,.2],[.8,.2],[.2,.8],[.8,.8]].map(([x,y])=>[r.left+r.width*x,r.top+r.height*y]);
  let testedSamples=0,hitSamples=0;
  for(const [x,y] of points){
   if(x<0||y<0||x>=innerWidth||y>=innerHeight)continue;
   testedSamples++;
   const hit=document.elementFromPoint(x,y);
   if(hit&&(hit===e||e.contains(hit)))hitSamples++;
  }
  const clipped=(['hidden','clip'].includes(s.overflowX)&&e.scrollWidth>e.clientWidth+1)||
    (['hidden','clip'].includes(s.overflowY)&&e.scrollHeight>e.clientHeight+1);
  // Scrollable/off-screen is not necessarily inaccessible. Include ancestor
  // overflow and label clipping hints so reviewers can assess reachability.
  const clippingAncestors=[];
  for(let a=e.parentElement;a&&a!==root;a=a.parentElement){
   const st=getComputedStyle(a);
   if(['auto','scroll','hidden','clip'].includes(st.overflowX)||['auto','scroll','hidden','clip'].includes(st.overflowY)){
    clippingAncestors.push({tag:a.tagName,id:a.id||null,overflow:[st.overflowX,st.overflowY]});
   }
  }
  return {name:name(e),id:e.id||null,tag:e.tagName,role:e.getAttribute('role'),
    ariaHidden:!!e.closest('[aria-hidden="true"]'),
    rect:[r.x,r.y,r.width,r.height].map(round),
    outside:r.left< -1||r.top< -1||r.right>innerWidth+1||r.bottom>innerHeight+1,
    fullyOutside:r.right<=0||r.bottom<=0||r.left>=innerWidth||r.top>=innerHeight,
    testedSamples,hitSamples,clippingAncestors,
    clippedLabel:!!name(e)&&clipped,
    fontSize:s.fontSize,foreground:s.color,background:s.backgroundColor,
    outline:{style:s.outlineStyle,width:s.outlineWidth,color:s.outlineColor},boxShadow:s.boxShadow,
    focusVisible:e.matches(':focus-visible')};
 }
 const selector='button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=checkbox],[role=radio],[role=switch],[role=slider],[role=tab],[role=menuitem],[tabindex],[data-scan]';
 const all=[...document.querySelectorAll(selector)].filter(visible)
  .filter(e=>!e.matches(':disabled,[aria-disabled=true]')&&(e.matches('button,a[href],input,select,textarea,summary,[role=button],[role=link],[role=checkbox],[role=radio],[role=switch],[role=slider],[role=tab],[role=menuitem],[data-scan]')||e.tabIndex>=0));
 // Keep the actionable inner control if a wrapping custom control duplicates it.
 const nodes=all.filter(e=>!all.some(other=>other!==e&&e.contains(other)&&other.matches('button,a[href],input,select,textarea')));
 const active=document.activeElement;
 const scroller=document.scrollingElement||root;
 const enlarged=[...document.querySelectorAll('[data-wcag02-probe-size]')].map(e=>{
  const baseline=Number(e.getAttribute('data-wcag02-probe-size'));
  const actual=parseFloat(getComputedStyle(e).fontSize);
  return {name:name(e),tag:e.tagName,id:e.id||null,baseline,expected:baseline*2,actual,
   visible:visible(e),control:!!e.closest(selector),verified:Math.abs(actual-baseline*2)<.15};
 });
 return {viewport,document:[scroller.scrollWidth,scroller.scrollHeight],title:document.title,
  headings:[...document.querySelectorAll('h1,h2,[role=heading]')].filter(visible).map(name).filter(Boolean).slice(0,8),
  devicePixelRatio,forcedColours:matchMedia('(forced-colors: active)').matches,
  controls:nodes.map(geometry),canvasCount:[...document.querySelectorAll('canvas')].filter(visible).length,
  focus:active&&active!==document.body&&active!==root&&visible(active)?geometry(active):null,
  bodyStyle:{fontSize:getComputedStyle(document.body).fontSize,lineHeight:getComputedStyle(document.body).lineHeight,
   letterSpacing:getComputedStyle(document.body).letterSpacing,wordSpacing:getComputedStyle(document.body).wordSpacing},
  enlargedElements:enlarged.length,
  enlargedVerified:enlarged.filter(e=>e.verified).length,
  enlargedControlTargets:enlarged.filter(e=>e.control).length,
  enlargedControlVerified:enlarged.filter(e=>e.control&&e.verified).length,
  enlargementMismatches:enlarged.filter(e=>!e.verified).slice(0,30)};
}

async function settle(frame){
 await frame.evaluate(async()=>{
  await Promise.race([document.fonts.ready,new Promise(resolve=>setTimeout(resolve,2000))]);
  await Promise.race([new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))),new Promise(resolve=>setTimeout(resolve,600))]);
 });
}

// This is an artificial text-size stress test, not actual browser zoom. Use
// original computed sizes so nested percentage/em values do not compound.
// Apply only to visible text-bearing nodes and editable form controls.
// Run in the frame: take every baseline before changing any node. A
// stylesheet selector can lose to ID-specific or inline !important rules.
// Inline important is a temporary stress override, not a production style
// change or evidence that browser text zoom works.
export function applyTextProbe(){
 const targets=[...document.body.querySelectorAll('*')].filter(e=>{
  if(!(e instanceof HTMLElement)||!e.getClientRects().length||e.closest('[hidden],[inert]'))return false;
  const s=getComputedStyle(e);
  if(s.visibility!=='visible'||s.display==='none')return false;
  return e.matches('input:not([type=hidden]),textarea,select')||[...e.childNodes].some(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim());
 });
 const records=targets.map(e=>({e,size:parseFloat(getComputedStyle(e).fontSize),
  original:e.style.getPropertyValue('font-size'),priority:e.style.getPropertyPriority('font-size'),
  hadStyle:e.hasAttribute('style'),marker:e.getAttribute('data-wcag02-probe-size')}))
  .filter(x=>Number.isFinite(x.size)&&x.size>0);
 if(!records.length)throw Error('text-size proxy found no rendered text');
 for(const record of records){
  const {e,size}=record;
  e.setAttribute('data-wcag02-probe-size',String(size));
  e.style.setProperty('font-size',String(size*2)+'px','important');
  record.applied=e.style.getPropertyValue('font-size');
 }
 return records;
}

export function restoreTextProbe(records){
 for(const {e,original,priority,hadStyle,marker,applied} of records){
  // Do not revert an unrelated font-size update made by the running game.
  if(e.style.getPropertyValue('font-size')===applied&&e.style.getPropertyPriority('font-size')==='important'){
   if(original)e.style.setProperty('font-size',original,priority);
   else e.style.removeProperty('font-size');
  }
  if(!hadStyle&&!e.style.length)e.removeAttribute('style');
  if(marker===null)e.removeAttribute('data-wcag02-probe-size');
  else e.setAttribute('data-wcag02-probe-size',marker);
 }
}

// The live WebGL iframe can return stale computed styles until Chromium
// produces a compositor frame. The failed Taxi artifact showed enlarged
// text in PNGs but the pre-screenshot DOM inventory had the old sizes.
// Capture the rendered condition first, then inventory the same condition.
export async function captureRenderedGameplay(page,frame,screenshot){
 await page.screenshot({path:screenshot,timeout:15000});
 return frame.evaluate(measureGameplay);
}

export function validateReport(report,game){
 assert.equal(report.game,game);
 assert.deepEqual(report.checkpoints,checkpoints[game]);
 assert.deepEqual(report.conditions,conditions);
 assert.equal(report.samples.length,checkpoints[game].length*conditions.length,game+' incomplete sample count');
 const names=new Set(report.samples.map(s=>s.checkpoint+'|'+s.condition));
 assert.equal(names.size,report.samples.length,game+' duplicated sample');
 for(const checkpoint of checkpoints[game])for(const condition of conditions){
  const row=report.samples.find(s=>s.checkpoint===checkpoint&&s.condition===condition);
  assert.ok(row,game+' missing '+checkpoint+'/'+condition);
  assert.ok(row.observed.viewport.every(n=>Number.isFinite(n)&&n>=0),game+' invalid frame viewport');
  assert.ok(Array.isArray(row.observed.controls),game+' missing control inventory');
  assert.deepEqual(row.summary,summarize(row.observed));
  assert.ok(row.screenshot?.endsWith('.png'),game+' missing screenshot reference');
  if(condition==='desktop')assert.ok(row.observed.controls.length&&row.observed.viewport.every(n=>n>0)&&row.observed.frameVisible!==false,game+' empty desktop control inventory at '+checkpoint);
  if(condition==='forced-colours')assert.equal(row.observed.forcedColours,true,game+' forced colours was not applied');
  if(condition==='text-spacing'){
   const {fontSize,lineHeight,letterSpacing,wordSpacing}=row.observed.bodyStyle;
   const size=parseFloat(fontSize);
   assert.ok(size>0&&parseFloat(lineHeight)>=1.5*size-.1&&parseFloat(letterSpacing)>=.12*size-.1&&parseFloat(wordSpacing)>=.16*size-.1,game+' '+checkpoint+' text spacing not applied '+JSON.stringify(row.observed.bodyStyle));
  }
  if(condition==='text-200-proxy'){
   const o=row.observed;
   assert.ok(o.enlargedElements>0&&o.enlargedVerified>0,game+' '+checkpoint+' enlarged text probe not applied '+JSON.stringify(o.enlargementMismatches));
   if(o.enlargedControlTargets>0)assert.ok(o.enlargedControlVerified>0,game+' '+checkpoint+' no control text enlarged');
  }
 }
 return report;
}

export function createGameplayVisualAudit(game){
 assert.ok(checkpoints[game],'unknown game '+game);
 const report={schemaVersion:1,game,scope:(publishedGameplayGames[game]?'Real published switch-mode Hub journey via genuine visible player controls.':'Real native-keyboard Hub journey.')+' Representative gameplay states; geometry observations and CSS stress probes, not full WCAG verdicts.',
  checkpoints:checkpoints[game],conditions,samples:[]};
 const dir='hub-audit/gameplay-visual';
 const write=async()=>{await mkdir(dir,{recursive:true});await writeFile(dir+'/'+game+'.json',JSON.stringify(report,null,2))};
 return {
  has:checkpoint=>report.samples.some(s=>s.checkpoint===checkpoint),
  async capture(page,frame,checkpoint){
   assert.ok(checkpoints[game].includes(checkpoint),'unexpected gameplay checkpoint '+game+'/'+checkpoint);
   assert.ok(!report.samples.some(s=>s.checkpoint===checkpoint),'duplicate gameplay checkpoint '+game+'/'+checkpoint);
   const original=page.viewportSize();
   assert.ok(original,'viewport must be explicit');
   const forced=await frame.evaluate(()=>matchMedia('(forced-colors: active)').matches);
   await mkdir(dir,{recursive:true});
   try{
    for(const condition of conditions){
     const viewport=condition==='compact-853x480'?{width:853,height:480}:condition==='reflow-320'?{width:320,height:720}:original;
     await page.setViewportSize(viewport);
     await page.emulateMedia({forcedColors:condition==='forced-colours'?'active':forced?'active':'none'});
     await settle(frame);
     let style,enlargement;
     try{
      if(condition==='text-spacing')style=await frame.addStyleTag({content:'*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}'});
      if(condition==='text-200-proxy')enlargement=await frame.evaluateHandle(applyTextProbe);
      await settle(frame);
      const screenshot=dir+'/'+game+'-'+checkpoint+'-'+condition+'.png';
      const observed=await captureRenderedGameplay(page,frame,screenshot);
      if(enlargement)observed.enlargedRequested=await enlargement.evaluate(records=>records.length);
      const iframe=await page.locator('#game').boundingBox();
      observed.frameVisible=!!iframe&&iframe.width>0&&iframe.height>0;
      const url=new URL(frame.url());url.search='';url.hash='';
      const row={checkpoint,condition,hostViewport:[viewport.width,viewport.height],
       iframe:iframe?[iframe.x,iframe.y,iframe.width,iframe.height].map(round):null,url:url.href,
       observed,summary:summarize(observed),screenshot};
      report.samples.push(row);
      console.log('WCAG-02a '+game+'/'+checkpoint+'/'+condition+' '+JSON.stringify(row.summary));
     }finally{
      if(style)await style.evaluate(e=>e.remove());
      if(enlargement){try{await enlargement.evaluate(restoreTextProbe)}finally{await enlargement.dispose()}}
     }
    }
   }finally{
    await page.setViewportSize(original);
    await page.emulateMedia({forcedColors:forced?'active':'none'});
    await settle(frame);
    await write();
   }
  },
  async finish(){await write();validateReport(report,game)}
 };
}
