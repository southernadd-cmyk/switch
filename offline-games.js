// Explicit, verified, game-scoped offline downloads. Never put a game in the
// launcher shell, never cache saves, never use an unverified partial release.
import {validate} from './catalogue.js';
export const offlinePaths=Object.freeze({broom:'/broom/',headswap:'/headswap/','swamp-gate':'/swamp-gate/',pipes:'/pipes/','the-goblins-rest':'/goblins-rest/','football-manager':'/footballManager/','far-lantern':'/far-lantern/','hell-descent':'/doom/',scree:'/scree/',taxi:'/taxi/',thornmoot:'/thornmoot/','dr-gary-pringle':'/afterstep-play/',merlin:'/merlin/',unremembered:'/scp/',deadsignal:'/deadsignal/','ink-ember':'/ink-ember-unity/','clockwork-nightingale':'/clockwork-nightingale-playtest/',bass:'/bass/',office:'/wrestler/switch/',scrapzilla:'/scrapzilla/',civ2:'/civ2/'});
export const OFFLINE_DOWNLOAD_CONCURRENCY=4;
export const OFFLINE_INFLIGHT_BYTES=64*1024*1024;
// Keep control requests at 30 seconds. Steadily arriving assets get time
// proportional to their size (32 KiB/s), capped at 20 minutes. A stalled
// stream still aborts after 30 seconds of inactivity.
export const offlineFileTimeout=bytes=>Math.min(20*60*1000,30000+Math.ceil(bytes/(32*1024))*1000);
export const OFFLINE_META='switch-hub-offline-meta-v1';
const PREFIX='switch-hub-offline-v1:',hex=/^[a-f0-9]{64}$/,LIMIT=256*1024*1024,FILE_LIMIT=64*1024*1024,JSON_LIMIT=512*1024;
export const offlineSupported=id=>Object.hasOwn(offlinePaths,id);
const cacheName=(id,version)=>PREFIX+id+':'+version;
const lockName=id=>PREFIX+id;
const cleanPath=path=>typeof path==='string'&&path.length<=240&&path.split('/').every(part=>/^[A-Za-z0-9_. -]+$/.test(part)&&!part.startsWith('.'))&&!/(^|\/)(?:tests?|node_modules|tools|scripts|saves?|private)(\/|$)/i.test(path)&&!/\.(?:zip|rar|7z|tar|gz|map|log)$/i.test(path)&&!/(^|\/)offline-(?:manifest\.json|worker\.js|installed\.json)$/.test(path);
export const offlineFileUrl=(root,path)=>new URL(path.split('/').map(encodeURIComponent).join('/'),root).href;
const sha=async (subtle,data)=>Array.from(new Uint8Array(await subtle.digest('SHA-256',data)),n=>n.toString(16).padStart(2,'0')).join('');
const sorted=(a,b)=>a.path<b.path?-1:a.path>b.path?1:0;
const abort=signal=>{if(signal?.aborted)throw new DOMException('Download cancelled','AbortError')};
const error=message=>new Error(message);

export async function validateOfflineManifest(raw,id,subtle=crypto.subtle){
 if(!offlineSupported(id)||raw?.schemaVersion!==1||raw.gameId!==id||!hex.test(raw.version??'')||raw.entry!=='index.html'||!Array.isArray(raw.files)||!raw.files.length||raw.files.length>2000||!Number.isSafeInteger(raw.totalBytes)||raw.totalBytes<=0||raw.totalBytes>LIMIT)throw error('Invalid offline release.');
 const paths=new Set(),files=[];
 for(const f of raw.files){
  if(!cleanPath(f?.path)||paths.has(f.path)||!Number.isSafeInteger(f.bytes)||f.bytes<0||f.bytes>FILE_LIMIT||!hex.test(f.sha256??''))throw error('Invalid offline release file.');
  paths.add(f.path);files.push({path:f.path,bytes:f.bytes,sha256:f.sha256});
 }
 files.sort(sorted);
 if(!paths.has('index.html')||!paths.has('hub.config.json')||files.reduce((sum,f)=>sum+f.bytes,0)!==raw.totalBytes||await sha(subtle,new TextEncoder().encode(JSON.stringify(files)))!==raw.version)throw error('Incomplete or inconsistent offline release.');
 return {schemaVersion:1,gameId:id,version:raw.version,entry:'index.html',files,totalBytes:raw.totalBytes};
}
function normalizeGame(raw,id,origin){
 const path=offlinePaths[id],entry={id,path,manifest:path+'hub.config.json',symbol:'🎮',discovered:true};
 const g=validate(raw,entry,origin);
 if(!g||![path,path+'index.html'].includes(g.path)||g.profileSaves!==1)throw error('Game is not available for offline play.');
 return g;
}
function storedGame(g,id,origin){
 if(!g||g.id!==id||g.manifest!==offlinePaths[id]+'hub.config.json'||![offlinePaths[id],offlinePaths[id]+'index.html'].includes(g.path))throw error('Invalid stored game.');
 // Run the same catalogue validation on stored download metadata, rather than
 // trusting an arbitrary cached path or newly added property.
 return normalizeGame({schemaVersion:1,id,title:g.title,description:g.description,version:g.version,launchPath:g.path,image:g.image,hubs:g.hubs,standalone:true,profileSaves:g.profileSaves,keyboardNavigation:g.keyboardNavigation,achievements:g.achievements},id,origin);
}
async function bytesOf(response,max,signal,onBytes=()=>{},exact=false){
 const reader=response.body?.getReader();
 if(!reader){const bytes=new Uint8Array(await response.arrayBuffer());if(bytes.length>max)throw error('A release file is larger than expected.');onBytes(bytes.length);return bytes}
 // The manifest provides the exact size for assets. Fill one bounded buffer
 // directly instead of retaining all chunks plus a second concatenated copy.
 const fixed=exact?new Uint8Array(max):null,parts=[];let length=0;
 try{for(;;){
  abort(signal);const {done,value}=await reader.read();abort(signal);if(done)break;
  const offset=length;length+=value.length;
  if(length>max){void reader.cancel();throw error('A release file is larger than expected.')}
  if(fixed)fixed.set(value,offset);else parts.push(value);onBytes(length);
 }}finally{reader.releaseLock()}
 if(fixed)return fixed.subarray(0,length);
 const bytes=new Uint8Array(length);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length}return bytes;
}
const json=bytes=>JSON.parse(new TextDecoder().decode(bytes));
export function offlineSize(bytes){return bytes<1000?bytes+' bytes':bytes>=1000000?(bytes/1000000).toFixed(1)+' MB':Math.round(bytes/1000)+' KB'}
export function createOfflineManager({origin,fetcher=fetch,storage,serviceWorker,locks,subtle=globalThis.crypto?.subtle,estimate,now=()=>Date.now(),concurrency=OFFLINE_DOWNLOAD_CONCURRENCY}={}){
 const available=!!(storage&&serviceWorker&&locks&&subtle&&AbortSignal.timeout&&AbortSignal.any);
 const workerCount=Math.max(1,Math.min(OFFLINE_DOWNLOAD_CONCURRENCY,Number.isInteger(concurrency)?concurrency:OFFLINE_DOWNLOAD_CONCURRENCY));
 const root=id=>new URL(offlinePaths[id],origin);
 const pointerUrl=id=>new URL('offline-installed.json',root(id)).href;
 const workerUrl=id=>new URL('offline-worker.js',root(id)).href;
 function need(id){if(!available)throw error('This browser does not support safe offline downloads.');if(!offlineSupported(id))throw error('This game is not available for offline play.')}
 async function fetchExact(url,signal,timeout=30000){
  abort(signal);
  const r=await fetcher(url,{cache:'no-store',redirect:'error',credentials:'same-origin',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(timeout)]):AbortSignal.timeout(timeout)});
  if(!r.ok||r.redirected||r.url&&r.url!==url)throw error('A download file could not be reached. Please reconnect and try again.');
  return r;
 }
 async function fetchJson(url,signal){const response=await fetchExact(url,signal);return bytesOf(response,JSON_LIMIT,signal)}
 async function inspect(id,signal){
  need(id);const [manifestBytes,configBytes]=await Promise.all([fetchJson(new URL('offline-manifest.json',root(id)).href,signal),fetchJson(new URL('hub.config.json',root(id)).href,signal)]);
  const manifest=await validateOfflineManifest(json(manifestBytes),id,subtle),config=manifest.files.find(f=>f.path==='hub.config.json');
  if(config.bytes!==configBytes.length||config.sha256!==await sha(subtle,configBytes))throw error('The game changed while checking the download. Try again.');
  return {manifest,game:normalizeGame(json(configBytes),id,origin)};
 }
 async function readPointer(id){
  if(!available||!offlineSupported(id))return null;
  try{
   const response=await storage.match(pointerUrl(id),{cacheName:OFFLINE_META});if(!response)return null;
   const p=json(await bytesOf(response,JSON_LIMIT)),manifest=await validateOfflineManifest(p,id,subtle);
   if(p.cacheName!==cacheName(id,manifest.version))return null;
   return {...manifest,cacheName:p.cacheName,game:storedGame(p.game,id,origin)};
  }catch{return null}
 }
 async function complete(pointer){
  if(!pointer||!await storage.has(pointer.cacheName))return false;
  const files=new Set((await (await storage.open(pointer.cacheName)).keys()).map(r=>r.url));
  return files.size===pointer.files.length&&pointer.files.every(f=>files.has(offlineFileUrl(root(pointer.gameId),f.path)));
 }
 const activeWorker=reg=>reg?.active?.state==='activated';
 async function workerReady(id){
  const reg=await serviceWorker.getRegistration(root(id).href);
  return activeWorker(reg)&&reg.scope===root(id).href&&reg.active.scriptURL===workerUrl(id);
 }
 async function state(id){
  const record=await readPointer(id);if(!record)return null;
  try{return {...record,ready:await complete(record)&&await workerReady(id)}}catch{return {...record,ready:false}}
 }
 // A tab can vanish mid-install without running its finally block. Only
 // sweep our exact versioned game-cache names, under the same exclusive lock
 // used by installations, removals and active play in other Hub tabs.
 async function sweepOrphans(records){
  const names=await storage.keys().catch(()=>[]);
  const candidates=new Map();
  for(const name of names){
   if(!name.startsWith(PREFIX))continue;
   const [id,version,...rest]=name.slice(PREFIX.length).split(':');
   if(rest.length||!offlineSupported(id)||!hex.test(version??''))continue;
   if(!candidates.has(id))candidates.set(id,[]);
   candidates.get(id).push(name);
  }
  await Promise.allSettled([...candidates].filter(([id,versions])=>versions.some(name=>name!==records.get(id)?.cacheName)).map(([id,versions])=>locks.request(lockName(id),{mode:'exclusive',ifAvailable:true},async lock=>{
   if(!lock)return;
   // Recheck under the lock, not against a stale list result. If a pointer
   // exists but cannot be validated (including a transient storage error),
   // preserve every version for this game rather than risk deleting a saveable
   // download. No user progress or unrelated CacheStorage entry is touched.
   const raw=await storage.match(pointerUrl(id),{cacheName:OFFLINE_META});
   const keep=raw?await readPointer(id):null;
   if(raw&&!keep)return;
   for(const name of versions)if(name!==keep?.cacheName)await storage.delete(name);
  })));
 }
 async function list(){
  if(!available)return new Map();
  const records=new Map((await Promise.all(Object.keys(offlinePaths).map(async id=>[id,await state(id)]))).filter(([,v])=>v));
  await sweepOrphans(records);
  return records;
 }
 async function exclusive(id,signal,run){
  need(id);abort(signal);
  // An offline game holds a shared lock until it returns to the Hub.
  // Other tabs cannot delete or replace its release in mid-play.
  return locks.request(lockName(id),{mode:'exclusive',ifAvailable:true},async lock=>{
   if(!lock)throw error('This download is in use in another tab. Close that game or download and try again.');
   abort(signal);return run();
  });
 }
 async function registerWorker(id,signal){
  const reg=await serviceWorker.register(workerUrl(id),{scope:root(id).href,updateViaCache:'none'});
  if(reg.scope!==root(id).href)throw error('The game could not set up offline play.');
  const deadline=now()+20000;
  while(now()<deadline){abort(signal);if(activeWorker(reg)&&reg.active.scriptURL===workerUrl(id)&&!reg.installing&&!reg.waiting)return;await new Promise(resolve=>setTimeout(resolve,100))}
  throw error('The game could not finish setting up offline play.');
 }
 async function install(id,approvedVersion,{signal,progress=()=>{}}={}){
  return exclusive(id,signal,async()=>{
   const {manifest,game}=await inspect(id,signal),previous=await readPointer(id);
   if(manifest.version!==approvedVersion)throw error('The download changed. Check its new size before confirming again.');
   if(previous?.version===manifest.version&&await complete(previous)){
    if(!await workerReady(id)){progress({loaded:manifest.totalBytes,received:manifest.totalBytes,total:manifest.totalBytes,completed:manifest.files.length,fileCount:manifest.files.length,stage:'worker'});await registerWorker(id,signal);abort(signal);if(!await workerReady(id))throw error('The game could not finish setting up offline play.')}
    return previous;
   }
   const name=cacheName(id,manifest.version);
   if(estimate){const result=await estimate().catch(()=>null);if(Number.isFinite(result?.quota)&&Number.isFinite(result?.usage)&&result.quota-result.usage<manifest.totalBytes)throw error('Not enough browser storage. Remove another download or free some space, then try again.')}
   // A failed update never touches the previous version. A same-version repair
   // may replace only an incomplete cache (or one lacking an active worker).
   await storage.delete(name);const cache=await storage.open(name);
   let loaded=0,completed=0,next=0,committed=false,failed=null,reserved=0;
   const stagingAbort=new AbortController();
   const stagingSignal=signal?AbortSignal.any([signal,stagingAbort.signal]):stagingAbort.signal;
   const receiving=new Map(),waiters=new Set();
   function wake(){for(const done of waiters)done();waiters.clear()}
   stagingSignal.addEventListener('abort',wake,{once:true});
   const report=stage=>progress({loaded,received:loaded+[...receiving.values()].reduce((n,bytes)=>n+bytes,0),total:manifest.totalBytes,completed,fileCount:manifest.files.length,stage});
   // Keep both request count and declared in-flight bytes bounded. The
   // single-file maximum equals the in-flight byte budget. Reserve each
   // file's size until its CacheStorage write settles.
   async function take(){
    while(next<manifest.files.length){
     abort(stagingSignal);
     const file=manifest.files[next];
     if(reserved+file.bytes<=OFFLINE_INFLIGHT_BYTES){next++;reserved+=file.bytes;receiving.set(file.path,0);return file}
     await new Promise(done=>waiters.add(done));
    }
    return null;
   }
   async function transfer(file){
    const idle=new AbortController(),transferSignal=AbortSignal.any([stagingSignal,idle.signal]);
    let timer;
    const touch=()=>{clearTimeout(timer);timer=setTimeout(()=>idle.abort(error('The download stopped receiving data. Check your connection and try again.')),30000)};
    try{
     touch();
     const url=offlineFileUrl(root(id),file.path),response=await fetchExact(url,transferSignal,offlineFileTimeout(file.bytes));
     const bytes=await bytesOf(response.clone(),file.bytes,transferSignal,length=>{
      touch();receiving.set(file.path,length);report('download');
     },true);
     clearTimeout(timer);
     if(bytes.length!==file.bytes||await sha(subtle,bytes)!==file.sha256)throw error('Download verification failed. The game may have been updated; check the download again.');
     abort(stagingSignal);await cache.put(url,response);abort(stagingSignal);
     // Move the bytes from receiving to verified in one synchronous step.
     receiving.delete(file.path);loaded+=file.bytes;completed++;report('download');
    }catch(e){
     if(idle.signal.aborted&&!stagingSignal.aborted)throw idle.signal.reason;
     if(e?.name==='TimeoutError'&&!stagingSignal.aborted)throw error('A download file took too long. Check your connection and try again.');
     throw e;
    }finally{clearTimeout(timer)}
   }
   // Abort the shared network signal on the first failure and join every
   // worker, including already-started CacheStorage.put operations, before
   // the incomplete release's staging cache can be deleted.
   async function work(){
    try{
     for(;;){
      const file=await take();if(!file)return;
      try{await transfer(file)}finally{reserved-=file.bytes;receiving.delete(file.path);wake()}
     }
    }catch(e){if(!failed)failed=e;stagingAbort.abort()}
   }
   try{
    await Promise.allSettled(Array.from({length:Math.min(workerCount,manifest.files.length)},()=>work()));
    abort(signal); // A user's cancellation has one consistent outcome.
    if(failed)throw failed;
    abort(stagingSignal);
    // Empty files add no bytes but must still have been verified.
    if(completed!==manifest.files.length||loaded!==manifest.totalBytes)throw error('The download could not be completed.');
    report('worker');
    await registerWorker(id,signal);abort(signal);
    const pointer={...manifest,cacheName:name,game};
    if(!await complete(pointer)||!await workerReady(id))throw error('The download could not be completed.');
    abort(signal);
    // Only this atomic pointer write makes the complete release playable.
    await (await storage.open(OFFLINE_META)).put(pointerUrl(id),new Response(JSON.stringify(pointer),{headers:{'Content-Type':'application/json'}}));
    committed=true;
    // Old releases are no longer reachable; shared play locks prevent an
    // active Hub game from using any of them during this exclusive update.
    try{for(const old of await storage.keys())if(old.startsWith(lockName(id)+':')&&old!==name)await storage.delete(old).catch(()=>{})}catch{}
    return pointer;
   }catch(e){if(!committed)await storage.delete(name).catch(()=>{});if(e?.name==='QuotaExceededError')throw error('Not enough browser storage. Remove another download or free some space, then try again.');throw e}
  });
 }
 async function remove(id){
  return exclusive(id,null,async()=>{
   // Delete only the game download pointer and versioned response caches.
   // Never clear localStorage, IndexedDB, player preferences or game saves.
   if(await storage.has(OFFLINE_META))await (await storage.open(OFFLINE_META)).delete(pointerUrl(id));
   for(const old of await storage.keys())if(old.startsWith(lockName(id)+':'))await storage.delete(old);
   // The Hub installed this worker solely for the downloaded snapshot.
   // Only unregister the exact owned scope/script; never an ancestor or a
   // different standalone worker. Existing online clients remain usable.
   try{
    const reg=await serviceWorker.getRegistration(root(id).href);
    const workers=[reg?.active,reg?.waiting,reg?.installing].filter(Boolean);
    if(reg?.scope===root(id).href&&workers.length&&workers.every(w=>w.scriptURL===workerUrl(id)))await reg.unregister();
   }catch{} // Verified content was removed; a residual pass-through worker is harmless.
  });
 }
 async function beginPlay(id,version){
  need(id);
  return new Promise((resolve,reject)=>{
   locks.request(lockName(id),{mode:'shared',ifAvailable:true},async lock=>{
    if(!lock)throw error('This download is being changed in another tab. Try again.');
    const record=await state(id);
    if(!record?.ready||record.version!==version)throw error('This download is unavailable or changed. Check offline options and download again if needed.');
    let release;const hold=new Promise(done=>{release=done});
    resolve({record,release});await hold;
   }).catch(reject);
  });
 }
 return {available,inspect,list,state,install,remove,beginPlay,workerUrl};
}
