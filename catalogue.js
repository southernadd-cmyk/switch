import {games,validAchievementId,gameGenres,genreNames} from './core.js';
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
  if(raw.profileSaves!==undefined&&raw.profileSaves!==1)throw Error('Invalid profile save version');
  if(raw.keyboardNavigation!==undefined&&raw.keyboardNavigation!==1)throw Error('Invalid keyboard navigation version');
  return {...entry,profileSaves:raw.profileSaves,keyboardNavigation:raw.keyboardNavigation,achievements,title:entry.displayTitle??raw.title,description:raw.description,version:raw.version,path:launch.pathname,image,hubs:raw.hubs};
}
/** Games whose cover the hub publishes itself: a captured screen, or a file in previews/. */
export const hubCoverIds=new Set([...games.map(g=>g.id),'clockwork-nightingale']);
/** The build indexes only existing optimized copies of the exact manifest image.
 * Keep discovery/launch data independent, and ignore invalid or stale cover hints. */
export function withHubPreviews(entries,index,origin){
 const hints=new Map(index?.schemaVersion===1&&Array.isArray(index.covers)?index.covers.filter(x=>validAchievementId(x?.id)).map(x=>[x.id,x]):[]);
 return entries.map(entry=>{
  const hint=hints.get(entry.id);if(!hint)return entry;
  const sha=typeof hint.sha256==='string'&&/^[a-f0-9]{64}$/.test(hint.sha256)?hint.sha256:null;
  if(hubCoverIds.has(entry.id)&&sha)return {...entry,hubPreviewHash:sha};
  if(typeof hint.source!=='string')return entry;
  try{
   const source=new URL(hint.source,origin),root=new URL(entry.path,origin);
   if(source.origin===root.origin&&source.pathname.startsWith(root.pathname)&&!source.search&&!source.hash)return {...entry,hubPreviewImage:source.href,...(sha?{hubPreviewHash:sha}:{})};
  }catch{}
  return entry;
 });
}
export const coverSources=game=>[(game.offlineInstalled||hubCoverIds.has(game.id)||game.image&&game.hubPreviewImage===game.image)&&'previews/'+game.id+'.webp'+(game.hubPreviewHash?'?asset='+game.hubPreviewHash:''),game.image].filter(Boolean);
// Alphabetical, so a game keeps its place however it joined. A leading article is ignored: The Office is under O.
const sortTitle=game=>game.title.replace(/^(?:the|an?)\s+/i,'');
export const byTitle=(a,b)=>sortTitle(a).localeCompare(sortTitle(b),'en',{sensitivity:'base',numeric:true});
/** Discovered games that did not answer are left out, and added to failed so that they can be asked again. */
export async function loadCatalogue(origin,fetcher=fetch,entries=registry,{failed=[],timeout=5000}={}){
 return (await Promise.all(entries.map(async entry=>{
  let answered=false;
  try{
   const response=await fetcher(new URL(entry.manifest,origin),{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(timeout)});
   if(response.status===404)return entry.discovered?null:{...entry,legacy:true};
   if(!response.ok)throw Error('Manifest unavailable');
   const raw=await response.json();answered=true;
   return validate(entry.hidden?{...raw,hubs:{...raw?.hubs,switch:true}}:raw,entry,origin);
  }catch{if(!entry.discovered)return {...entry,unavailable:true};if(!answered)failed.push(entry);return null}
 }))).filter(Boolean).sort(byTitle);
}

/** Build-generated catalogue index; only relative, owner-controlled Pages roots are accepted. */
export function extendRegistry(raw){
 const list=[...registry],ids=new Set(list.map(g=>g.id)),paths=new Set(list.map(g=>g.path));
 if(!Array.isArray(raw))return list;
 for(const e of raw.slice(0,500)){
  if(!validAchievementId(e?.id)||typeof e.path!=='string'||!/^\/[a-zA-Z0-9_-]+\/$/.test(e.path)||e.path==='/switch/'||ids.has(e.id)||paths.has(e.path))continue;
  list.push({id:e.id,path:e.path,manifest:e.path+'hub.config.json',title:e.id,description:'Switch-accessible game',symbol:'🎮',discovered:true});
  ids.add(e.id);paths.add(e.path);
 }
 return list;
}
/**
 * Public games that discovery cannot find or that need launch parameters. Each is listed
 * only while its own deployed manifest opts in (hubs.switch), like a discovered game.
 */
export const publishedGames=[{id:'civ2',title:'Civilization II',description:'Build an empire across history',symbol:'🏛️',path:'/civ2/',manifest:'/civ2/hub.config.json',launchQuery:{switch:'1'},discovered:true},
 {id:'the-goblins-rest',title:"The Goblin's Rest",description:'Fantasy tavern management',symbol:'🍺',path:'/goblins-rest/',manifest:'/goblins-rest/hub.config.json',discovered:true},
 {id:'clockwork-nightingale',title:'Dawn Chorus',description:'Birdsong puzzles',symbol:'🐦',path:'/clockwork-nightingale-playtest/',manifest:'/clockwork-nightingale-playtest/hub.config.json',discovered:true},
 {id:'scrapzilla',title:'Scrapzilla',description:'Build a robot from scrap and fight five yards',symbol:'🤖',path:'/scrapzilla/',manifest:'/scrapzilla/hub.config.json',discovered:true},
 {id:'far-lantern',title:'Far Lantern',description:'Untimed space trading',symbol:'🏮',path:'/far-lantern/',manifest:'/far-lantern/hub.config.json',discovered:true},
 {id:'thornmoot',title:'Thornmoot',description:'Find the tyrant among six goblins',symbol:'👑',path:'/thornmoot/',manifest:'/thornmoot/hub.config.json',discovered:true},
 {id:'dr-gary-pringle',title:'Dr Gary Pringle',description:'First-person gateway puzzles',symbol:'🥼',path:'/afterstep-play/',manifest:'/afterstep-play/hub.config.json',discovered:true}
];
/**
 * Games being tested in the hub before players see them. Listed only when the hub is
 * opened with ?preview=<id>, for that visit; never in the normal catalogue. A game's own
 * manifest is used once it has one, whatever its hubs.switch flag says. To publish a game,
 * set that flag in its manifest and move its entry to publishedGames.
 */
export const hiddenGames=[{id:'browsercol',title:'BrowserCol',description:'Settle the New World',symbol:'⛵',path:'/browsercol/'}];
export function previewGames(search,hidden=hiddenGames){
 const ids=new URLSearchParams(search).getAll('preview');
 return hidden.filter(g=>ids.includes(g.id)).map(g=>({...g,manifest:g.path+'hub.config.json',hidden:true}));
}
export function catalogueGenres(list){return genreNames.filter(name=>list.some(game=>gameGenres(game).includes(name)))}
export function filterCatalogue(list,genre){return genre?list.filter(game=>gameGenres(game).includes(genre)):list}
// Portrait pages reserve separate space for navigation and player tools. Prefer
// several readable cards to one long description on a phone. At very short
// heights or enlarged text, the full description remains on the info page.
export function portraitCatalogueLayout(width,height,largeText=false){
 const narrow=width<=350, compact=width<=360;
 const two=largeText?(narrow?720:620):(narrow?585:compact?550:width<390?575:560);
 const three=largeText?(narrow?945:840):(compact&&!narrow?670:710);
 const capacity=height>=three?3:height>=two?2:1;
 const density=largeText?(height<=720?'title':height<940?'short':'full'):
  height<590?(width>=360&&compact&&height>=550?'short':'title'):
  height<(narrow?900:850)?'short':'full';
 return {capacity,density,hideGenres:density==='title'||(density==='short'&&(height<=650||largeText&&height<940))};
}
// Desktop reserves one slot for paging only when needed.
// Portrait has a separate paging row, so every slot can hold a game.
export function catalogueSize(count,capacity=6){
 return [4,6,9].includes(capacity)&&count>capacity?capacity-1:Math.max(1,capacity);
}
export function cataloguePage(list,page,capacity=6){
 const size=catalogueSize(list.length,capacity);
 const pages=Math.max(1,Math.ceil(list.length/size)),index=Math.min(Math.max(0,page),pages-1);
 return {entries:list.slice(index*size,(index+1)*size),index,pages};
}

// The same owner-controlled registry is used by the build and the live fallback.
export function publicEntries(extra,coverIndex,origin){
 const entries=extendRegistry([{id:'unremembered',path:'/scp/'},...(Array.isArray(extra)?extra:[])]);
 for(const game of publishedGames){
  const match=entries.findIndex(e=>e.id===game.id&&e.path===game.path);
  if(match>=0)entries[match]={...entries[match],...game};
  else if(!entries.some(e=>e.id===game.id||e.path===game.path))entries.push(game);
 }
 return withHubPreviews(entries,coverIndex,origin);
}
// A snapshot is only an initial browsing view; game launches from it must
// revalidate the current manifest. Never use it for hidden preview sessions.
export function snapshotCatalogue(raw,origin,now=Date.now()){
 if(raw?.schemaVersion!==1||!Number.isFinite(raw.generatedAt)||raw.generatedAt>now+60000||now-raw.generatedAt>36*60*60*1000||!Array.isArray(raw.discovery)||!Array.isArray(raw.manifests)||raw.manifests.length>500)return null;
 const entries=publicEntries(raw.discovery,raw.coverIndex,origin);
 const records=new Map();
 for(const m of raw.manifests){
  if(typeof m?.manifest!=='string'||records.has(m.manifest))return null;
  records.set(m.manifest,m);
 }
 const games=[];
 for(const entry of entries){
  const record=records.get(entry.manifest);
  if(!record||record.id!==entry.id)return null; // partial snapshot: use live discovery
  try{
   const game=record.status===404?(entry.discovered?null:{...entry,legacy:true}):record.status===200?validate(record.raw,entry,origin):undefined;
   if(game===undefined)return null;
   if(game)games.push({...game,snapshotEntry:entry});
  }catch{return null}
 }
 return games.sort(byTitle);
}
