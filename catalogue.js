import {games,validAchievementId} from './core.js';
export const registry=games.map(game=>({...game,manifest:game.path+'hub.config.json'}));
const clean=(value,max)=>typeof value==='string'&&value.trim().length>0&&value.length<=max;
export function validate(raw,entry,origin){
  if(!raw||raw.schemaVersion!==1||raw.id!==entry.id||typeof raw.hubs?.switch!=='boolean'||typeof raw.hubs?.benny!=='boolean'||typeof raw.standalone!=='boolean'||!clean(raw.title,80)||!clean(raw.description,200)||!clean(raw.version,40))throw Error('Invalid manifest');
  if(!raw.hubs.switch)return null;
  const root=new URL(entry.path,origin),launch=new URL(raw.launchPath,root);
  if(typeof raw.launchPath!=='string'||launch.origin!==root.origin||!launch.pathname.startsWith(root.pathname)||launch.search||launch.hash)throw Error('Invalid launch path');
  let image=null;
  if(raw.image){const url=new URL(raw.image,root);if(typeof raw.image!=='string'||url.origin!==root.origin||!url.pathname.startsWith(root.pathname)||url.search||url.hash)throw Error('Invalid artwork');image=url.href}
  const achievements=[];
  if(raw.achievements!==undefined){
   if(!Array.isArray(raw.achievements)||raw.achievements.length>100)throw Error('Invalid achievements');
   for(const a of raw.achievements){
    if(!validAchievementId(a?.id)||!clean(a.title,80)||!clean(a.description,200)||achievements.some(x=>x.id===a.id))throw Error('Invalid achievement definition');
    const definition={id:a.id,title:a.title,description:a.description};
    if(a.progress!==undefined){if(!validAchievementId(a.progress?.event)||!Number.isInteger(a.progress?.target)||a.progress.target<1||a.progress.target>1000)throw Error('Invalid achievement progress');definition.progress={event:a.progress.event,target:a.progress.target}}
    achievements.push(definition);
   }
  }
  return {...entry,achievements,title:raw.title,description:raw.description,version:raw.version,path:launch.pathname,image,hubs:raw.hubs};
}
export async function loadCatalogue(origin,fetcher=fetch){
 return (await Promise.all(registry.map(async entry=>{
  try{
   const response=await fetcher(new URL(entry.manifest,origin),{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});
   if(response.status===404)return {...entry,legacy:true};
   if(!response.ok)throw Error('Manifest unavailable');
   return validate(await response.json(),entry,origin);
  }catch{return {...entry,unavailable:true};}
 }))).filter(Boolean);
}
