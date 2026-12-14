import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {games} from '../core.js';
const destination=process.argv[2]||'previews';
await mkdir(destination,{recursive:true});
const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
let failures=0;
try{
 for(const game of games){
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
  try{
   if(game.id==='office')await page.addInitScript(()=>localStorage.setItem('narbe-voice-settings',JSON.stringify({ttsEnabled:false})));
   if(game.id==='deadsignal')await page.addInitScript(()=>{
    localStorage.setItem('deadsignal.settings.v1',JSON.stringify({version:1,firstLaunchDone:true,inputMode:'two',debounceMs:0,scanIntervalMs:500,firstDwellMs:500,graphicsEnabled:true}));
    localStorage.setItem('narbe-voice-settings',JSON.stringify({ttsEnabled:false}));
   });
   const url=new URL(game.path,'https://southernadd-cmyk.github.io');
   const response=await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});
   if(!response?.ok())throw Error('HTTP '+response?.status());
   await page.waitForFunction(()=>document.body&&(document.body.innerText.trim().length>20||document.querySelector('canvas')),null,{timeout:30000});
   await page.evaluate(()=>document.fonts.ready);
   await page.waitForTimeout(3500);
   // Navigate using the real game's public controls, in a disposable browser context.
   if(game.id==='taxi'){
    await page.locator('#menuList').getByRole('button',{name:/Relaxed shift/i}).first().click({timeout:30000});
    await page.locator('#menuList button').first().click({timeout:30000});
    await page.waitForFunction(()=>typeof mode!=='undefined'&&mode==='play'&&modeKey==='shift'&&!car.moving&&!menuOpen(),null,{timeout:30000});
    console.log('Switch Cab preview: actual Relaxed shift gameplay');
   }
   if(game.id==='office'){
    for(const id of ['new','skip','start'])await page.locator('[data-choice="'+id+'"]').click({timeout:15000});
    await page.locator('[data-choice]').first().waitFor({state:'visible'});
    if((await page.locator('body').innerText()).includes('Speech could not finish'))throw Error('Office speech error remains visible');
   }
   if(game.id==='deadsignal'){
    const choose=async id=>{
     const target=page.locator('button[data-id="'+id+'"]');
     await target.waitFor({state:'visible',timeout:15000});
     await target.click({timeout:15000});
    };
    for(const id of ['title-new','launch-mode','launch-m-slice','launch-start','opening-skip'])await choose(id);
    // Travel through the actual short expedition to the first tactical battle.
    // Leave optional encounters alone, so the route does not depend on random rewards.
    for(const id of ['kestrel','tamsin','narrows']){
     await choose('br-nav');
     await choose('nav-'+id);
     await choose('confirm-ok');
     if(id!=='narrows'){
      await choose('ch-leave');
      await choose('enc-continue');
     }
    }
    await choose('ch-fight');
    await page.locator('#layout[data-screen="game-combat"]').waitFor({state:'visible',timeout:15000});
    await page.locator('#scene-zone canvas').first().waitFor({state:'visible',timeout:15000});
    await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].filter(i=>i.getBoundingClientRect().width>0).map(i=>i.decode().catch(()=>{})))});
    await page.waitForTimeout(2500);
    console.log('Dead Signal preview: actual Narrows combat, not opening bridge');
   }
   await page.waitForTimeout(1000);
   // Browser screenshots of actual deployed games, not generated artwork.
   await page.screenshot({path:destination+'/'+game.id+'.png',animations:'disabled',timeout:30000});
   console.log('Captured '+game.id+' from '+url.href);
  }catch(error){failures++;console.error('Capture failed for '+game.id+': '+error.message)}finally{await page.close()}
 }
}finally{await browser.close()}

if(failures)process.exitCode=1;
