import {chromium,webkit,devices} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve('site'),output=resolve('hub-audit');
await mkdir(output,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.webp':'image/webp','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/taxi/'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Test game</title><button onclick="parent.postMessage({action:\'closeApp\'},location.origin)">Return to games</button>');return}
  if(!path.startsWith('/switch/'))throw Error('Outside hub');
  const file=resolve(root,path.slice(8)||'index.html');
  if(!file.startsWith(root+'/'))throw Error('Outside root');
  const body=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(body);
 }catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const results=[];
try{
 for(const [name,engine,device] of [['Android Chromium',chromium,'Pixel 7'],['iOS WebKit',webkit,'iPhone 13']]){
  const browser=await engine.launch();
  try{
   const page=await browser.newPage({...devices[device]});
   await page.addInitScript(()=>localStorage.setItem('switch-hub-v1',JSON.stringify({autoScan:false,ttsEnabled:false})));
   await page.goto('http://127.0.0.1:'+server.address().port+'/switch/');
   await page.waitForFunction(()=>document.querySelectorAll('#menu .comic-game').length===5);
   // Native semantic controls are accessible by name, without requiring
   // a virtual scan highlight or custom pointer gestures.
   await page.getByRole('button',{name:/Select profile/}).tap();
   await page.getByRole('button',{name:/Player 2/}).tap();
   assert.match(await page.locator('#profile-label').innerText(),/Player 2/);
   await page.getByRole('button',{name:'Back to games',exact:true}).tap();
   await page.getByRole('button',{name:/Accessibility settings/}).tap();
   await page.getByRole('button',{name:/Test and calibrate switches/}).tap();
   await page.getByRole('button',{name:/Practice target/}).tap();
   assert.match(await page.locator('#switch-report').innerText(),/Practice selections: 1/);
   await page.getByRole('button',{name:'Back to settings',exact:true}).tap();
   await page.getByRole('button',{name:'Back to games',exact:true}).tap();
   // Switch services may invoke the button's native click action rather
   // than sending a literal Space or Enter key to the web document.
   await page.getByRole('button',{name:/Select profile/}).evaluate(b=>b.click());
   assert.ok(await page.locator('#profiles').isVisible());
   await page.getByRole('button',{name:'Back to games',exact:true}).evaluate(b=>b.click());
   await page.locator('#menu .feature-play').tap();
   assert.ok(await page.locator('#player').isVisible());
   await page.frameLocator('#game').getByRole('button',{name:'Return to games'}).tap();
   await page.locator('#menu').waitFor({state:'visible'});
   assert.equal(await page.locator('#menu .feature-play').evaluate(b=>b.classList.contains('scanned')),true);
   await page.screenshot({path:output+'/'+name.split(' ')[0]+'-native-access.png',fullPage:true});
   results.push({name,device,touch:true,semanticActivation:true,profile:true,practice:true,iframeExit:true});
   console.log('PASS '+name+' touch, semantic activation, profiles, calibration and iframe return');
  }finally{await browser.close()}
 }
}finally{
 server.close();
 await writeFile(output+'/native-access-report.json',JSON.stringify({scope:'Mobile browser emulation only. No physical OS switch service or real game runtime is simulated.',results},null,2));
}
assert.equal(results.length,2);
