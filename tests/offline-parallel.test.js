import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {createOfflineManager,offlinePaths,offlineSupported,OFFLINE_DOWNLOAD_CONCURRENCY,OFFLINE_INFLIGHT_BYTES,offlineFileTimeout,offlineSize,OFFLINE_META} from '../offline-games.js';
const digest=b=>createHash('sha256').update(b).digest('hex');
const origin='https://example.test',id='pipes',root=origin+offlinePaths[id],base='switch-hub-offline-v1:'+id+':';
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function release(label,sizes){
 const config={schemaVersion:1,id,title:'Pipes fixture',description:'A verified game',version:label,launchPath:'./',standalone:true,profileSaves:1,hubs:{switch:true,benny:false}};
 const assets=new Map([['index.html',Buffer.from('<h1>'+label+'</h1>')],['hub.config.json',Buffer.from(JSON.stringify(config))]]);
 let n=0;for(const size of sizes)assets.set('assets/file-'+String(n).padStart(4,'0')+'.bin',Buffer.alloc(size,n++%251));
 const files=[...assets].map(([path,b])=>({path,bytes:b.length,sha256:digest(b)})).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
 return {assets,manifest:{schemaVersion:1,gameId:id,version:digest(JSON.stringify(files)),entry:'index.html',files,totalBytes:files.reduce((sum,f)=>sum+f.bytes,0)}};
}
const sizes=n=>Array.from({length:n},(_,i)=>i%13===0?0:2048+(i%17)*256);
function fixture({concurrency=OFFLINE_DOWNLOAD_CONCURRENCY,latency=1,estimate}={}){
 const caches=new Map(),activity={pending:0,maxPending:0,network:0,maxNetwork:0,expected:0,maxExpected:0,writeAfterDelete:0,deleteWhileWriting:0,corruptWhileWriting:0,writes:0};
 let current,slowWrites=false,corrupt=false,cancelOnWrite=null;const reserved=new Map();
 class FakeCache{
  constructor(name){this.name=name;this.items=new Map();this.deleted=false;this.pending=0}
  async put(url,response){
   const stage=this.name.startsWith(base);
   if(stage){this.pending++;activity.pending++;activity.maxPending=Math.max(activity.maxPending,activity.pending);cancelOnWrite?.()}
   try{
    if(stage&&slowWrites)await pause(50);
    const data=await response.arrayBuffer();
    if(this.deleted)activity.writeAfterDelete++;
    this.items.set(url,{data,headers:response.headers});if(stage)activity.writes++;
   }finally{if(stage){this.pending--;activity.pending--;activity.expected-=reserved.get(url)||0;reserved.delete(url)}}
  }
  async match(url){const v=this.items.get(url);return v?new Response(v.data,{headers:v.headers}):undefined}
  async keys(){return [...this.items.keys()].map(url=>({url}))}
  async delete(url){return this.items.delete(url)}
 }
 const storage={
  has:async n=>caches.has(n),keys:async()=>[...caches.keys()],
  open:async n=>{if(!caches.has(n))caches.set(n,new FakeCache(n));return caches.get(n)},
  match:async(url,{cacheName})=>caches.get(cacheName)?.match(url),
  delete:async n=>{const c=caches.get(n);if(c){if(c.pending)activity.deleteWhileWriting++;c.deleted=true}return caches.delete(n)}
 };
 const reg={scope:root,active:{state:'activated',scriptURL:root+'offline-worker.js'},unregister:async()=>{activity.unregistered=(activity.unregistered||0)+1;registered=false;return true}};
 let registered=true,busy=false;
 const serviceWorker={register:async()=>{registered=true;return reg},getRegistration:async()=>registered?reg:null};
 const locks={request:async(name,_opts,fn)=>fn(busy&&name===base.slice(0,-1)?null:{})};
 async function fetcher(url,{signal}){
  if(url===root+'offline-manifest.json')return new Response(JSON.stringify(current.manifest));
  const path=decodeURIComponent(url.slice(root.length)),body=current.assets.get(path);
  if(!body)return new Response('missing',{status:404});
  // inspect() fetches config once before staging; its subsequent staging
  // fetch is tracked normally. Exclude the first control request from bytes.
  if(path!=='hub.config.json'||reserved.has(url)){reserved.set(url,body.length);activity.expected+=body.length;activity.maxExpected=Math.max(activity.maxExpected,activity.expected)}
  else reserved.set(url,0);
  activity.network++;activity.maxNetwork=Math.max(activity.maxNetwork,activity.network);
  try{
   // Force already-started Cache.put calls to remain pending when the
   // fourth worker detects corruption. Browser writes are not cancellable.
   if(corrupt&&path==='assets/file-0003.bin'){
    for(let i=0;i<100&&!activity.pending;i++)await pause(2);
    activity.corruptWhileWriting=activity.pending;
    const damaged=Buffer.from(body);damaged[0]^=255;return new Response(damaged)
   }
   await new Promise((resolve,reject)=>{
    if(signal.aborted){reject(signal.reason);return}
    const timer=setTimeout(()=>{signal.removeEventListener('abort',onAbort);resolve()},latency);
    function onAbort(){clearTimeout(timer);reject(signal.reason)}
    signal.addEventListener('abort',onAbort,{once:true});
   });
   return new Response(body);
  }finally{activity.network--}
 }
 const manager=createOfflineManager({origin,storage,serviceWorker,locks,fetcher,subtle:webcrypto.subtle,concurrency,estimate});
 return {manager,activity,storage,reg,busy(value){busy=value},set(r,o={}){current=r;slowWrites=!!o.slowWrites;corrupt=!!o.corrupt;cancelOnWrite=o.cancelOnWrite??null;reserved.clear();activity.expected=0},async pointer(){return (await storage.match(root+'offline-installed.json',{cacheName:OFFLINE_META}))?.json()}};
}
test('offline allowlist uses exact IDs and case-sensitive paths, includes precisely the twenty-one approved titles; large transfer timeout stays bounded',()=>{
 assert.equal(offlinePaths.pipes,'/pipes/');assert.equal(offlinePaths['the-goblins-rest'],'/goblins-rest/');assert.equal(offlinePaths['football-manager'],'/footballManager/');assert.equal(offlinePaths['far-lantern'],'/far-lantern/');
 assert.deepEqual(offlinePaths,{broom:'/broom/',headswap:'/headswap/','swamp-gate':'/swamp-gate/',pipes:'/pipes/','the-goblins-rest':'/goblins-rest/','football-manager':'/footballManager/','far-lantern':'/far-lantern/','hell-descent':'/doom/',scree:'/scree/',taxi:'/taxi/',thornmoot:'/thornmoot/','dr-gary-pringle':'/afterstep-play/',merlin:'/merlin/',unremembered:'/scp/',deadsignal:'/deadsignal/','ink-ember':'/ink-ember-unity/','clockwork-nightingale':'/clockwork-nightingale-playtest/',bass:'/bass/',office:'/wrestler/switch/',scrapzilla:'/scrapzilla/',civ2:'/civ2/'});
 for(const game of ['broom','headswap','swamp-gate','pipes','the-goblins-rest','football-manager','far-lantern','hell-descent','scree','taxi','thornmoot','dr-gary-pringle','merlin','unremembered','deadsignal','ink-ember','clockwork-nightingale','bass','office','scrapzilla','civ2'])assert.ok(offlineSupported(game));
 assert.equal(offlineSupported('farLantern'),false);assert.equal(offlineSupported('footballManager'),false);assert.equal(offlineSupported('goblins-rest'),false);assert.equal(offlineSupported('afterstep-play'),false);assert.equal(offlineSupported('drGaryPringle'),false);assert.equal(offlineSupported('Merlin'),false);assert.equal(offlineSupported('Thornmoot'),false);assert.equal(offlineSupported('scp'),false);assert.equal(offlineSupported('dead-signal'),false);assert.equal(offlineSupported('ink-ember-unity'),false);assert.equal(offlineSupported('dawn-chorus'),false);assert.equal(offlineSupported('clockwork-nightingale-playtest'),false);assert.equal(offlineSupported('BASS'),false);assert.equal(offlineSupported('wrestler'),false);assert.equal(offlineSupported('Scrapzilla'),false);assert.equal(offlineSupported('Civ2'),false);assert.equal(offlineSupported('openciv2'),false);
 assert.equal(offlineSize(52424177),'52.4 MB');assert.equal(offlineSize(524),'524 bytes');assert.equal(offlineFileTimeout(0),30000);assert.ok(offlineFileTimeout(16*1024*1024)>30000);assert.equal(offlineFileTimeout(64*1024*1024),20*60*1000);
});
test('bounded parallel downloader verifies 906 files, including empty assets, before atomic publication',async()=>{
 const f=fixture(),r=release('large',sizes(904)),progress=[];f.set(r);
 const result=await f.manager.install(id,r.manifest.version,{progress:p=>progress.push(p)});
 assert.equal(result.version,r.manifest.version);assert.equal(result.files.length,906);
 assert.equal((await f.pointer()).version,r.manifest.version);assert.equal((await f.manager.state(id)).ready,true);
 assert.equal(f.activity.maxNetwork,OFFLINE_DOWNLOAD_CONCURRENCY,'parallel file requests reach the cap');
 assert.ok(f.activity.maxPending<=OFFLINE_DOWNLOAD_CONCURRENCY);
 assert.ok(progress.some(p=>p.received>p.loaded),'stream progress distinguishes unverified bytes');
 for(let i=1;i<progress.length;i++){assert.ok(progress[i].loaded>=progress[i-1].loaded);assert.ok(progress[i].received>=progress[i-1].received);assert.ok(progress[i].completed>=progress[i-1].completed);assert.ok(progress[i].received<=r.manifest.totalBytes)}
 assert.deepEqual(progress.at(-1),{loaded:r.manifest.totalBytes,received:r.manifest.totalBytes,total:r.manifest.totalBytes,completed:906,fileCount:906,stage:'worker'});
 assert.equal(f.activity.deleteWhileWriting,0);assert.equal(f.activity.writeAfterDelete,0);
});
test('large files reserve bytes until their verified cache writes settle',async()=>{
 // Four 18 MiB assets cannot all be staged simultaneously under 64 MiB.
 const f=fixture(),r=release('large-files',Array(4).fill(18*1024*1024));f.set(r,{slowWrites:true});
 const result=await f.manager.install(id,r.manifest.version);
 assert.equal(result.files.length,6);assert.ok(f.activity.maxExpected>OFFLINE_INFLIGHT_BYTES/2);
 assert.ok(f.activity.maxExpected<=OFFLINE_INFLIGHT_BYTES,'declared in-flight asset bytes stay under the cap');
 assert.equal((await f.manager.state(id)).ready,true);assert.equal(f.activity.expected,0);
 await f.manager.remove(id);
});
test('corrupt and cancelled parallel update join every staging write before cleanup and keep previous release',async()=>{
 const f=fixture(),old=release('old',sizes(4)),next=release('new',sizes(904));
 f.set(old);await f.manager.install(id,old.manifest.version);
 f.set(next,{slowWrites:true,corrupt:true});await assert.rejects(()=>f.manager.install(id,next.manifest.version),/verification failed/);
 assert.ok(f.activity.corruptWhileWriting>0,'test exercised corruption while writes were pending');
 assert.equal(f.activity.pending,0);assert.equal(f.activity.deleteWhileWriting,0);assert.equal(f.activity.writeAfterDelete,0);
 assert.equal((await f.pointer()).version,old.manifest.version);assert.equal((await f.manager.state(id)).ready,true);
 assert.deepEqual((await f.storage.keys()).filter(n=>n.startsWith(base)),[base+old.manifest.version]);
 const controller=new AbortController();f.set(next,{slowWrites:true,cancelOnWrite:()=>controller.abort()});
 await assert.rejects(()=>f.manager.install(id,next.manifest.version,{signal:controller.signal}),/cancelled/i);
 assert.equal(f.activity.pending,0);assert.equal(f.activity.deleteWhileWriting,0);assert.equal(f.activity.writeAfterDelete,0);
 assert.equal((await f.pointer()).version,old.manifest.version);assert.equal((await f.manager.state(id)).ready,true);
 assert.deepEqual((await f.storage.keys()).filter(n=>n.startsWith(base)),[base+old.manifest.version]);
});
test('quota check reserves space for the replacement while retaining the previous verified release',async()=>{
 const old=release('quota-old',sizes(4)),next=release('quota-next',sizes(20));
 let quota=1e9,usage=0;
 const f=fixture({estimate:async()=>({quota,usage})});f.set(old);await f.manager.install(id,old.manifest.version);
 usage=old.manifest.totalBytes;quota=usage+next.manifest.totalBytes-1;
 f.set(next);await assert.rejects(()=>f.manager.install(id,next.manifest.version),/Not enough browser storage/);
 assert.equal((await f.pointer()).version,old.manifest.version);assert.equal((await f.manager.state(id)).ready,true);
 assert.deepEqual((await f.storage.keys()).filter(n=>n.startsWith(base)),[base+old.manifest.version]);
});
if(process.env.OFFLINE_BENCHMARK==='1')test('deterministic 906-file latency benchmark matches Far Lantern package size',async t=>{
 const target=52424177,label='bench',arr=Array.from({length:904},(_,i)=>35000+(i%23)*2000);
 const prelim=release(label,[]).manifest.totalBytes,delta=target-prelim-arr.reduce((n,b)=>n+b,0);
 arr[arr.length-1]+=delta;const r=release(label,arr);assert.equal(r.manifest.totalBytes,target);
 const times=[];
 for(const concurrency of [1,4]){
  const f=fixture({concurrency,latency:5});f.set(r);const start=performance.now();
  const result=await f.manager.install(id,r.manifest.version);times.push(performance.now()-start);
  assert.equal(result.files.length,906);assert.equal(f.activity.maxNetwork,concurrency);
  await f.manager.remove(id);
 }
 t.diagnostic('Controlled 5 ms per-file mock latency + real hashing/Response/cache-fixture writes (not live network): serial '+times[0].toFixed(0)+' ms, 4-worker '+times[1].toFixed(0)+' ms');
});

test('startup reclaims only exact orphan game caches under a non-busy lock',async()=>{
 const f=fixture(),r=release('verified',sizes(3));f.set(r);await f.manager.install(id,r.manifest.version);
 const orphan=base+'1'.repeat(64),foreign='other-app:'+id,invalid=base+'not-a-version',uninstalled='switch-hub-offline-v1:broom:'+'2'.repeat(64);
 for(const name of [orphan,foreign,invalid,uninstalled])await f.storage.open(name);
 f.busy(true);await f.manager.list();assert.ok(await f.storage.has(orphan),'busy game must not be cleaned');
 assert.equal(await f.storage.has(uninstalled),false);
 f.busy(false);await f.manager.list();assert.equal(await f.storage.has(orphan),false);
 for(const name of [base+r.manifest.version,foreign,invalid,OFFLINE_META])assert.ok(await f.storage.has(name),name);
 assert.equal((await f.manager.state(id)).ready,true);
 // A damaged pointer cannot justify deleting any possibly recoverable cache.
 await (await f.storage.open(OFFLINE_META)).put(root+'offline-installed.json',new Response('{}'));
 await f.storage.open(orphan);await f.manager.list();assert.ok(await f.storage.has(orphan));assert.ok(await f.storage.has(base+r.manifest.version));
});
test('removal unregisters only the exact Hub-owned game worker after deleting its download',async()=>{
 const f=fixture(),r=release('worker',sizes(3));f.set(r);await f.manager.install(id,r.manifest.version);
 await f.manager.remove(id);assert.equal(f.activity.unregistered,1);assert.equal(await f.pointer(),undefined);assert.equal(await f.storage.has(base+r.manifest.version),false);
 f.set(r);await f.manager.install(id,r.manifest.version);f.reg.active.scriptURL=root+'standalone-sw.js';
 await f.manager.remove(id);assert.equal(f.activity.unregistered,1,'different worker is not unregistered');
});
