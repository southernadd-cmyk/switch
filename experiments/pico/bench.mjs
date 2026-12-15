const $=id=>document.getElementById(id);
const base='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
let audioUrl;
$('run').onclick=async()=>{
 const model=$('model').files[0],fixture=$('fixture').files[0];
 if(!model||!fixture){$('status').textContent='Choose both files.';return}
 $('run').disabled=true;
 $('status').textContent='Loading CPU runtime and model...';
 let session;
 try{
  const f=JSON.parse(await fixture.text());
  if(!Array.isArray(f.ids)||!f.ids.length||f.ids.length>352||!f.ids.every(Number.isSafeInteger)||!Array.isArray(f.style)||f.style.length!==256||!f.style.every(Number.isFinite))throw Error('Invalid reference fixture');
  const start=performance.now();
  const ort=await import(base+'ort.wasm.min.mjs');
  ort.env.wasm.numThreads=1;
  ort.env.wasm.wasmPaths=base;
  session=await ort.InferenceSession.create(await model.arrayBuffer(),{executionProviders:['wasm']});
  const initMs=performance.now()-start;
  const feeds={input_ids:new ort.Tensor('int64',BigInt64Array.from(f.ids,x=>BigInt(x)),[1,f.ids.length]),style:new ort.Tensor('float32',Float32Array.from(f.style),[1,256]),speed:new ort.Tensor('float32',Float32Array.of(1),[1])};
  const timings=[];let pcm;
  for(let i=0;i<4;i++){
   const t=performance.now(),result=await session.run(feeds);
   timings.push(performance.now()-t);
   pcm=Float32Array.from(result.waveform.data);
   if(!pcm.length||!pcm.every(Number.isFinite)||!pcm.some(x=>Math.abs(x)>0.00001))throw Error('Invalid or silent model output');
   for(const tensor of Object.values(result))tensor.dispose?.();
  }
  const buffer=new ArrayBuffer(44+pcm.length*2),v=new DataView(buffer);
  const str=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));
  str(0,'RIFF');v.setUint32(4,buffer.byteLength-8,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,24000,true);v.setUint32(28,48000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,pcm.length*2,true);
  pcm.forEach((x,i)=>v.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,x))*32767),true));
  if(audioUrl)URL.revokeObjectURL(audioUrl);
  audioUrl=URL.createObjectURL(new Blob([buffer],{type:'audio/wav'}));$('audio').src=audioUrl;
  const entries=performance.getEntriesByType('resource').filter(e=>e.name.startsWith(base));
  $('report').textContent=JSON.stringify({modelBytes:model.size,fixtureBytes:fixture.size,initializationMs:initMs,coldInferenceMs:timings[0],warmInferenceMs:timings.slice(1),audioSeconds:pcm.length/24000,runtimeResources:entries.map(e=>({url:e.name,transferBytes:e.transferSize,decodedBytes:e.decodedBodySize})),note:'Zero transfer sizes may mean cached or unavailable timing. Model and fixture are local files; full text frontend and network download are not measured.'},null,2);
  $('status').textContent='Inference completed. Play the audio to assess intelligibility.';
 }catch(e){$('status').textContent='Benchmark failed: '+e.message;$('report').textContent=String(e.stack||e)}
 finally{await session?.release();$('run').disabled=false}
};
