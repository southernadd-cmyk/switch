import {readFile,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
const dir=resolve('pico-frontend'),src=resolve('experiments/pico');
const runtime=['ort.wasm.min.mjs','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm'];
for(const n of runtime){const r=await fetch('https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/'+n);if(!r.ok)throw Error(n);await writeFile(dir+'/'+n,Buffer.from(await r.arrayBuffer()))}
const server=createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/pico/index.html'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Offline Pico test</title>');return}
 if(!path.startsWith('/pico/'))throw Error('scope');
 const n=path.slice(6);if(!/^[a-zA-Z0-9._-]+$/.test(n))throw Error('path');
 const base=['engine.mjs','frontend.mjs','cache-worker.js'].includes(n)?src:dir;
 const p=resolve(base,n),data=await readFile(p);
 res.setHeader('Content-Type',/\.(mjs|js)$/.test(n)?'text/javascript':extname(n)==='.wasm'?'application/wasm':'application/octet-stream');res.end(data);
}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch();
try{
 const ctx=await browser.newContext(),page=await ctx.newPage(),url='http://127.0.0.1:'+server.address().port+'/pico/index.html';
 await page.goto(url);
 const entries=await page.evaluate(async()=>{
  if(await navigator.serviceWorker.getRegistration())throw Error('unexpected pre-opt-in worker');
  await navigator.serviceWorker.register('./cache-worker.js');
  await navigator.serviceWorker.ready;
  if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}));
  const c=await caches.open('pico-experiment-v1');return (await c.keys()).map(r=>r.url);
 });
 const expected=['index.html','engine.mjs','frontend.mjs',...runtime,'model.onnx','lexicon.json','vocab.json','labels.json','eleanor.bin','edith.bin','otis.bin','frank.bin'].map(n=>new URL(n,url).href).sort();
 if(JSON.stringify(entries.sort())!==JSON.stringify(expected))throw Error('Unexpected cache contents: '+JSON.stringify(entries));
 await ctx.setOffline(true);
 await page.reload({waitUntil:'load'});
 const results=await page.evaluate(async()=>{
  const {createEngine,loadPico}=await import('./engine.mjs');
  let loads=0,played=0,fallbacks=0;
  const engine=createEngine({load:()=>{loads++;return loadPico()},play:pcm=>{if(!pcm.length)throw Error('empty');played++},stop(){},fallback(){fallbacks++}});
  await Promise.all([engine.ready(),engine.ready()]);
  const a=await engine.speak('Select player two.','edith');
  const b=await engine.speak('Select profile.','frank');
  const c=await engine.speak('zzzzunknownword','frank');
  return {loads,played,fallbacks,results:[a,b,c]};
 });
 if(results.loads!==1||results.played!==2||results.fallbacks!==1||results.results.join(',')!=='played,played,fallback')throw Error(JSON.stringify(results));
 const report={cachedAssets:entries.length,offlineReload:true,...results,scope:'Same-origin experimental cache; playback callback tested, not physical audio or cross-game integration.'};
 await writeFile(dir+'/offline-report.json',JSON.stringify(report,null,2));console.log(report);
}finally{await browser.close();server.close()}
