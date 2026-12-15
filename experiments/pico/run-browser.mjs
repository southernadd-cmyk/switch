import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const root=resolve('experiments/pico');
const server=createServer(async(req,res)=>{
 try{
  const p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!p.startsWith(root+'/'))throw Error('bad path');
  const body=await readFile(p);
  res.writeHead(200,{'Content-Type':extname(p)==='.mjs'?'text/javascript':'text/html'});
  res.end(body);
 }catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch();
try{
 const page=await browser.newPage({acceptDownloads:true});
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Network.enable');
 await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
 const urls=new Map(),bytes=new Map();
 cdp.on('Network.requestWillBeSent',e=>urls.set(e.requestId,e.request.url));
 cdp.on('Network.loadingFinished',e=>{const url=urls.get(e.requestId);if(url?.startsWith('https://cdn.jsdelivr.net/'))bytes.set(url,(bytes.get(url)||0)+e.encodedDataLength)});
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
 await page.locator('#model').setInputFiles('pico-benchmark/model.onnx');
 await page.locator('#fixture').setInputFiles('pico-benchmark/fixture.json');
 await page.locator('#run').click();
 await page.waitForFunction(()=>/Inference completed|Benchmark failed/.test(document.querySelector('#status').textContent),null,{timeout:180000});
 const status=await page.locator('#status').innerText();
 if(!status.startsWith('Inference completed'))throw Error(status+' '+await page.locator('#report').innerText());
 const result=JSON.parse(await page.locator('#report').innerText());
 result.coldRuntimeWireBytes=[...bytes.values()].reduce((a,b)=>a+b,0);
 result.coldRuntimeRequests=Object.fromEntries(bytes);
 if(!result.coldRuntimeWireBytes)throw Error('Missing cold runtime network evidence');
 result.fixedFixtureTransferEstimate=result.coldRuntimeWireBytes+result.modelBytes+result.fixtureBytes;
 result.scope='Fixed reference only; excludes general text frontend, voice packs and application shell.';
 await writeFile('pico-benchmark/browser-report.json',JSON.stringify(result,null,2));
 const samples=await page.evaluate(async()=>Array.from(new Uint8Array(await (await fetch(document.querySelector('#audio').src)).arrayBuffer())));
 await writeFile('pico-benchmark/browser.wav',Buffer.from(samples));
 console.log(JSON.stringify(result,null,2));
}finally{await browser.close();server.close()}
