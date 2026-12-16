import {narrationTokens,styleFor} from './frontend.mjs';
// One engine per document. Cross-document reuse is via cached assets, not a shared WASM session.
export function createEngine({load,play,stop,fallback}){
 let loading,epoch=0,tail=Promise.resolve();
 function ready(){
  if(!loading)loading=Promise.resolve().then(load).catch(e=>{loading=undefined;throw e});
  return loading;
 }
 function cancel(){epoch++;stop();}
 function speak(text,voice,options={}){
  cancel();
  const id=epoch;
  const task=async()=>{
   if(id!==epoch)return 'cancelled';
   try{
    const engine=await ready();
    if(id!==epoch)return 'cancelled';
    const pcm=await engine.synthesize(text,voice,{...options,isCancelled:()=>id!==epoch});
    if(id!==epoch)return 'cancelled';
    await play(pcm,options);
    return id===epoch?'played':'cancelled';
   }catch(e){
    if(id!==epoch)return 'cancelled';
    await fallback(text,e);
    return id===epoch?'fallback':'cancelled';
   }
  };
  const result=tail.then(task);
  tail=result.catch(()=>{});
  return result;
 }
 return {ready,speak,cancel};
}
export async function loadPico(base=new URL('./',import.meta.url),{cache}={}){
 const url=n=>new URL(n,base).href;
 const fetchAsset=async n=>{const r=await cache?.match(url(n))||await fetch(url(n));if(!r.ok)throw Error('Asset unavailable: '+n);return r};
 const ort=await import(url('ort.wasm.min.mjs'));
 ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=base.href;
 const [model,lex,vocab,labels]=await Promise.all([fetchAsset('model.onnx').then(r=>r.arrayBuffer()),...['lexicon.json','vocab.json','labels.json'].map(n=>fetchAsset(n).then(r=>r.json()))]);
 const session=await ort.InferenceSession.create(model,{executionProviders:['wasm']});
 const voices=new Map();
 async function synthesize(text,voice,{rate=1,isCancelled=()=>false}={}){
  if(!['eleanor','edith','otis','frank'].includes(voice))throw Error('Unknown voice');
  const chunks=narrationTokens(text,lex,vocab,labels);
  if(!voices.has(voice))voices.set(voice,fetchAsset(voice+'.bin').then(r=>r.arrayBuffer()).then(b=>new Float32Array(b)).catch(e=>{voices.delete(voice);throw e}));
  const pack=await voices.get(voice);
  const parts=[];
  for(const ids of chunks){
   if(isCancelled())throw Error('Cancelled');
   parts.push(await synthesizeChunk(ids,pack,rate));
  }
  if(isCancelled())throw Error('Cancelled');
  if(parts.length===1)return parts[0];
  const gap=2400, joined=new Float32Array(parts.reduce((n,p)=>n+p.length,0)+gap*(parts.length-1));
  let offset=0;
  for(const part of parts){joined.set(part,offset);offset+=part.length+gap;}
  return joined;
 }
 async function synthesizeChunk(ids,pack,rate){
  const style=styleFor(pack,ids);
  const inputs={input_ids:new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[1,ids.length]),style:new ort.Tensor('float32',style,[1,256]),speed:new ort.Tensor('float32',Float32Array.of(Math.min(2,Math.max(.5,rate))),[1])};
  let result;
  try{
   result=await session.run(inputs);
   const pcm=Float32Array.from(result.waveform.data);
   if(!pcm.length||!pcm.every(Number.isFinite)||!pcm.some(x=>Math.abs(x)>1e-5))throw Error('Invalid audio');
   return pcm;
  }finally{for(const v of [...Object.values(inputs),...Object.values(result||{})])v.dispose?.()}
 }
 return {synthesize};
}
