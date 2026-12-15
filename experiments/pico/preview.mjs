import {createEngine,loadPico} from './engine.mjs';
const base=new URL('./',import.meta.url);
let context,source,finish,engine,prepared=false,preparing;
function stopAudio(){
 const node=source;source=null;
 if(node){try{node.stop()}catch{}node.disconnect()}
 const done=finish;finish=null;done?.();
}
function play(pcm){
 return new Promise((resolve,reject)=>{
  try{
   if(!context||context.state!=='running')throw Error('Audio unavailable');
   const buffer=context.createBuffer(1,pcm.length,24000);buffer.copyToChannel(pcm,0);
   const node=context.createBufferSource();source=node;node.buffer=buffer;node.connect(context.destination);
   finish=resolve;node.onended=()=>{if(source===node){source=null;finish=null;node.disconnect();resolve()}};
   node.start();
  }catch(e){reject(e)}
 });
}
export function cancelPreview(){engine?.cancel();stopAudio()}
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
  engine=createEngine({load:()=>loadPico(base,{cache}),play,stop:stopAudio,fallback:(_text,e)=>{throw e}});
  await engine.ready();prepared=true;
 })().catch(e=>{preparing=null;prepared=false;throw e});
 return preparing;
}
export function previewReady(){return prepared}
export async function previewVoice(voice){
 if(!prepared)throw Error('Download voices first');
 context??=new AudioContext();
 await context.resume();
 return engine.speak('Welcome to the game hub.',voice);
}
