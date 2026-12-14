import {writeFile} from 'node:fs/promises';
import {registry,validate} from '../catalogue.js';
const owner='southernadd-cmyk',origin='https://'+owner+'.github.io';
const headers={Accept:'application/vnd.github+json','User-Agent':'Switch-Game-Hub'};
if(process.env.GH_TOKEN)headers.Authorization='Bearer '+process.env.GH_TOKEN;
const knownPaths=new Set(registry.map(g=>g.path.split('/')[1]));
const knownIds=new Set(registry.map(g=>g.id));
const output=[];
for(let page=1;page<=50;page++){
 const response=await fetch('https://api.github.com/users/'+owner+'/repos?type=owner&per_page=100&page='+page,{headers,signal:AbortSignal.timeout(20000)});
 if(!response.ok)throw Error('Repository discovery HTTP '+response.status);
 const repos=await response.json();
 const found=await Promise.all(repos.filter(r=>r.owner?.login===owner&&!r.private&&!r.archived&&!r.fork&&r.name!=='switch'&&!knownPaths.has(r.name)&&/^[a-zA-Z0-9_-]+$/.test(r.name)).map(async r=>{
  try{
   const path='/'+r.name+'/',url=origin+path+'hub.config.json';
   const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(8000)});
   if(!res.ok)return null;
   const raw=await res.json();
   if(typeof raw.id!=='string'||!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(raw.id))return null;
   return validate(raw,{id:raw.id,path},origin)?{id:raw.id,path}:null;
  }catch{return null}
 }));
 for(const entry of found.filter(Boolean))if(!knownIds.has(entry.id)){knownIds.add(entry.id);output.push(entry)}
 if(repos.length<100)break;
}
output.sort((a,b)=>a.id.localeCompare(b.id));
await writeFile(process.argv[2]||'site/catalogue-index.json',JSON.stringify(output,null,2)+'\n');
console.log('Discovered '+output.length+' additional opted-in games');
