import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile,mkdir } from 'node:fs/promises';
import { resolve,extname } from 'node:path';
import assert from 'node:assert/strict';
import { games } from '../core.js';
import { validate } from '../catalogue.js';

const origin='https://southernadd-cmyk.github.io', root=resolve('site');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'};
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
const failures=[];
try{
 for(const game of games){
  const page=await browser.newPage({viewport:{width:1280,height:720}});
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
   await page.addInitScript(()=>{if(window===window.top)localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:false,ttsEnabled:false,scanInterval:3000,inputSensitivity:100,spaceBrake:true}))});
   await page.goto(origin+'/switch/');
   await page.locator('#menu button').filter({has:page.locator('strong',{hasText:entry.title})}).first().click({timeout:20000});
   await page.locator('#info-controls button').filter({hasText:'Play '+entry.title}).click();
   const child=await page.locator('#game').elementHandle().then(el=>el.contentFrame());
   assert.ok(child,game.id+' iframe missing');
   await child.waitForURL(url=>url.origin===origin&&url.pathname.startsWith(entry.path),{timeout:30000});
   await child.locator('body').waitFor({timeout:30000});
   assert.ok(child,game.id+' frame failed to launch');
   await child.waitForFunction(()=>window.NarbeScanManager?.getSettings?.().scanInterval===3000&&window.NarbeVoiceManager?.getSettings?.().ttsEnabled===false,null,{timeout:20000});
   assert.equal(await child.evaluate(()=>window.parent.NarbeScanManager.getSettings().autoScan),false);
   await page.evaluate(()=>{window.NarbeScanManager.updateSettings({autoScan:true,scanSpeedIndex:4,parking:'chosen'});});
   await child.waitForFunction(()=>{const p=window.NarbeScanManager?.getSettings?.();return p?.autoScan===true&&p.scanInterval===5000&&p.parking==='chosen'},null,{timeout:20000});
   await child.evaluate(()=>window.NarbeVoiceManager.updateSettings({rate:1.2}));
   await page.waitForFunction(()=>window.NarbeVoiceManager.getSettings().rate===1.2,null,{timeout:20000});
   await page.screenshot({path:'hub-audit/integration-'+game.id+'.png'});
   await child.evaluate(()=>window.parent.postMessage({action:'focusBackButton'},location.origin));
   await page.locator('#menu').waitFor({state:'visible'});
   assert.equal(await page.locator('#player').isVisible(),false);
   await page.locator('#menu img').evaluateAll(images=>Promise.all(images.map(img=>img.decode().catch(()=>{}))));
   console.log('PASS '+game.id+' live manifest, iframe startup, shared settings both directions, exit message');
  }catch(error){failures.push(game.id+': '+error.message);console.error(failures.at(-1));await page.screenshot({path:'hub-audit/failure-'+game.id+'.png'}).catch(()=>{});}
  finally{await page.unrouteAll({behavior:'wait'});await page.close()}
 }
}finally{await browser.close();server.close()}
assert.deepEqual(failures,[]);
