import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve('site'),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json'};
const server=createServer(async(req,res)=>{
 try{
  const p=new URL(req.url,'http://localhost').pathname;
  if(!p.startsWith('/switch/'))throw Error('scope');
  const file=resolve(root,p.slice(8)||'index.html');
  if(!file.startsWith(root+'/'))throw Error('path');
  const data=await readFile(file);
  res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(data);
 }catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch();
try{
 const context=await browser.newContext();
 const page=await context.newPage();
 page.on('pageerror',error=>console.error('Offline fixture page error:',error));
 page.on('console',message=>{if(message.type()==='error')console.error('Browser:',message.text())});
 await page.goto('http://127.0.0.1:'+server.address().port+'/switch/?view=library');
 await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
 await page.waitForFunction(()=>document.querySelectorAll('#menu .comic-game').length===5);
 await page.evaluate(()=>{localStorage.removeItem('switch-hub-profiles-v1');localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:false,ttsEnabled:false,largeText:true}))});
 await context.setOffline(true);
 await page.reload();
 try{await page.waitForFunction(()=>document.querySelectorAll('#menu .comic-game').length===0&&document.querySelector('#menu .comic-future')?.textContent.includes('No playable downloads')&&document.querySelector('#status').textContent.includes('Offline'))}catch(error){console.error('Offline reload state:',await page.evaluate(()=>({online:navigator.onLine,controller:!!navigator.serviceWorker.controller,gameCount:document.querySelectorAll('#menu .comic-game').length,status:document.querySelector('#status')?.textContent,body:document.body.innerText.slice(0,1000)})));throw error}
 assert.equal(await page.locator('html').getAttribute('data-large-text'),'true');
 assert.match(await page.locator('#status').innerText(),/Offline/);
 assert.equal(await page.locator('#menu .comic-heading').innerText(),'Downloaded games');
 assert.match(await page.locator('#menu .comic-future').innerText(),/No playable downloads.*Reconnect/);
 assert.equal(await page.locator('#menu .comic-game').count(),0,'No uninstalled games are offered offline');
 await page.locator('#menu button').filter({hasText:'Accessibility settings'}).click();
 assert.ok(await page.locator('#settings').isVisible());
 await page.locator('#settings button').filter({hasText:'Back to games'}).click();
 assert.equal(await page.locator('#menu .comic-game').count(),0,'Settings return keeps the offline-only empty library');
 assert.equal(await page.locator('#player').isVisible(),false);
 const keys=await page.evaluate(async()=>{const key=(await caches.keys()).find(k=>k.startsWith('switch-hub-shell-v3-'));if(!key)throw Error('Missing versioned shell cache');const c=await caches.open(key);return (await c.keys()).map(r=>new URL(r.url).pathname)});
 assert.ok(keys.includes('/switch/app.js'));
 assert.ok(keys.every(k=>k.startsWith('/switch/')&&!k.startsWith('/switch/pico/')));
 await context.setOffline(false);
 await page.reload();
 await page.waitForFunction(()=>document.querySelectorAll('#menu .comic-game').length===5);
 assert.ok(await page.locator('#menu .comic-game[data-game=taxi]:not([data-unavailable])').isVisible());
 await mkdir('hub-audit',{recursive:true});
 await writeFile('hub-audit/offline-report.json',JSON.stringify({passed:true,cachedPaths:keys,scope:'Uninstalled games are hidden offline; settings remain usable; reconnect restores catalogue; no implicit game downloads'},null,2));
}finally{await browser.close();server.close()}
