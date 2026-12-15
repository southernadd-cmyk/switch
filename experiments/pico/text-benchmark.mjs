import {readFile,writeFile} from 'node:fs/promises';
import {tokenize,styleFor} from './frontend.mjs';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {resolve,extname} from 'node:path';
const dir=resolve('pico-frontend'),source=resolve('experiments/pico');
const lex=JSON.parse(await readFile(dir+'/lexicon.json')),vocab=JSON.parse(await readFile(dir+'/vocab.json')),reference=JSON.parse(await readFile(dir+'/reference.json'));
const labels=JSON.parse(await readFile(dir+'/labels.json'));
const comparisons=Object.entries(reference).map(([phrase,expected])=>{try{const actual=tokenize(phrase,lex,vocab,labels);return {phrase,mode:Object.hasOwn(labels,phrase.toLowerCase())?'reference label':'dynamic',exact:JSON.stringify(actual)===JSON.stringify(expected),actual,expected}}catch(e){return {phrase,exact:false,error:e.message}}});
const server=createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Pico experiment</title>');return}
 const base=path==='/frontend.mjs'?source:dir,p=resolve(base,'.'+path);if(!p.startsWith(base+'/'))throw Error('invalid path');
 const body=await readFile(p);res.setHeader('Content-Type',extname(p)==='.mjs'?'text/javascript':'application/octet-stream');res.end(body);
}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch();
try{
 const page=await browser.newPage();
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Network.enable');
 await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
 const urls=new Map(),wire=new Map();
 cdp.on('Network.requestWillBeSent',e=>urls.set(e.requestId,e.request.url));
 cdp.on('Network.loadingFinished',e=>{const url=urls.get(e.requestId);if(url)wire.set(url,(wire.get(url)||0)+e.encodedDataLength)});
 await page.goto('http://127.0.0.1:'+server.address().port+'/');
 const report=await page.evaluate(async()=>{
  const {tokenize,styleFor}=await import('/frontend.mjs');
  const base='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
  const ort=await import(base+'ort.wasm.min.mjs');ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=base;
  const [model,lex,vocab,labels]=await Promise.all([fetch('/model.onnx').then(r=>r.arrayBuffer()),fetch('/lexicon.json').then(r=>r.json()),fetch('/vocab.json').then(r=>r.json()),fetch('/labels.json').then(r=>r.json())]);
  const session=await ort.InferenceSession.create(model,{executionProviders:['wasm']});
  const results=[];
  try{
   for(const name of ['eleanor','edith','otis','frank']){
    const pack=new Float32Array(await fetch('/'+name+'.bin').then(r=>r.arrayBuffer()));
    // Not a precomputed phrase fixture: compose tokens in the browser.
    const text='Select player two.';
    const t=performance.now(),ids=tokenize(text,lex,vocab,labels),style=styleFor(pack,ids);
    const r=await session.run({input_ids:new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[1,ids.length]),style:new ort.Tensor('float32',style,[1,256]),speed:new ort.Tensor('float32',Float32Array.of(1),[1])});
    const pcm=Float32Array.from(r.waveform.data);
    if(!pcm.length||!pcm.every(Number.isFinite)||!pcm.some(x=>Math.abs(x)>1e-5))throw Error('Invalid speech output '+name);
    results.push({name,text,ms:performance.now()-t,samples:pcm.length});
    for(const v of Object.values(r))v.dispose?.();
   }
  }finally{await session.release()}
  return results;
 });
 const transferBytes=[...wire.values()].reduce((a,b)=>a+b,0);
 const required=['/model.onnx','/vocab.json','/lexicon.json','/labels.json','/frontend.mjs','/eleanor.bin','/edith.bin','/otis.bin','/frank.bin'];
 for(const p of required)if(![...wire].some(([url,n])=>new URL(url).pathname===p&&n>0))throw Error('Missing transfer evidence '+p);
 if(![...wire].some(([url,n])=>url.includes('cdn.jsdelivr.net')&&url.endsWith('.wasm')&&n>0))throw Error('Missing runtime transfer evidence');
 const dynamic=comparisons.filter(x=>x.mode==='dynamic');
 const result={comparisons,exactMatches:comparisons.filter(x=>x.exact).length,dynamicExactMatches:dynamic.filter(x=>x.exact).length,dynamicTotal:dynamic.length,voiceRuns:report,transferBytes,transferByUrl:Object.fromEntries(wire),sizeTargetPassed:transferBytes<15000000,shortPhraseTargetPassed:report.every(x=>x.ms<500),lexiconWords:Object.keys(lex).length,limitation:'Bounded dictionary only; excludes production shell, caching and acoustic acceptance.'};
 await writeFile(dir+'/text-report.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
 if(!result.sizeTargetPassed||!result.shortPhraseTargetPassed)throw Error('Prototype exceeded size or latency budget');
}finally{await browser.close();server.close()}
