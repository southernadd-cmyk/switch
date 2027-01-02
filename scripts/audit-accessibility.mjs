import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const root=resolve('site'), output=resolve('hub-audit');
await mkdir(output,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(!path.startsWith('/switch/'))throw Error('Outside hub');
  const file=resolve(root,path.slice(8)||'index.html');
  if(!file.startsWith(root+sep))throw Error('Outside root');
  res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});
  res.end(await readFile(file));
 }catch{if(!res.headersSent)res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch(), results=[];
const axeSource=require.resolve('axe-core/axe.min.js');
async function inspect(page,screen,config){
 await page.evaluate(()=>document.fonts.ready);
 if(!await page.evaluate(()=>!!window.axe))await page.addScriptTag({path:axeSource});
 const axe=await page.evaluate(async()=>{const r=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']},rules:{region:{enabled:true},'empty-heading':{enabled:true}}});
  // Game cards must be named by all their visible text. Other buttons keep their help text in a description.
  if(!document.querySelector('#welcome').open&&!document.querySelector('#home').hidden)r.violations.push(...(await window.axe.run('#home .station-card',{runOnly:{type:'rule',values:['label-content-name-mismatch']}})).violations);
  if(!document.querySelector('#menu').hidden)r.violations.push(...(await window.axe.run('#menu .comic-game',{runOnly:{type:'rule',values:['label-content-name-mismatch']}})).violations);
  return {violations:r.violations.map(v=>({id:v.id,impact:v.impact,description:v.description,helpUrl:v.helpUrl,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),incomplete:r.incomplete.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))}});
 const layout=await page.evaluate(()=>{
  const modal=document.querySelector('#welcome[open]');
  const visible=e=>(!modal||modal.contains(e))&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
  const controls=[...document.querySelectorAll('button,a[href],input,select,textarea,[tabindex="0"]')].filter(visible);
  const speechLabels=controls.map(e=>e.dataset.speech).filter(Boolean);
  const measurements=controls.map(e=>{const r=e.getBoundingClientRect();return {name:e.innerText||e.getAttribute('aria-label')||e.id,tag:e.tagName,width:r.width,height:r.height,x:r.x,y:r.y,right:r.right,bottom:r.bottom,small:r.width<24||r.height<24,clipped:r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5}});
  // Font ink can extend past a line box without being clipped. Measure rendered
  // text fragments against the actual clipping boundary, not scrollHeight on
  // a non-scrolling label. Retain the box metrics for manual diagnosis.
  const labels=controls.flatMap(e=>[...e.querySelectorAll('strong,small')].filter(visible).map(label=>{
   const b=e.getBoundingClientRect(),r=label.getBoundingClientRect();
   const range=document.createRange();range.selectNodeContents(label);
   const fragments=[...range.getClientRects()].filter(rect=>rect.width>0&&rect.height>0);
   const outside=rect=>rect.left<b.left+e.clientLeft-1||rect.right>b.left+e.clientLeft+e.clientWidth+1||rect.top<b.top+e.clientTop-1||rect.bottom>b.top+e.clientTop+e.clientHeight+1;
   const clipped=outside(r)||fragments.some(outside);
   return {text:label.innerText,clipped,box:{width:r.width,height:r.height},scroll:{width:label.scrollWidth,height:label.scrollHeight},fragments:fragments.map(rect=>({x:rect.x,y:rect.y,width:rect.width,height:rect.height}))};
  }));
  const focus=[];
  for(const e of controls){e.focus({preventScroll:true});const r=e.getBoundingClientRect(),s=getComputedStyle(e);const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);focus.push({name:e.innerText||e.id,focused:document.activeElement===e,outline:s.outlineStyle,outlineWidth:s.outlineWidth,outlineColor:s.outlineColor,obscured:!hit||!e.contains(hit)})}
  document.activeElement?.blur();
  return {width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,modalOverflow:modal?modal.scrollHeight-modal.clientHeight:0,measurements,labels,focus,speechLabels};
 });
 const semantics=await page.evaluate(()=>{
  const modal=document.querySelector('#welcome[open]');
  const visible=e=>(!modal||modal.contains(e))&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
  const issues=[];
  const names=[...document.querySelectorAll('button.game')].filter(visible).map(b=>{
   const ids=(b.getAttribute('aria-labelledby')||'').split(/\s+/).filter(Boolean);
   const name=ids.map(id=>document.getElementById(id)?.textContent||'').join(' ').trim();
   const label=b.querySelector('strong')?.textContent.trim();
   // The game name includes visible title, genre tags and catalogue summary.
   const tags=[...b.querySelectorAll('.genre-tag')].map(tag=>tag.textContent.trim());
   const blurb=b.querySelector('.game-blurb,.station-card small');
   const summary=blurb?[blurb.textContent.trim()]:[];
   const shown=(b.dataset.game&&matchMedia('(min-width:601px) and (max-height:500px)').matches?[label,...summary,...tags]:[label,...tags,...summary]).join(' ');
   if(!name||name!==shown)issues.push('control-name:'+label);
   for(const id of (b.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean))if(!document.getElementById(id)?.textContent.trim())issues.push('missing-description:'+id);
   if(b.dataset.game&&!b.getAttribute('aria-description'))issues.push('missing-game-description:'+b.dataset.game);
   return {name,description:b.getAttribute('aria-description')||b.getAttribute('aria-describedby')};
  });
  for(const region of [...document.querySelectorAll('main>section')].filter(visible)){
   const id=region.getAttribute('aria-labelledby');
   if(!(id?document.getElementById(id)?.textContent.trim():region.getAttribute('aria-label')))issues.push('unnamed-region:'+region.id);
  }
  // Checkers that read the raw page also see headings in panels that are still hidden.
  for(const h of document.querySelectorAll('h1,h2,h3,h4,h5,h6'))if(!h.textContent.trim())issues.push('empty-heading:'+h.id);
  return {issues,names};
 });
 const content=await page.evaluate(()=>{
  // Every rendered line of text, not only button labels: it must sit inside each
  // clipping ancestor, be reachable by scrolling, and not be drawn over other text.
  const out=[],lines=[],modal=document.querySelector('#welcome[open]'),walker=document.createTreeWalker(modal||document.body,NodeFilter.SHOW_TEXT);
  const scrolls=v=>/auto|scroll/.test(v);
  const pageScrolls=getComputedStyle(document.body).overflowY!=='hidden';
  for(let node;node=walker.nextNode();){
   const e=node.parentElement;
   if(!node.data.trim()||e.closest('.sr-announcement,script,style')||!e.getClientRects().length||getComputedStyle(e).visibility==='hidden')continue;
   const range=document.createRange();range.selectNodeContents(node);
   const size=parseFloat(getComputedStyle(e).fontSize),text=node.data.trim().slice(0,60);
   let scroller=false,lost=false;
   for(const r of range.getClientRects()){
    if(r.width<1)continue;
    // Compare the letters, not the empty leading around them.
    const middle=(r.top+r.bottom)/2,box={left:r.left,right:r.right,top:middle-size*.4,bottom:middle+size*.4};
    let inScroller=false;
    for(let a=e;a&&a!==document.body;a=a.parentElement){
     const s=getComputedStyle(a),b=a.getBoundingClientRect();
     if(scrolls(s.overflowY)){inScroller=true;break}
     if((s.overflowY!=='visible'&&(box.top<b.top-1||box.bottom>b.bottom+1))||(s.overflowX!=='visible'&&(box.left<b.left-1||box.right>b.right+1)))lost=true;
    }
    if(!inScroller&&!pageScrolls&&(box.top<-1||box.bottom>innerHeight+1))lost=true;
    if(!inScroller)lines.push({...box,e,text});
   }
   if(lost)out.push('lost-text:'+text);
  }
  const overlaps=new Set();
  for(let i=0;i<lines.length;i++)for(let j=i+1;j<lines.length;j++){
   const a=lines[i],b=lines[j];if(a.e===b.e||a.e.contains(b.e)||b.e.contains(a.e))continue;
   if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)overlaps.add('overlap:'+a.text+' / '+b.text);
  }
  const mains=[...document.querySelectorAll('main,[role=main]')].filter(e=>e.getClientRects().length).length;
  if(!modal&&mains!==1)out.push('main-landmarks:'+mains);
  const panel=modal||[...document.querySelectorAll('main>section')].filter(e=>e.getClientRects().length).at(-1);
  if(!panel?.querySelector('h2'))out.push('no-heading:'+panel?.id);
  return [...out,...overlaps];
 });
 const issues=[...content,...semantics.issues,...axe.violations.map(v=>'axe:'+v.id),...layout.measurements.filter(v=>v.small).map(v=>'target:'+v.name),...layout.measurements.filter(v=>v.clipped&&config.desktop).map(v=>'viewport:'+v.name),...layout.labels.filter(v=>v.clipped).map(v=>'label:'+v.text),...layout.focus.filter(v=>!v.focused||v.obscured&&config.desktop).map(v=>'focus:'+v.name)];
 if(layout.scrollWidth>layout.width+1)issues.push('horizontal-scroll');
 if(config.desktop&&layout.scrollHeight>layout.height+1&&screen!=='welcome')issues.push('vertical-scroll');
 if(screen==='welcome'&&!config.largeText&&!config.textSpacing&&(config.desktop||config.name==='mobile')&&layout.modalOverflow>1)issues.push('welcome-scroll');
 results.push({config,screen,issues,axe,layout,semantics});
 if(issues.length)await page.screenshot({path:output+'/a11y-'+config.name+'-'+screen+'.png',fullPage:true});
 console.log(config.name,screen,issues.length?issues.join('; '):'PASS');
}
const configurations=[
 {name:'desktop',width:1280,height:720,desktop:true},
 {name:'compact',width:1024,height:768,desktop:true},
 {name:'wide-short',width:1753,height:772,desktop:true},
 {name:'tablet',width:768,height:1024,desktop:true},
 {name:'mobile',width:390,height:844,desktop:false},
 {name:'large-contrast',width:1280,height:720,desktop:true,largeText:true,highContrast:true},
 {name:'compact-large',width:1024,height:768,desktop:true,largeText:true,highContrast:true},
 {name:'mobile-large',width:390,height:844,desktop:false,largeText:true,highContrast:true},
 {name:'reflow-320',width:320,height:720,desktop:false,largeText:true},
 {name:'zoom-200-equivalent',width:640,height:360,desktop:false},
 {name:'forced-colours',width:1280,height:720,desktop:true,forcedColors:'active'},
 {name:'zoom-400-equivalent',width:320,height:256,desktop:false},
 {name:'zoom-400-large',width:320,height:256,desktop:false,largeText:true,highContrast:true},
 {name:'text-spacing',width:1280,height:720,desktop:false,textSpacing:true},
 {name:'text-spacing-compact',width:1024,height:768,desktop:false,textSpacing:true},
 {name:'text-spacing-tablet',width:768,height:1024,desktop:false,textSpacing:true},
 {name:'text-spacing-zoom',width:640,height:360,desktop:false,textSpacing:true},
 {name:'text-spacing-large',width:1280,height:720,desktop:false,textSpacing:true,largeText:true},
 {name:'text-spacing-mobile',width:390,height:844,desktop:false,textSpacing:true},
 {name:'reduced-motion',width:1280,height:720,desktop:true,reducedMotion:'reduce'},
 {name:'zoom-library-125',width:1400,height:622,desktop:true,largeText:true,libraryOnly:true},
 {name:'zoom-library-150',width:1170,height:518,desktop:true,largeText:true,libraryOnly:true},
 {name:'zoom-library-contrast',width:1024,height:501,desktop:true,largeText:true,highContrast:true,libraryOnly:true}
];
try{
 // Each configuration has its own page and storage. A few run side by side.
 const queue=[...configurations];
 const worker=async()=>{for(let config;config=queue.shift();){
  const page=await browser.newPage({viewport:{width:config.width,height:config.height},forcedColors:config.forcedColors||'none',reducedMotion:config.reducedMotion||'no-preference'});
  page.setDefaultTimeout(8000);
  try{
   // The same long voice name on every machine, whether or not it has speech installed.
   await page.addInitScript(()=>{const voice={name:'Microsoft George - English (United Kingdom)',lang:'en-GB',default:true,localService:true,voiceURI:'george'};try{Object.defineProperty(speechSynthesis,'getVoices',{value:()=>[voice]})}catch{}});
   await page.addInitScript(p=>localStorage.setItem('switch-hub-v1',JSON.stringify(p)),{ttsEnabled:false,autoScan:false,largeText:!!config.largeText,highContrast:!!config.highContrast});
   await page.goto('http://127.0.0.1:'+server.address().port+'/switch/');
   await page.locator('#home .station-primary').waitFor();
   // WCAG 1.4.12: every override at once, applied the way a user style sheet would.
   if(config.textSpacing)await page.addStyleTag({content:'*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}'});
   const click=async(s,label)=>page.locator(s+' button').filter({has:page.locator('strong').filter({hasText:label})}).first().click();
   if(config.forcedColors)assert.equal(await page.evaluate(()=>matchMedia('(forced-colors: active)').matches),true);
   if(config.reducedMotion)assert.equal(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),true);
   const modal=page.locator('#welcome');await modal.waitFor({state:'visible'});
   if(!config.libraryOnly)await inspect(page,'welcome',config);
   await modal.getByRole('button',{name:'Enter the Hub',exact:true}).click();await modal.waitFor({state:'hidden'});
   if(!config.libraryOnly)await inspect(page,'home',config);
   await page.locator('#home .station-primary').click();
   await page.waitForFunction(()=>document.querySelector('#menu .comic-game'));
   await inspect(page,'menu',config);
   if(config.libraryOnly)assert.ok(await page.locator('.console-preview').isVisible(),'Zoomed desktop retains console preview');
   // Exercise the real manual scan path (the same paint function as auto scan).
   // The status text must not change any menu panel or game card geometry.
   const geometry=()=>page.evaluate(()=>[...document.querySelectorAll('#menu, #menu .comic-navigation, #menu .comic-gallery, #menu .comic-game, #status')].map(e=>{const r=e.getBoundingClientRect();return [r.x+scrollX,r.y+scrollY,r.width,r.height].map(v=>Math.round(v*10)/10)}));
   const baseline=await geometry();
   const stops=await page.locator('#menu button').count();
   const visited=new Set();
   for(let i=0;i<=stops;i++){
    await page.keyboard.press('Space');
    await page.waitForTimeout(160);
    const selected=await page.locator('#menu button.scanned').evaluateAll(els=>els.map(e=>e.dataset.game||e.dataset.status));
    for(const id of selected)visited.add(id);
    assert.deepEqual(await geometry(),baseline,config.name+' menu shifted during scan: '+selected.join(', '));
   }
   const visibleIds=await page.locator('#menu .comic-game').evaluateAll(bs=>bs.map(b=>b.dataset.game));
   for(const id of visibleIds)assert.ok(visited.has(id),config.name+' gallery missed '+id);
   if(config.name==='mobile')assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),'Default mobile menu must fit');
   console.log(config.name,'PASS menu geometry stable through '+visited.size+' scan stops');
   if(config.libraryOnly)continue; // targeted library coverage at short desktop sizes; full suite above is unchanged
   await click('#menu','Select profile');await inspect(page,'profiles',config);await click('#profile-controls','Back to games');
   await click('#menu','Accessibility settings');await inspect(page,'settings',config);
   await click('#settings','Set up switches');await inspect(page,'switch-setup',config);
   await click('#switch-setup-controls','Next + Select');await inspect(page,'switch-setup-trial',config);
   await click('#mode-check-controls','Go back');await click('#switch-setup-controls','Back');
   await click('#settings','Advanced accessibility');await inspect(page,'advanced-display',config);
   await click('#advanced-controls','Speech options');await inspect(page,'advanced-speech',config);
   await click('#advanced-controls','Enhanced voices');await inspect(page,'advanced-enhanced',config);
   await click('#advanced-controls','Speech options');await click('#advanced-controls','Display options');await click('#advanced-controls','Scanning options');await inspect(page,'advanced-scan',config);
   await click('#advanced-controls','Back to settings');
   await click('#settings','Test and calibrate switches');await inspect(page,'calibration',config);await click('#calibration-controls','Choose switch keys');await inspect(page,'switch-keys',config);await click('#switch-keys-controls','Set both buttons');await inspect(page,'switch-keys-waiting',config);await click('#switch-keys-controls','Cancel');await click('#switch-keys-controls','Back to switch test');
   // Only a switch press opens the mode check, so let automatic scanning reach the button.
   const changeMode=()=>page.locator('#calibration-controls button').filter({hasText:'Change scanning mode'}).click();
   await changeMode();await page.locator('#calibration-controls button.scanned').filter({hasText:'Change scanning mode'}).waitFor();await page.keyboard.press('Enter');
   await inspect(page,'mode-check',config);await click('#mode-check-controls','Go back');await changeMode();
   await click('#calibration-controls','Back to settings');
   await click('#settings','Getting started');await inspect(page,'tutorial',config);await click('#tutorial-controls','Back to games');
   await click('#menu','Accessibility settings');
   await click('#settings','Teachers and carers');await inspect(page,'support',config);
   await click('#support-controls','Game guide');await click('#support-controls','All games');await inspect(page,'game-guide-list',config);
   await page.locator('#support-controls button').first().click();await inspect(page,'game-guide',config);await click('#support-controls','Back to list');await click('#support-controls','Back to game guide');await click('#support-controls','Back to parents');
   await click('#support-controls','Research');await inspect(page,'research-list',config);await page.locator('#support-controls button').first().click();await click('#support-controls','Next page');await inspect(page,'research',config);await click('#support-controls','Back to list');await click('#support-controls','Back to parents');
   await click('#support-controls','Back to settings');
   await click('#settings','Back to games');
   await click('#menu','About');await inspect(page,'about',config);await click('#support-controls','Accessibility statement');await inspect(page,'statement',config);await click('#support-controls','Back to About');await click('#support-controls','Back to games');
   await page.locator('#menu .comic-game').first().click();await inspect(page,'game-info',config);
   const infoTitle=await page.locator('#info-title').textContent();
   await click('#info-controls','Accessibility settings');await inspect(page,'info-settings',config);
   await click('#settings-controls','Back to game information');
   assert.equal(await page.locator('#info-title').textContent(),infoTitle,'Settings returns to the same game information');
   await click('#info-controls','Back to games');
   await click('#menu','Achievements');await inspect(page,'achievements',config);
  }catch(e){results.push({config,screen:'navigation',issues:[String(e)]});console.error(config.name,e)}
  finally{await page.close()}
 }};
 await Promise.all(Array.from({length:6},worker));
}finally{
 await browser.close();server.close();
 await writeFile(output+'/accessibility-report.json',JSON.stringify({scope:'Hub launcher only; automated WCAG rules and geometry heuristics, not certification. Mobile vertical scrolling is currently permitted. Reduced viewport approximates zoom reflow, not actual browser zoom. Forced colours and reduced motion are browser emulations.',results},null,2));
}
const navigationFailures=results.filter(r=>r.screen==='navigation');
assert.equal(navigationFailures.length,0,'Audit navigation failures; see accessibility-report.json');
assert.ok(results.length>=configurations.filter(c=>!c.libraryOnly).length*15+configurations.filter(c=>c.libraryOnly).length,'Incomplete audit coverage');
console.log('Measured',results.length,'screen/configuration combinations;',results.filter(r=>r.issues.length).length,'with findings.');
const issues=results.flatMap(r=>r.issues.map(issue=>r.config.name+'/'+r.screen+': '+issue));
assert.deepEqual(issues,[],'Accessibility regression findings; inspect the JSON report and screenshots');
