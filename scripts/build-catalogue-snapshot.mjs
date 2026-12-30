import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {publicEntries,validate} from '../catalogue.js';
export async function buildSnapshot(root,{origin='https://southernadd-cmyk.github.io',fetcher=fetch,fixture=false,now=Date.now()}={}){
 const discovery=JSON.parse(await readFile(join(root,'catalogue-index.json'),'utf8'));
 const coverIndex=JSON.parse(await readFile(join(root,'cover-index.json'),'utf8'));
 const snapshot={schemaVersion:1,generatedAt:fixture?0:now,discovery,coverIndex,manifests:[]};
 if(!fixture){
  const queue=publicEntries(discovery,coverIndex,origin);
  await Promise.all(Array.from({length:6},async()=>{for(let entry;entry=queue.shift();){
   try{
    const r=await fetcher(new URL(entry.manifest,origin),{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(r.status===404){snapshot.manifests.push({id:entry.id,manifest:entry.manifest,status:404});continue}
    if(!r.ok)throw Error('HTTP '+r.status);
    const body=await r.text();if(Buffer.byteLength(body)>64*1024)throw Error('Manifest too large');
    const raw=JSON.parse(body);validate(raw,entry,origin);
    snapshot.manifests.push({id:entry.id,manifest:entry.manifest,status:200,raw});
   }catch(e){console.warn('Catalogue snapshot omitted '+entry.id+': '+e.message)}
  }}));
 }
 snapshot.manifests.sort((a,b)=>a.id.localeCompare(b.id));
 const json=JSON.stringify(snapshot);
 if(Buffer.byteLength(json)>512*1024)throw Error('Catalogue snapshot exceeds 512 KiB');
 await writeFile(join(root,'catalogue-snapshot.json'),json+'\n');
 console.log('Catalogue snapshot: '+snapshot.manifests.length+' manifest responses; '+Buffer.byteLength(json)+' bytes');
 return snapshot;
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href)await buildSnapshot(process.argv[2]||'site',{fixture:process.argv.includes('--fixture')});
