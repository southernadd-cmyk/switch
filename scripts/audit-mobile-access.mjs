import {chromium,webkit,devices} from 'playwright';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve('site');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/taxi/'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><html lang="en"><title>Game fixture</title><button onclick="parent.postMessage({action:\'focusBackButton\'},location.origin)">Return to games</button></html>');return}
  if(!path.startsWith('/switch/'))throw Error('scope');
  const file=resolve(root,path.slice(8)||'index.html');
  if(!file.startsWith(root+'/'))throw Error('path');
  const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(data);
 }catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
await mkdir('hub-audit',{recursive:true});
const results=[];
try{
 for(const [name,engine,device] of [['Android Chromium',chromium,devices['Pixel 7']],['iOS WebKit',webkit,devices['iPhone 13']]]){
  const browser=await engine.launch();
  try{
   const page=await browser.newPage({...device});
   await page.addInitScript(()=>{if(window===top&&!localStorage.getItem('switch-hub-v1'))localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:false,ttsEnabled:false}))});
   await page.goto('http://127.0.0.1:'+server.address().port+'/switch/');
   await page.waitForFunction(()=>document.querySelectorAll('#menu .comic-game').length===5);
   // Native focus may come from a keyboard or platform access service;
   // this test simulates the DOM consequences, not the OS scanner itself.
   const settings=page.locator('#menu button').filter({hasText:'Accessibility settings'});
   await settings.focus();await page.keyboard.press('Enter');
   assert.ok(await page.locator('#settings').isVisible(),'Focused native button must activate');
   await page.locator('#settings button').filter({hasText:'Back to games'}).tap();
   await page.evaluate(()=>document.activeElement?.blur());
   await page.waitForTimeout(150);
   await page.keyboard.press('Space');
   assert.equal(await page.locator('#menu .scanned').getAttribute('data-speech'),'Select profile');
   await page.keyboard.press('Enter');
   assert.ok(await page.locator('#profiles').isVisible(),'HID scan contract remains intact');
   await page.locator('#profile-controls button').filter({hasText:'Back to games'}).tap();
   await page.locator('#menu .comic-game[data-game=taxi]:not([data-unavailable])').tap();
   await page.locator('#info-controls button').first().tap();
   assert.ok(await page.locator('#player').isVisible());
   await page.frameLocator('#game').getByRole('button',{name:'Return to games'}).tap();
   await page.locator('#menu').waitFor({state:'visible'});
   assert.equal(await page.locator('#menu .comic-game[data-game=taxi]:not([data-unavailable])').evaluate(b=>b.classList.contains('scanned')&&document.activeElement===b),true);
   await page.screenshot({path:'hub-audit/mobile-'+(engine===webkit?'webkit':'chromium')+'.png',fullPage:true});
   results.push({name,passed:true});
  }catch(e){results.push({name,passed:false,error:String(e)});}
  finally{await browser.close()}
 }
}finally{server.close();await writeFile('hub-audit/mobile-access-report.json',JSON.stringify({scope:'Mobile browser emulation, not physical OS Switch Control or actual game gameplay',results},null,2))}
assert.ok(results.length===2&&results.every(r=>r.passed),JSON.stringify(results));
