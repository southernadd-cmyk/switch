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
   const url=new URL(game.path,'https://southernadd-cmyk.github.io');
   const response=await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});
   if(!response?.ok())throw Error('HTTP '+response?.status());
   await page.waitForFunction(()=>document.body&&(document.body.innerText.trim().length>20||document.querySelector('canvas')),null,{timeout:30000});
   await page.evaluate(()=>document.fonts.ready);
   await page.waitForTimeout(3500);
   // Browser screenshots of the actual deployed title screens, not generated artwork.
   await page.screenshot({path:destination+'/'+game.id+'.png',animations:'disabled',timeout:30000});
   console.log('Captured '+game.id+' from '+url.href);
  }catch(error){failures++;console.error('Capture failed for '+game.id+': '+error.message)}finally{await page.close()}
 }
}finally{await browser.close()}

if(failures)process.exitCode=1;
