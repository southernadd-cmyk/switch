import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { chromium } from 'playwright';
import { showGamePage } from './catalogue-page.mjs';

const origin='https://southernadd-cmyk.github.io', id='the-goblins-rest';
const root=resolve('.');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 for(const size of [{width:1366,height:768},{width:390,height:844}]){
  const page=await browser.newPage({viewport:size,serviceWorkers:'block',reducedMotion:'reduce'});
  page.setDefaultTimeout(30000);
  // Serve the actual PR's hub code at its production URL. The game, manifests,
  // catalogue index and other assets are fetched from published Pages.
  await page.route(origin+'/switch/**',async route=>{
   const u=new URL(route.request().url());
   const name=u.pathname==='/switch/'?'index.html':u.pathname.slice('/switch/'.length);
   if(!['index.html','app.js','core.js','carers.js','catalogue.js','protocol.js','offline-games.js','style.css','favicon.svg'].includes(name))return route.continue();
   await route.fulfill({status:200,contentType:types[extname(name)],body:await readFile(resolve(root,name))});
  });
  await page.addInitScript(()=>{
   if(window===window.top&&!localStorage.getItem('switch-hub-v1')){
    localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:false,ttsEnabled:false,highContrast:true,largeText:true,reducedMotion:true,highlight:'cyan',inputSensitivity:50,waitForSpeech:false}));
   }
   if(window!==window.top)Math.random=()=>0.99;
  });
  const manifest=await page.request.get(origin+'/goblins-rest/hub.config.json');
  assert.equal(manifest.status(),200);
  const data=await manifest.json();
  assert.deepEqual(data.hubs,{switch:true,benny:false},'only Switch is opted in');
  assert.equal(data.image,'hub-cover.webp');
  assert.equal(data.profileSaves,1);assert.equal(data.achievements.length,6);
  await page.goto(origin+'/switch/?view=library',{waitUntil:'domcontentloaded',timeout:90000});
  const card=page.locator('#menu [data-game="'+id+'"]');
  async function launch(){
   await showGamePage(page,id);
   assert.equal(await card.locator('img').count(),0,'Library stays text-first');
   await card.click();
   // The Hub may serve the verified, content-addressed optimized copy instead
   // of the original game artwork. Read the live index and assert the exact
   // matching source/hash, while retaining the original fallback check.
   const indexResponse=await page.request.get(origin+'/switch/cover-index.json');
   const index=indexResponse.ok()?await indexResponse.json():null;
   const original=new URL(data.image,origin+'/goblins-rest/').href;
   const cover=index?.covers?.find(c=>c.id===id&&c.source===original&&/^[a-f0-9]{64}$/.test(c.sha256));
   const expected=cover?origin+'/switch/previews/'+id+'.webp?asset='+cover.sha256:original;
   await page.waitForFunction(expected=>{const image=document.querySelector('#info-image');return image?.currentSrc===expected&&image.complete&&!image.hidden&&image.naturalWidth>0},expected);
   const artwork=await page.locator('#info-image').evaluate(image=>({width:image.naturalWidth,height:image.naturalHeight}));
   if(cover){assert.deepEqual(artwork,{width:cover.width,height:cover.height});assert.ok(cover.bytes<=96*1024,'Optimized information artwork stays within budget');}
   const info=page.locator('#info-content');
   assert.match(await info.innerText(),/300 shards/);
   assert.match(await info.innerText(),/saved separately/);
   await page.getByRole('button',{name:/^Play The Goblin/}).click();
   const frame=page.frameLocator('#game');
   const choices=frame.locator('#choices button'),selected=frame.locator('#choices button[aria-selected="true"]');
   await choices.first().waitFor({timeout:90000});
   await frame.locator('#hint').filter({hasText:'Two-switch scanning'}).waitFor();
   await frame.locator('html[data-highlight="cyan"][data-contrast="high"][data-large-text="true"][data-motion="reduced"]').waitFor();
   assert.match(await page.locator('#game').getAttribute('src'),/hubProfile=[a-f0-9]{32}/);
   // Focus the story rather than a decision: Goblin's Rest now deliberately
   // gives actual keyboard focus precedence over switch scanning.
   await frame.locator('#story').focus();
   const key=async k=>{await page.keyboard.press(k);await page.waitForTimeout(100)};
   const pick=async label=>{
    for(let p=0;p<8;p++){
     const target=await choices.filter({hasText:new RegExp('^'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'))}).count()?label:'More choices';
     for(let i=0;i<8;i++){
      if(await selected.count()&&(await selected.innerText()).startsWith(target))break;
      await key('Space');
     }
     assert.ok(await selected.count()&&(await selected.innerText()).startsWith(target),'Cannot select '+target);
     await key('Enter');
     if(target===label)return;
    }
    throw Error('Cannot find '+label);
   };
   return {frame,choices,selected,pick,key};
  }
  async function leave(g){
   await g.pick('Read / menu');await g.pick('Return to Hub');await g.pick('Cancel');
   assert.equal(await page.locator('#player').isVisible(),true);
   await g.pick('Read / menu');await g.pick('Return to Hub');await g.pick('Return to Hub');
   await card.waitFor({state:'visible'});
   assert.equal(await page.locator('#player').isVisible(),false);
   assert.equal(await page.evaluate(()=>document.activeElement?.dataset.game),id);
  }
  async function selectPlayer(n){
   await page.getByRole('button',{name:/^Select profile/}).click();
   await page.locator('#profile-controls').getByRole('button',{name:new RegExp('^Player '+n+'(?: — (?:new|active))?$')}).click();
   await page.locator('#profile-controls button').filter({hasText:'Back to games'}).click();
  }
  const a=await launch();
  assert.equal(await a.selected.count(),0,'initial neutral stop');
  await a.key('Enter');
  assert.equal(await a.selected.count(),0,'neutral must not choose');
  assert.equal(await a.choices.filter({hasText:'Open the tavern'}).count(),1,'neutral Select must leave the title screen unchanged');
  await a.pick('Open the tavern');await a.pick('Hire Midge');
  const src=await page.locator('#game').getAttribute('src');
  const profile=new URL(src,origin).searchParams.get('hubProfile');
  const saveKey='switch-hub-save-v1:'+profile+':'+id+':season';
  const savedShards=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).shards,saveKey);
  assert.equal(savedShards,70);
  await a.pick('Stew, ale and chickens');await a.pick("Hero's breakfast");await a.pick("Serve Hero's breakfast");
  await page.waitForFunction(id=>JSON.parse(localStorage.getItem('switch-hub-game-awards-v1')||'[]')[0]?.includes(id+':first-favourite'),id);
  await leave(a);
  await selectPlayer(2);
  const b=await launch();
  assert.equal(await b.choices.filter({hasText:'Resume the season'}).count(),0);
  assert.notEqual(new URL(await page.locator('#game').getAttribute('src'),origin).searchParams.get('hubProfile'),profile);
  await leave(b);
  await selectPlayer(1);
  const resumed=await launch();
  await resumed.pick('Resume the season');
  const story=resumed.frame.locator('#storybody');
  await story.filter({hasText:/Morning restored\./i}).waitFor();
  // All of it: on a phone the story is in pages, and the balance is not on the first.
  const restored=await story.textContent();
  assert.match(restored,/supplier/i);
  assert.ok(restored.includes('You have '+savedShards+' shards'),'Resume must restore the first profile’s saved balance');
  await leave(resumed);
  assert.equal(await page.evaluate(()=>localStorage.getItem('goblins-rest-save')),null);
  await page.close();
  console.log('PASS public Hub launch '+size.width+'x'+size.height+': preference inheritance, switch scan, save, genuine award, two profiles, resume, cancel and return focus');
 }
}finally{await browser.close();}
