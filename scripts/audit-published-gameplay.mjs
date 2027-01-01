import assert from 'node:assert/strict';
import { readFile,mkdir } from 'node:fs/promises';
import { resolve,extname } from 'node:path';
import { chromium } from 'playwright';
import { showGamePage } from './catalogue-page.mjs';
import { publishedGames } from '../catalogue.js';
import { publishedGameplayGames,createGameplayVisualAudit } from './gameplay-visual-probe.mjs';

// Genuine published games in the actual built hub. The nine discovered
// games aren't in core.js: serve the audited discovery index so the CI build
// (which intentionally has an empty generated index) can launch them.
const origin='https://southernadd-cmyk.github.io',root=resolve('site');
const index=Object.entries(publishedGameplayGames).filter(([id])=>!publishedGames.some(entry=>entry.id===id)).map(([id,path])=>({id,path}));
const selected=process.env.HUB_GAMEPLAY_GAMES?.split(',')??Object.keys(publishedGameplayGames);
assert.ok(selected.length>0&&selected.every(id=>publishedGameplayGames[id]),'Unknown gameplay game');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
await mkdir('hub-audit',{recursive:true});
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],...(process.env.HUB_AUDIT_CHROMIUM?{executablePath:process.env.HUB_AUDIT_CHROMIUM}:{})});
const failures=[];
try{
 for(const id of selected){
  const context=await browser.newContext({viewport:{width:1280,height:720},reducedMotion:'reduce',serviceWorkers:'block'});
  const page=await context.newPage();
  const visual=createGameplayVisualAudit(id);
  try{
   await page.route(origin+'/switch/**',async route=>{
    const u=new URL(route.request().url());
    if(u.pathname==='/switch/catalogue-index.json')return route.fulfill({status:200,json:index});
    const file=resolve(root,'.'+(u.pathname==='/switch/'?'/index.html':u.pathname.slice('/switch'.length)));
    try{
     if(!file.startsWith(root+'/'))throw Error('invalid path');
     await route.fulfill({status:200,contentType:types[extname(file)]||'application/octet-stream',body:await readFile(file)});
    }catch{await route.fulfill({status:404,body:''})}
   });
   await context.addInitScript(()=>{
    if(window===top&&!localStorage.getItem('switch-hub-v1'))
      localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:false,ttsEnabled:false,enhancedSpeech:false,reducedMotion:true,parking:'off'}));
   });
   const manifest=await page.request.get(origin+publishedGameplayGames[id]+'hub.config.json',{maxRedirects:0,timeout:30000});
   assert.equal(manifest.status(),200,id+' published manifest');
   const entry=await manifest.json();
   assert.equal(entry.id,id);
   assert.equal(entry.hubs.switch,true,id+' not a published Hub game');
   await page.goto(origin+'/switch/?view=library');
   await showGamePage(page,id);
   await page.locator('#menu [data-game="'+id+'"]').filter({visible:true}).click();
   await page.locator('#info-controls button').filter({hasText:/^Play /,visible:true}).click();
   const frame=await page.locator('#game').elementHandle().then(el=>el.contentFrame());
   assert.ok(frame,id+' missing frame');
   await frame.waitForURL(u=>u.origin===origin&&u.pathname.startsWith(publishedGameplayGames[id]),{timeout:60000});
   const button=name=>frame.getByRole('button',{name}).filter({visible:true});
   const expect=async(name,timeout=30000)=>{const el=button(name).first();await el.waitFor({state:'visible',timeout});return el;};
   const choose=async(name,timeout=30000)=>{const el=await expect(name,timeout);await el.click({timeout});};
   const capture=async(checkpoint,marker,timeout)=>{await expect(marker,timeout);await visual.capture(page,frame,checkpoint);};
   const advance=async(goal,allowed,limit=24)=>{
    for(let n=0;n<limit;n++){
     if(await button(goal).count())return;
     await choose(allowed);
    }
    throw Error('Did not reach '+goal);
   };
   const onTurn=async()=>{await expect(/^Unit orders$/i,120000)};
   // Each journey reaches specific, asserted game states by actual visible
   // player controls. Never seed a save, call game internals, or substitute a
   // fixture for the game. Pointer activation is not physical switch testing.
   switch(id){
    case 'the-goblins-rest':{
     // In switch mode these genuine buttons expose the option role for scan focus.
     const choice=label=>frame.locator('#choices button').filter({hasText:label}).filter({visible:true}).first();
     const visit=async(checkpoint,label)=>{await choice(label).waitFor({state:'visible'});await visual.capture(page,frame,checkpoint);};
     await choice("Open the tavern").click();
     await visit('hire-helper',"Hire Midge");
     await choice("Hire Midge").click();
     await visit('buy-stock',"Stew, ale and chickens");
     await choice("Stew, ale and chickens").click();
     await visit('daily-special',"Hero's breakfast");
     await choice("Hero's breakfast").click();
     await visit('first-service',"Serve Hero's breakfast");
     break;
    }
    case 'bass':
     await choose(/^New game$/i);
     // The original intro is skippable. Wait for a playable room, rather
     // than recording a loading screen as a successful gameplay sample.
     for(let n=0;n<8&&!await button(/^Walk or point$/i).count();n++){
      const skip=button(/^Skip this scene$/i).first();
      await skip.or(button(/^Walk or point$/i).first()).first().waitFor({timeout:180000});
      if(await skip.count()){await skip.click();await page.waitForTimeout(1800);}
     }
     await capture('room-actions',/^Walk or point$/i,180000);
     await choose(/^Walk or point$/i);
     await capture('walk-or-point',/^Point anywhere$/i);
     await choose(/^Point anywhere$/i);
     await capture('choose-map-row',/^Row 1$/i);
     break;
    case 'broom':
     await choose(/^Play$/i);
     await capture('first-room',/^Run$/i);
     await frame.locator('#strip button.card').filter({visible:true}).first().click();
     await capture('word-picker',/^Fetch$/i);
     await choose(/^Fetch$/i);
     await choose(/^Stop$/i);
     await choose(/^Run$/i);
     await capture('room-solved',/^Next room$/i);
     break;
    case 'football-manager':
     await choose(/^New game$/i);
     await choose(/^Division 1$/i);
     await capture('club-selection',/^Back to divisions$/i);
     // Arsenal's opening squad is over the registration limit. Villa has 24 and can pick a team immediately.
     await choose(/^Aston Villa$/i);
     await capture('club-office',/^Pick team for /i);
     await choose(/^Pick team for /i);
     await capture('squad-selection',/^Back/i);
     break;
    case 'headswap':
     await choose(/^Play$/i);
     await choose(/^Easy\b/i);
     await capture('fighter-selection',/^Blit\b/i);
     await choose(/^Blit\b/i);
     await capture('first-fight-lesson',/^Got it$/i);
     await advance(/^Menu$/i,/^Got it$/i,8);
     await capture('battle',/^Menu$/i);
     await frame.locator('#pause').click();
     await capture('battle-pause',/^Keep playing$/i);
     break;
    case 'hell-descent':
     await choose(/^New game$/i);
     await choose(/^Standard$/i);
     await capture('opening-briefing',/^Continue$/i);
     await choose(/^Continue$/i);
     await capture('exploration',/^Forward$/i);
     await choose(/^Menu$/i);
     await capture('pause',/^Progress$/i);
     break;
    case 'ink-ember':
     await choose(/^Puzzles: learn to play$/i,180000);
     await expect(/^1\. Corner to corner/i,180000);
     // The Unity board needs to have really initialized (choose awaits an
     // enabled button). A disabled puzzle list is not gameplay evidence.
     await button(/^1\. Corner to corner/i).first().click({timeout:180000});
     await capture('puzzle-turn',/^Hint$/i,180000);
     // The row's visual abbreviation is rendered by CSS pseudo-content, which also influences its accessible name.
     await frame.locator('#choices button[data-big="A"]').click({timeout:30000});
     await capture('puzzle-row',/^Back to rows$/i);
     await choose(/^Back to rows$/i);
     await choose(/^Menu$/i);
     await capture('puzzle-pause',/^Resume$/i);
     break;
    case 'scree':
     await choose(/^How to play\b/i);
     await capture('practice-intro',/^The kart$/i);
     await choose(/^The kart$/i);
     await capture('practice-race',/^More\b/i);
     await choose(/^More\b/i);
     await capture('race-options',/^Back to the race$/i);
     break;
    case 'swamp-gate':
     await choose(/^New game$/i);
     await choose(/^Gentle$/i);
     await advance(/^Open the gate$/i,/^(?:Skip the story|Next(?::.*)?|I will decide at the gate|On to night 1)$/i);
     await capture('night-rules',/^Open the gate$/i);
     await choose(/^Open the gate$/i);
     await capture('toad-decision',/^Look closely$/i);
     await choose(/^Compare types$/i);
     await capture('toad-comparison',/^Back$/i);
     break;
    case 'unremembered':
     await choose(/^New game$/i);
     await choose(/^Story campaign$/i);
     await choose(/^Straight to the story$/i);
     await choose(/^Skip the story$/i);
     await capture('opening-orders',/^Begin$/i);
     await choose(/^Begin$/i);
     if(await button(/^Got it$/i).count())await choose(/^Got it$/i);
     await capture('commander-view',/^Move ahead$/i);
     await choose(/^Actions$/i);
     await capture('commander-actions',/^Map$/i);
     break;
    case 'civ2':{
     await choose(/^Enter game\b/i,120000);
     await expect(/^Start a New Game$/i,180000);
     // Native engine setup: use the documented small-world route from the
     // existing Civ2 real-browser suite, read its actual dialogs, and choose
     // only explicitly identified player-facing choices.
     const rules=[[/OpenCiv2/i,/Start a New Game/i],[/Choose Size of World/i,/^Small/i],[/Difficulty/i,/Chieftain/i],[/Number of Rivals/i,/3 Civilizations/i],[/Barbarians/i,/Villages Only/i],[/Game Rules/i,/Standard Rules/i],[/Gender/i,/^Male$/i],[/Your Tribe/i,/Romans?/i],[/Choose Your City Style/i,/Classical Forum/i]];
     await capture('engine-menu',/^Start a New Game$/i);
     for(let step=0;step<45;step++){
      await frame.waitForFunction(()=>window.civ2SwitchDialog||window.civ2SwitchState?.phase==='unit-input',null,{timeout:120000});
      if(await frame.evaluate(()=>!window.civ2SwitchDialog&&window.civ2SwitchState?.phase==='unit-input'))break;
      const d=await frame.evaluate(()=>window.civ2SwitchDialog);
      console.log('Civilization setup: '+d.title+' '+JSON.stringify({text:d.text,choices:d.choices.map(c=>c.label)}));
      // The original game can show multiple consecutive tutorial pages with the same title and Continue label.
      // Advance only a known one-choice story/tutorial page, bound the overall loop and require a real first turn.
      if(/^(How It All Began|Civ Tutorial)/i.test(d.title)&&d.choices.length===1&&d.choices[0].label==='Continue'){
       await choose(/^Continue$/i);
       await page.waitForTimeout(500);
       continue;
      }
      const pattern=rules.find(([title])=>title.test(d.title))?.[1]??/^(Continue|OK|Accept default values|Accept: .+)$/i;
      // Default name is an actual visible acceptance choice, not a typed or
      // seeded state. Other dialogs are not advanced blindly.
      if(/Type In Your Name/i.test(d.title)){
       await frame.waitForFunction(()=>[...document.querySelectorAll('#switch-choices button')].some(b=>/^Change |^Accept/i.test(b.textContent)),null,{timeout:30000});
       let accepted=false;
       for(let n=0;n<12;n++){
        if(await button(/^Accept(?:[: ]|$)/i).count()){await choose(/^Accept(?:[: ]|$)/i);accepted=true;break;}
        await choose(/^Next page/);
       }
       assert.ok(accepted,'Civilization default name was not accepted');
      }else{
       const wanted=d.choices.find(c=>pattern.test(c.label));
       assert.ok(wanted,'Unhandled civilization setup dialog '+JSON.stringify(d));
       // Accessible names normalize doubled whitespace in native labels.
       const normalized=wanted.label.trim().replace(/\s+/g,' ');
       const target=frame.getByRole('button',{name:normalized,exact:true}).filter({visible:true}).first();
       const labels=d.choices.map(c=>c.label);
       await frame.waitForFunction(labels=>[...document.querySelectorAll('#switch-choices button')].some(b=>labels.includes(b.textContent)),labels,{timeout:30000});
       let chosen=false;
       for(let n=0;n<20;n++){
        if(await target.count()){await target.click();chosen=true;break;}
        await choose(/^Next (?:choices|page)/i);
       }
       assert.ok(chosen,'Civilization setup choice was not found: '+wanted.label);
      }
      // Native dialogs can reuse an id across consecutive setup questions.
      // Require the actual question or its choices to change, or a genuine first unit turn.
      await frame.waitForFunction(({title,labels,text})=>{
       const next=window.civ2SwitchDialog;
       return next?(next.title!==title||JSON.stringify(next.choices.map(c=>c.label))!==labels||JSON.stringify(next.text)!==text):window.civ2SwitchState?.phase==='unit-input';
      },{title:d.title,labels:JSON.stringify(d.choices.map(c=>c.label)),text:JSON.stringify(d.text)},{timeout:120000});
     }
     await frame.waitForFunction(()=>window.civ2SwitchState?.phase==='unit-input'&&!window.civ2SwitchDialog&&document.documentElement.classList.contains('sw-map-active'),null,{timeout:120000});
     await onTurn();
     await capture('first-turn',/^Unit orders$/i);
     await choose(/^Unit orders$/i);
     await capture('unit-orders',/^Found city$/i);
     break;
    }
    case 'clockwork-nightingale':{
     await capture('landing',/^Start Story$/i);
     await choose(/^Start Story$/i);
     await capture('chorus',/^Dunnock/i);
     await choose(/^Dunnock/i);
     // Dawn Chorus announces the start AND the beats the bird will sing.
     // Match the complete accessible names, not the old bare beat labels.
     const first=/^Beat 1\. Sings on beats 1, 2\.$/i;
     await capture('placing',first);
     await choose(first);
     assert.equal(await frame.locator('.score .beat.full').count(),2,'Dawn Chorus: Dunnock placed');
     await choose(/^Chaffinch/i);
     await choose(/^Beat 3\. Sings on beats 3, 4, 6\.$/i);
     assert.equal(await frame.locator('.score .beat.full').count(),5,'Dawn Chorus: Chaffinch placed');
     await choose(/^Great tit/i);
     await choose(/^Beat 5\. Sings on beats 5, 7\.$/i);
     await capture('solved',/^Next chorus$/i);
     assert.equal(await frame.locator('.score .beat.full').count(),7,'Dawn Chorus: all seven beats filled');
     await choose(/^Menu$/i);
     await choose(/^Main menu$/i);
     await choose(/^Exit to Hub$/i);
     await page.locator('#player').waitFor({state:'hidden'});
     break;
    }
    case 'far-lantern':
     await capture('title',/^New journey/i);
     await choose(/^New journey/i);
     await capture('story',/^Go on$/i);
     await choose(/^Skip the story$/i);
     await capture('station',/^Market/i);
     await choose(/^Market/i);
     await capture('market',/^Back/i);
     break;
    case 'thornmoot':
     await capture('title',/^New moot/i);
     await choose(/^The story/i);
     await capture('story',/^Next$/i);
     await choose(/^Back to title$/i);
     await choose(/^New moot/i);
     await choose(/^Hearthfolk/i);
     await choose(/^Take your seat$/i);
     await capture('first-vote',/^Notebook$/i);
     await choose(/^Notebook$/i);
     await capture('notebook',/^Round by round$/i);
     break;
    case 'dr-gary-pringle':
     await capture('title',/^Story$/i,180000);
     await choose(/^Story$/i);
     await capture('story',/^Next$/i);
     await choose(/^Skip story$/i);
     await choose(/^Tutorial$/i);
     await choose(/^First Steps$/i);
     await capture('first-room',/^Forward$/i,180000);
     await choose(/^Forward$/i);
     await choose(/^More$/i);
     await choose(/^Options$/i);
     await capture('options',/^Back$/i);
     break;
    case 'scrapzilla':{
     // Unity draws every choice on its canvas, so there are no page buttons to find.
     // Play with real switch presses and read the state the game publishes for tests.
     // Software rendering is slow here, so each step waits for the game rather than a clock.
     const until=async(ready,what,timeout=120000)=>{
      const end=Date.now()+timeout;let state;
      while(Date.now()<end){
       state=await frame.evaluate(()=>window.yardState).catch(()=>null);
       if(state&&!state.busy&&ready(state))return state;
       await page.waitForTimeout(150);
      }
      throw Error('Scrapzilla did not reach '+what+': '+JSON.stringify(state));
     };
     const press=async key=>{await page.keyboard.down(key);await page.waitForTimeout(250);await page.keyboard.up(key);await page.waitForTimeout(250);};
     const pick=async name=>{
      for(let n=0;n<9;n++){
       const state=await until(s=>s.choices.length>0,'choices');
       if(state.choices[state.cursor]===name)return press('Enter');
       await press('Space');
       await until(s=>s.cursor!==state.cursor,'the next choice');
      }
      throw Error('Scrapzilla never highlighted '+name);
     };
     const start=await until(s=>s.mode==='wreck','its first salvage choice',240000);
     await visual.capture(page,frame,'salvage');
     await pick(start.choices[0]);
     await until(s=>s.mode==='garage','the garage');
     await visual.capture(page,frame,'garage');
     await pick('Start yard');
     const fight=await until(s=>s.mode==='fight','the first yard');
     await visual.capture(page,frame,'yard-fight');
     await pick(fight.choices[0]);
     await until(s=>s.mode!=='fight'||s.fight.turn>fight.fight.turn,'the end of a turn');
     await pick('Menu');
     await until(s=>s.mode==='menu','its menu');
     await visual.capture(page,frame,'fight-menu');
     break;
    }
  
    }
   await visual.finish();
   console.log('PASS '+id+' representative gameplay visual journeys (review candidates retained)');
  }catch(error){
   failures.push(id+': '+error.message);console.error(failures.at(-1));
   const gameFrame=page.frames().find(f=>f.url().startsWith(origin+publishedGameplayGames[id]));
   if(gameFrame)console.error('Last visible game controls: '+JSON.stringify(await gameFrame.getByRole('button').filter({visible:true}).allTextContents().catch(()=>[])));
   await page.screenshot({path:'hub-audit/coverage-failure-'+id+'.png'}).catch(()=>{});
  }finally{await page.unrouteAll({behavior:'wait'});await context.close()}
 }
}finally{await browser.close()}
assert.deepEqual(failures,[]);
