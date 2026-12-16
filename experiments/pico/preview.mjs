import {createEngine,loadPico} from './engine.mjs';
const base=new URL('./',import.meta.url);
// Refresh only the small pronunciation tables for existing voice downloads.
// Model and voice packs are unchanged. Offline users keep their cached tables.
async function refreshPronunciation(cache){
 if(!navigator.onLine)return;
 try{
  const versionResponse=await fetch(new URL('pronunciation-version.txt',base),{cache:'no-store'});
  if(!versionResponse.ok)return;
  const version=(await versionResponse.text()).trim();
  if(!/^[a-f0-9]{64}$/.test(version))return;
  const marker=new URL('pronunciation-content-version',base);
  const previous=await cache.match(marker);
  if(previous&&await previous.text()===version)return;
  const names=['labels.json','lexicon.json'];
  const responses=await Promise.all(names.map(n=>fetch(new URL(n+'?pronunciation='+version,base),{cache:'reload'})));
  if(responses.some(r=>!r.ok))return;
  for(const r of responses){const data=await r.clone().json();if(!data||typeof data!=='object'||Array.isArray(data))return}
  for(let i=0;i<names.length;i++)await cache.put(new URL(names[i],base),responses[i]);
  await cache.put(marker,new Response(version));
 }catch{}
}

let context,source,finish,engine,gain,prepared=false,preparing,epoch=0;
function stopAudio(){
 const node=source;source=null;
 if(node){try{node.stop()}catch{}node.disconnect();gain?.disconnect();gain=null}
 const done=finish;finish=null;done?.();
}
function play(pcm,{volume=1}={}){
 return new Promise((resolve,reject)=>{
  try{
   if(!context||context.state!=='running')throw Error('Audio unavailable');
   const buffer=context.createBuffer(1,pcm.length,24000);buffer.copyToChannel(pcm,0);
   const node=context.createBufferSource();source=node;node.buffer=buffer;gain=context.createGain();gain.gain.value=Math.max(0,Math.min(1,volume));node.connect(gain);gain.connect(context.destination);
   finish=resolve;node.onended=()=>{if(source===node){source=null;finish=null;node.disconnect();gain?.disconnect();gain=null;resolve()}};
   node.start();
  }catch(e){reject(e)}
 });
}
export function cancelPreview(){epoch++;engine?.cancel();stopAudio()}
export async function preparePreview(){
 // Only called from an explicit user action.
 if(prepared)return;
 if(!preparing)preparing=(async()=>{
  if(!navigator.serviceWorker||!window.caches)throw Error('Offline cache unsupported');
  const reg=await navigator.serviceWorker.register(new URL('cache-worker.js',base),{scope:base.pathname});
  const worker=reg.installing||reg.waiting||reg.active;
  if(!worker)throw Error('No cache worker');
  if(worker.state!=='activated')await new Promise((resolve,reject)=>{
   const check=()=>{if(worker.state==='activated'){worker.removeEventListener('statechange',check);resolve()}else if(worker.state==='redundant'){worker.removeEventListener('statechange',check);reject(Error('Voice download failed'))}};
   worker.addEventListener('statechange',check);check();
  });
  const cache=await caches.open('pico-experiment-v1');
  await refreshPronunciation(cache);
  engine=createEngine({load:()=>loadPico(base,{cache}),play,stop:stopAudio,fallback:(_text,e)=>{throw e}});
  await engine.ready();prepared=true;
 })().catch(e=>{preparing=null;prepared=false;throw e});
 return preparing;
}
export function previewReady(){return prepared}
export async function unlockAudio(){
 context??=new AudioContext();
 await context.resume();
}
export function speechReady(){return prepared&&context?.state==='running'}
export async function speakEnhanced(text,prefs){
 if(!speechReady())throw Error('Enhanced audio unavailable');
 return engine.speak(text,prefs.enhancedVoice,{rate:prefs.rate,volume:prefs.volume});
}
export async function previewVoice(voice){
 if(!prepared)throw Error('Download voices first');
 const id=++epoch;
 await unlockAudio();
 if(id!==epoch)return 'cancelled';
 return speakEnhanced('Welcome to the game hub.',{enhancedVoice:voice,rate:1,volume:1});
}


let restoring;
export async function restorePreview(){
 if(speechReady())return;
 if(!restoring)restoring=(async()=>{
  if(!await caches.has('pico-experiment-v1'))return;
  const cache=await caches.open('pico-experiment-v1');
  await refreshPronunciation(cache);
  for(const name of ['model.onnx','lexicon.json','labels.json','vocab.json','eleanor.bin','edith.bin','otis.bin','frank.bin','ort.wasm.min.mjs','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm']){
   if(!await cache.match(new URL(name,base)))return;
  }
  // Do not reinstall or initiate a new model download from a saved preference.
  if(!prepared){
   engine=createEngine({load:()=>loadPico(base,{cache}),play,stop:stopAudio,fallback:(_text,e)=>{throw e}});
   await engine.ready();prepared=true;
  }
  await unlockAudio();
 })().finally(()=>{restoring=null});
 return restoring;
}
