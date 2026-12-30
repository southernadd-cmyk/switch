// Generate small, same-origin copies of the actual game covers. Only published
// owner-controlled raster assets are downloaded; game files are never changed.
import {execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdir,readdir,rename,unlink} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {registry,publishedGames,extendRegistry,validate,hubCoverIds} from '../catalogue.js';
import {validAchievementId} from '../core.js';

export const previewLimits={width:960,height:720,bytes:96*1024};
const maxSource=8*1024*1024;
const ownerOrigin='https://southernadd-cmyk.github.io';
const coverFile='cover-index.json';
const limits=['-limit','memory','128MiB','-limit','map','256MiB','-limit','disk','256MiB','-limit','time','20','-limit','width','8192','-limit','height','8192'];
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const png=b=>b.length>8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
const webp=b=>b.length>12&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP';
const jpeg=b=>b.length>3&&b[0]===255&&b[1]===216&&b[2]===255;
const raster=b=>png(b)||webp(b)||jpeg(b);
const exists=async p=>{try{return await readFile(p)}catch(e){if(e.code==='ENOENT')return null;throw e}};
function dimensions(file){
 const result=execFileSync('identify',[...limits,'-ping','-format','%w %h',file+'[0]'],{encoding:'utf8',timeout:22000}).trim().split(/\s+/).map(Number);
 if(result.length!==2||!result.every(n=>Number.isInteger(n)&&n>0&&n<=8192))throw Error('Invalid raster dimensions');
 return {width:result[0],height:result[1]};
}
const fits=({width,height},bytes)=>width<=previewLimits.width&&height<=previewLimits.height&&bytes<=previewLimits.bytes;
async function record(file,id,source=null,version=null){
 const data=await readFile(file);if(!webp(data))throw Error('Not WebP: '+id);
 const size=dimensions(file);if(!fits(size,data.length))throw Error('Preview exceeds size budget: '+id);
 return {id,source,version,sha256:hash(data),bytes:data.length,...size};
}
export async function optimizeImage(input,output){
 const original=await readFile(input);
 if(!raster(original)||original.length>maxSource)throw Error('Unsupported or oversized raster');
 const oldSize=dimensions(input);
 // Reuse an already small WebP instead of accumulating lossy copies.
 if(webp(original)&&fits(oldSize,original.length)&&original.length<=32*1024){
  if(resolve(input)!==resolve(output))await writeFile(output,original);
  return;
 }
 const tmp=output+'.tmp.webp';
 try{
  for(const [size,q] of [['960x720>',78],['960x720>',70],['960x720>',62],['800x600>',70],['640x480>',62],['480x360>',55]]){
   execFileSync('convert',[...limits,input+'[0]','-auto-orient','-strip','-resize',size,'-define','webp:method=6','-quality',String(q),tmp],{timeout:22000,stdio:['ignore','ignore','pipe']});
   const candidate=await readFile(tmp);const d=dimensions(tmp);
   if(!webp(candidate)||!fits(d,candidate.length))continue;
   // Do not enlarge or replace a compliant original with a larger lossy file.
   if(webp(original)&&fits(oldSize,original.length)&&candidate.length>=original.length){
    if(resolve(input)!==resolve(output))await writeFile(output,original);
    await unlink(tmp);return;
   }
   await rename(tmp,output);return;
  }
  if(webp(original)&&fits(oldSize,original.length)){
   if(resolve(input)!==resolve(output))await writeFile(output,original);
   return;
  }
  throw Error('Cannot meet preview size budget');
 }finally{await unlink(tmp).catch(()=>{})}
}
function candidateEntries(raw){
 const entries=[...registry,...publishedGames,{id:'unremembered',path:'/scp/',manifest:'/scp/hub.config.json',discovered:true}];
 // Keep the explicit launcher metadata for manually registered games.
 const ids=new Set(entries.map(g=>g.id)),paths=new Set(entries.map(g=>g.path));
 for(const g of extendRegistry(raw)){if(!ids.has(g.id)&&!paths.has(g.path)){entries.push(g);ids.add(g.id);paths.add(g.path)}}
 return entries;
}
async function downloadRaster(url,fetcher){
 const response=await fetcher(url,{redirect:'error',signal:AbortSignal.timeout(18000)});
 if(!response.ok)throw Error('Image HTTP '+response.status);
 const n=Number(response.headers.get('content-length')||0);if(n>maxSource)throw Error('Image exceeds source budget');
 const chunks=[];let length=0;
 for await(const chunk of response.body){length+=chunk.length;if(length>maxSource)throw Error('Image exceeds source budget');chunks.push(chunk)}
 const bytes=Buffer.concat(chunks);if(!raster(bytes))throw Error('Not a supported raster');
 return bytes;
}
async function previousIndex(root){
 const b=await exists(join(root,coverFile));
 try{const p=JSON.parse(b);return p.schemaVersion===1&&Array.isArray(p.covers)?p.covers.filter(x=>validAchievementId(x?.id)):[]}catch{return []}
}
export async function buildHubPreviews(root,{refresh=false,builtinsOnly=false,origin=ownerOrigin,fetcher=fetch}={}){
 const dir=join(root,'previews');await mkdir(dir,{recursive:true});
 const old=await previousIndex(root),cache=new Map(old.map(e=>[e.id,e])),result=[];
 const scanned=await readdir(dir);
 const required=[...hubCoverIds];
 // Original captured screens and curated Dawn Chorus art take precedence
 // over manifests. Fresh PNG captures become WebP directly on full refresh.
 for(const id of required){
  const dest=join(dir,id+'.webp'),raw=join(dir,id+'.png');
  const input=scanned.includes(id+'.png')?raw:dest;
  const data=await readFile(input),prev=cache.get(id);
  if(!(input===dest&&prev?.sha256===hash(data)&&fits(prev,data.length)))await optimizeImage(input,dest);
  if(input===raw)await unlink(raw);
  result.push(await record(dest,id));
 }
 if(!builtinsOnly){
  const raw=JSON.parse(await readFile(join(root,'catalogue-index.json'),'utf8'));
  const queue=candidateEntries(raw).filter(g=>!hubCoverIds.has(g.id));
  const worker=async()=>{for(let g;g=queue.shift();){
   const dest=join(dir,g.id+'.webp'),prev=cache.get(g.id);
   const retained=async()=>{
    if(!prev)return null;
    try{const actual=await record(dest,g.id,prev.source,prev.version);return actual.sha256===prev.sha256?actual:null}catch{return null}
   };
   let game;
   try{
    const r=await fetcher(new URL(g.manifest,origin).href,{redirect:'error',signal:AbortSignal.timeout(10000)});
    if(!r.ok)throw Error('Manifest HTTP '+r.status);
    const m=await r.json();game=validate(m,g,origin);
    if(!game?.image)continue; // an explicit opt-out or removed artwork is not cached
    if(!refresh&&prev?.source===game.image&&prev?.version===game.version){
     const hit=await retained();if(hit){result.push(hit);continue}
    }
    const bytes=await downloadRaster(game.image,fetcher);
    const tmp=join(dir,g.id+'.source-raster');await writeFile(tmp,bytes);
    try{await optimizeImage(tmp,dest);result.push(await record(dest,g.id,game.image,game.version))}finally{await unlink(tmp).catch(()=>{})}
    console.log(g.id+': '+bytes.length+' → '+result.find(e=>e.id===g.id).bytes+' bytes');
   }catch(e){
    // A temporary outage must not prevent publishing the launcher. Only
    // preserve a verified cached copy of the same image; otherwise the
    // browser uses the manifest's original art.
    const hit=game?.image&&prev?.source!==game.image?null:await retained();
    if(hit)result.push(hit);
    console.warn('Preview '+g.id+' '+(hit?'retained':'uses original fallback')+': '+e.message);
   }
  }};
  await Promise.all(Array.from({length:4},worker));
 }
 result.sort((a,b)=>a.id.localeCompare(b.id));
 const included=new Set(result.map(r=>r.id+'.webp'));
 // This directory is generated build output, not repository source art.
 for(const file of await readdir(dir))if(file.endsWith('.webp')&&!included.has(file))await unlink(join(dir,file));
 const content=JSON.stringify({schemaVersion:1,covers:result},null,2)+'\n';
 const prior=await exists(join(root,coverFile)),changed=!prior||prior.toString()!==content;
 await writeFile(join(root,coverFile),content);
 console.log('Optimized '+result.length+' game covers: '+result.reduce((n,r)=>n+r.bytes,0)+' bytes total; '+Math.max(...result.map(r=>r.bytes))+' largest');
 return {covers:result,changed};
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
 const result=await buildHubPreviews(process.argv[2]||'site',{refresh:process.argv.includes('--refresh'),builtinsOnly:process.argv.includes('--builtins-only')});
 if(process.env.GITHUB_OUTPUT){const {appendFile}=await import('node:fs/promises');await appendFile(process.env.GITHUB_OUTPUT,'changed='+result.changed+'\n')}
}
