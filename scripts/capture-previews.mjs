import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {games} from '../core.js';
const destination=process.argv[2]||'previews';
await mkdir(destination,{recursive:true});
const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
let failures=0;
try{
 for(const game of games){
  if(game.id==='deadsignal')continue; // User-supplied preview is built separately.
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
  try{
   if(game.id==='office')await page.addInitScript(()=>localStorage.setItem('narbe-voice-settings',JSON.stringify({ttsEnabled:false})));
   const url=new URL(game.path,'https://southernadd-cmyk.github.io');
   const response=await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});
   if(!response?.ok())throw Error('HTTP '+response?.status());
   await page.waitForFunction(()=>document.body&&(document.body.innerText.trim().length>20||document.querySelector('canvas')),null,{timeout:30000});
   await page.evaluate(()=>document.fonts.ready);
   await page.waitForTimeout(3500);
   // Navigate using the real game's public controls, in a disposable browser context.
   if(game.id==='office'){
    for(const id of ['new','skip','start'])await page.locator('[data-choice="'+id+'"]').click({timeout:15000});
    await page.locator('[data-choice]').first().waitFor({state:'visible'});
    if((await page.locator('body').innerText()).includes('Speech could not finish'))throw Error('Office speech error remains visible');
   }
   await page.waitForTimeout(1000);
   // Browser screenshots of actual deployed games, not generated artwork.
   await page.screenshot({path:destination+'/'+game.id+'.png',animations:'disabled',timeout:30000});
   console.log('Captured '+game.id+' from '+url.href);
  }catch(error){failures++;console.error('Capture failed for '+game.id+': '+error.message)}finally{await page.close()}
 }
}finally{await browser.close()}

if(failures)process.exitCode=1;
