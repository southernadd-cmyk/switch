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
   if(!['index.html','app.js','core.js','catalogue.js','protocol.js','style.css','favicon.svg'].includes(name))return route.continue();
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
  assert.equal(data.hubs.switch,false,'public opt-in must remain off for preview');
  assert.equal(data.profileSaves,1);assert.equal(data.achievements.length,6);
  await page.goto(origin+'/switch/?preview='+id,{waitUntil:'domcontentloaded',timeout:90000});
  const card=page.locator('#menu [data-game="'+id+'"]');
  async function launch(){
   await showGamePage(page,id);
   await card.click();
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
   await choices.first().focus();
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
   await page.locator('#profile-controls').getByRole('button',{name:new RegExp('^Player '+n+'(?: — (?:new|active))?
   await page.locator('#profile-controls button').filter({hasText:'Back to games'}).click();
  }
  const a=await launch();
  assert.equal(await a.selected.count(),0,'initial neutral stop');
  await a.key('Enter');
  assert.equal(await a.selected.count(),0,'neutral must not choose');
  await a.pick('Open the tavern');await a.pick('Hire Midge');
  const src=await page.locator('#game').getAttribute('src');
  const profile=new URL(src,origin).searchParams.get('hubProfile');
  const saveKey='switch-hub-save-v1:'+profile+':'+id+':season';
  assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).shards,saveKey),70);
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
  assert.match(await resumed.frame.locator('#storybody').innerText(),/saved morning/);
  assert.match(await resumed.frame.locator('#storybody').innerText(),/supplier/i);
  await leave(resumed);
  assert.equal(await page.evaluate(()=>localStorage.getItem('goblins-rest-save')),null);
  await page.close();
  console.log('PASS real Hub preview '+size.width+'x'+size.height+': preference inheritance, switch scan, save, genuine award, two profiles, resume, cancel and return focus');
 }
}finally{await browser.close();}
)}).click();
   await page.locator('#profile-controls button').filter({hasText:'Back to games'}).click();
  }
  const a=await launch();
  assert.equal(await a.selected.count(),0,'initial neutral stop');
  await a.key('Enter');
  assert.equal(await a.selected.count(),0,'neutral must not choose');
  await a.pick('Open the tavern');await a.pick('Hire Midge');
  const src=await page.locator('#game').getAttribute('src');
  const profile=new URL(src,origin).searchParams.get('hubProfile');
  const saveKey='switch-hub-save-v1:'+profile+':'+id+':season';
  assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).shards,saveKey),70);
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
  assert.match(await resumed.frame.locator('#storybody').innerText(),/saved morning/);
  assert.match(await resumed.frame.locator('#storybody').innerText(),/supplier/i);
  await leave(resumed);
  assert.equal(await page.evaluate(()=>localStorage.getItem('goblins-rest-save')),null);
  await page.close();
  console.log('PASS real Hub preview '+size.width+'x'+size.height+': preference inheritance, switch scan, save, genuine award, two profiles, resume, cancel and return focus');
 }
}finally{await browser.close();}
