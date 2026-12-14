import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {games} from '../core.js';
const root=resolve('site'), output=resolve('hub-audit');
await mkdir(output,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path.endsWith('/hub.config.json')){res.writeHead(404);res.end();return;}
  const file=resolve(root,'.'+(path==='/switch/'?'/index.html':path.replace(/^\/switch\//,'/')));
  if(!file.startsWith(root+'/'))throw Error('Invalid path');
  const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(data);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch();
try{
 for(const [width,height] of [[1920,1080],[1366,768],[1280,720],[1024,768],[768,1024],[390,844]]){
  const page=await browser.newPage({viewport:{width,height}});
  try{
   await page.addInitScript(()=>localStorage.setItem('switch-hub-v1',JSON.stringify({ttsEnabled:false})));
   await page.goto('http://127.0.0.1:'+server.address().port+'/switch/');
   await page.waitForFunction(()=>document.querySelectorAll('#menu button').length===6);
   await page.evaluate(()=>document.fonts.ready);
   const result=await page.evaluate(async()=>{
    await Promise.all([...document.querySelectorAll('#menu img')].map(async i=>{try{await i.decode()}catch(error){throw Error('Preview decode failed: '+i.src+' '+error.message)}}));
    await document.fonts.load('24px Silkscreen');await document.fonts.load('24px Yanone');
    const rect=e=>e.getBoundingClientRect();
    const tiles=[...document.querySelectorAll('#menu button')].map(b=>{
     const r=rect(b);return {label:b.innerText,fit:r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&(innerWidth<=600||r.bottom<=innerHeight+1),labels:[...b.querySelectorAll('strong,small')].every(e=>rect(e).bottom<=r.bottom+1&&rect(e).right<=r.right+1&&e.scrollWidth<=e.clientWidth+1)};
    });
    return {tiles,images:document.querySelectorAll('#menu img').length,fonts:[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family),scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight};
   });
   assert.equal(result.images,5);assert.ok(result.fonts.includes('Silkscreen')&&result.fonts.includes('Yanone'),JSON.stringify(result));
   assert.ok(result.tiles.every(t=>t.fit&&t.labels),JSON.stringify(result));
   assert.ok(result.scrollWidth<=width+1);if(width>600)assert.ok(result.scrollHeight<=height+1,JSON.stringify(result));
   await page.keyboard.press('Space');assert.equal(await page.locator('#menu .scanned').count(),1);
   assert.match(await page.locator('#status').innerText(),/^The Office — Wrestling management/);
   assert.equal(await page.locator('#menu .scanned').evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
   await page.screenshot({path:output+'/hub-'+width+'x'+height+'.png',fullPage:true});
   await page.locator('#menu button').filter({hasText:'Accessibility settings'}).click();
   await page.locator('#settings button').filter({hasText:'Test and calibrate switches'}).click();
   await page.keyboard.press('Space');
   await page.keyboard.press('Enter');
   assert.match(await page.locator('#switch-report').innerText(),/Practice selections: 1/);
   assert.equal(await page.locator('#status').innerText(),'Practice target — Select this target to practise.');
   await page.locator('#calibration-controls button').filter({hasText:'Input filter:'}).click();
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('narbe-scan-settings')).inputSensitivity),100);
   await page.locator('#calibration-controls button').filter({hasText:'Back to settings'}).click();
   await page.locator('#settings button').filter({hasText:'Back to games'}).click();
   assert.ok(await page.locator('#menu').isVisible());
   await page.locator('#menu button').filter({hasText:'Accessibility settings'}).click();
   await page.locator('#settings button').filter({hasText:'Player profiles'}).click();
   await page.keyboard.press('Space');
   await page.waitForTimeout(150);
   await page.keyboard.press('Space');
   await page.keyboard.press('Enter');
   assert.equal(await page.locator('#profile-label').innerText(),'Player 2');
   await page.locator('#profile-controls button').filter({hasText:'Back to settings'}).click();
   await page.locator('#settings button').filter({hasText:'Scan:'}).click();
   await page.locator('#settings button').filter({hasText:'Player profiles'}).click();
   await page.locator('#profile-controls button').filter({hasText:'Player 1'}).click();
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-v1')).scanInterval),2000);
   await page.locator('#profile-controls button').filter({hasText:'Player 2'}).click();
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-v1')).scanInterval),3000);
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-profiles-v1')).selected),1);
   await page.screenshot({path:output+'/profiles-'+width+'x'+height+'.png',fullPage:true});
   await page.locator('#profile-controls button').filter({hasText:'Back to games'}).click();
   for(const game of games){
    await page.locator('#menu button').filter({has:page.locator('strong',{hasText:game.title})}).click();
    assert.equal(await page.locator('#info-title').innerText(),game.title);
    assert.match(await page.locator('#info-content').innerText(),/Controls:/);
    assert.equal(await page.locator('#player').isVisible(),false);
    assert.equal(await page.locator('#info-controls button').count(),3);
    const fit=await page.locator('#info-controls').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight+1);
    assert.ok(fit,game.id+' info controls outside viewport '+width+'x'+height);
    await page.locator('#info-controls button').filter({hasText:'Read information'}).click();
    if(game.id==='office')await page.screenshot({path:output+'/info-'+width+'x'+height+'.png',fullPage:true});
    await page.locator('#info-controls button').filter({hasText:'Back to games'}).click();
   }
   await page.locator('#menu button').filter({has:page.locator('strong',{hasText:'The Office'})}).click();
   await page.locator('#info-controls button').filter({hasText:'Play The Office'}).click();
   assert.ok(await page.locator('#player').isVisible());
   await page.locator('#back').click();
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('switch-hub-recent-v1'))),[[],['office'],[],[]]);
   await page.locator('#menu button').filter({hasText:'Recently played'}).click();
   assert.match(await page.locator('#recent-controls').innerText(),/Play again: The Office/);
   await page.locator('#recent-controls button').filter({hasText:'Play again: The Office'}).click();
   assert.ok(await page.locator('#player').isVisible());
   await page.locator('#back').click();
   await page.locator('#menu button').filter({hasText:'Accessibility settings'}).click();
   await page.locator('#settings button').filter({hasText:'Player profiles'}).click();
   await page.locator('#profile-controls button').filter({hasText:'Player 1'}).click();
   await page.locator('#profile-controls button').filter({hasText:'Back to games'}).click();
   assert.equal(await page.locator('#menu button').filter({hasText:'Recently played'}).count(),0);
   await page.locator('#menu button').filter({hasText:'Accessibility settings'}).click();
   await page.locator('#settings button').filter({hasText:'Advanced accessibility'}).click();
   await page.locator('#advanced-controls button').filter({hasText:'High contrast:'}).click();
   await page.locator('#advanced-controls button').filter({hasText:'Larger text:'}).click();
   await page.locator('#advanced-controls button').filter({hasText:'Reduced motion:'}).click();
   await page.locator('#advanced-controls button').filter({hasText:'Highlight colour:'}).click();
   assert.deepEqual(await page.evaluate(()=>[document.documentElement.dataset.contrast,document.documentElement.dataset.largeText,document.documentElement.dataset.motion,document.documentElement.dataset.highlight]),['high','true','reduced','cyan']);
   await page.screenshot({path:output+'/advanced-'+width+'x'+height+'.png',fullPage:true});
   await page.locator('#advanced-controls button').filter({hasText:'Speech options'}).click();
   await page.locator('#advanced-controls button').filter({hasText:'Speech speed:'}).click();
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('narbe-voice-settings')).rate),1.25);
   await page.locator('#advanced-controls button').filter({hasText:'Display options'}).click();
   await page.locator('#advanced-controls button').filter({hasText:'Scanning options'}).click();
   await page.locator('#advanced-controls button').filter({hasText:'Wait for speech:'}).click();
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('narbe-scan-settings')).waitForSpeech),true);
   await page.locator('#advanced-controls button').filter({hasText:'Back to settings'}).click();
   await page.locator('#settings button').filter({hasText:'Player profiles'}).click();
   await page.locator('#profile-controls button').filter({hasText:'Player 2'}).click();
   assert.equal(await page.evaluate(()=>document.documentElement.dataset.contrast),'normal');
   await page.locator('#profile-controls button').filter({hasText:'Back to settings'}).click();
   await page.locator('#settings button').filter({hasText:'Getting started'}).click();
   const saved=await page.evaluate(()=>localStorage.getItem('switch-hub-v1'));
   await page.locator('#tutorial-controls button').filter({hasText:'Practise two switches'}).click();
   await page.keyboard.press('Space');await page.keyboard.press('Enter');
   assert.equal(await page.locator('#tutorial-title').innerText(),'Choose the correct item');
   await page.keyboard.press('Space');await page.waitForTimeout(150);await page.keyboard.press('Space');await page.waitForTimeout(150);await page.keyboard.press('Enter');
   assert.equal(await page.locator('#tutorial-title').innerText(),'Return safely');
   await page.waitForTimeout(150);await page.keyboard.press('Space');await page.keyboard.press('Enter');
   assert.equal(await page.locator('#tutorial-title').innerText(),'Well done!');
   await page.locator('#tutorial-controls button').filter({hasText:'Practise again'}).click();
   await page.locator('#tutorial-controls button').filter({hasText:'Practise one switch'}).click();
   await page.waitForFunction(()=>document.querySelector('#tutorial-controls .scanned')?.textContent==='Select me',null,{timeout:8000});
   await page.keyboard.press('Enter');
   assert.equal(await page.locator('#tutorial-title').innerText(),'Choose the correct item');
   assert.equal(await page.evaluate(()=>localStorage.getItem('switch-hub-v1')),saved);
   await page.screenshot({path:output+'/tutorial-'+width+'x'+height+'.png',fullPage:true});
   await page.locator('#tutorial-controls button').filter({hasText:'Back to games'}).click();
   console.log('PASS tutorial '+width+'x'+height);
   console.log('PASS advanced accessibility '+width+'x'+height);
   console.log('PASS recent games '+width+'x'+height);
   console.log('PASS game information '+width+'x'+height);
   console.log('PASS profiles '+width+'x'+height);
   console.log('PASS calibration '+width+'x'+height);
   console.log('PASS '+width+'x'+height+' '+JSON.stringify(result));
  }finally{await page.close()}
 }
}finally{await browser.close();server.close()}
