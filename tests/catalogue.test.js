import test from 'node:test';import assert from 'node:assert/strict';import {registry,validate,loadCatalogue,coverSources,withHubPreviews} from '../catalogue.js';import {readdirSync} from 'node:fs';
const origin='https://southernadd-cmyk.github.io',entry=registry[0],raw={schemaVersion:1,id:entry.id,title:'Office',description:'Wrestling',version:'1.0',launchPath:'./',image:'cover.png',standalone:true,hubs:{switch:true,benny:true}};
test('valid manifest updates metadata and confines paths',()=>{const g=validate(raw,entry,origin);assert.equal(g.title,'THE OFFICE - Wrestling Management');assert.equal(g.path,entry.path);assert.equal(g.image,origin+entry.path+'cover.png')});
test('opt out is respected',()=>assert.equal(validate({...raw,hubs:{switch:false,benny:true}},entry,origin),null));
test('reject invalid identity and external or sibling launch',()=>{for(const patch of [{id:'other'},{launchPath:'https://other.com/'},{launchPath:'/taxi/'},{image:'../cover.png'},{hubs:{switch:'yes',benny:true}}])assert.throws(()=>validate({...raw,...patch},entry,origin))});
test('missing manifests retain legacy entries',async()=>assert.equal((await loadCatalogue(origin,async()=>({status:404}))).filter(g=>g.legacy).length,5));
test('errors fail closed rather than launching stale entries',async()=>assert.ok((await loadCatalogue(origin,async()=>{throw Error('offline')})).every(g=>g.unavailable)));
test('published opt-out hides game',async()=>{const list=await loadCatalogue(origin,async url=>url.pathname===entry.manifest?{ok:true,json:async()=>({...raw,hubs:{switch:false,benny:true}})}:{status:404});assert.equal(list.length,4)});

test('optional achievement declarations are validated',()=>{
 const a={id:'first-fare',title:'First fare',description:'Deliver a passenger.'};
 assert.deepEqual(validate({...raw,achievements:[a]},entry,origin).achievements,[a]);
 assert.deepEqual(validate(raw,entry,origin).achievements,[]);
 for(const achievements of [[a,a],[{...a,id:'bad id'}],[{...a,title:''}],{}])assert.throws(()=>validate({...raw,achievements},entry,origin));
});

import {extendRegistry,cataloguePage,catalogueGenres,filterCatalogue} from '../catalogue.js';
test('discovery accepts only new owner-root paths and stable IDs',()=>{const entries=extendRegistry([{id:'new-game',path:'/new-game/'},{id:'office',path:'/fake/'},{id:'x',path:'/switch/'},{id:'y',path:'//evil.example/'},{id:'z',path:'/other/child/'}]);assert.equal(entries.length,6);assert.equal(entries[5].manifest,'/new-game/hub.config.json');assert.equal(entries[5].discovered,true)});
test('new missing or opted-out games are omitted',async()=>{const entries=extendRegistry([{id:'new-game',path:'/new-game/'}]);assert.equal((await loadCatalogue(origin,async()=>({status:404}),entries)).length,5)});
test('a slow new game is reported so it can be asked for again; a missing or invalid one is not',async()=>{
 const entries=extendRegistry(['slow','busy','gone','bad','out'].map(id=>({id,path:'/'+id+'/'}))),failed=[];
 const reply=body=>({ok:true,status:200,json:async()=>body});
 const list=await loadCatalogue(origin,async url=>{
  switch(url.pathname.split('/')[1]){
   case 'slow':throw new DOMException('Timed out','TimeoutError');
   case 'busy':return {ok:false,status:503};
   case 'bad':return reply({});
   case 'out':return reply({...raw,id:'out',hubs:{switch:false,benny:false}});
   default:return {status:404};
  }
 },entries,{failed});
 assert.equal(list.length,5);assert.deepEqual(failed.map(e=>e.id),['slow','busy']);
});
test('growing catalogues preserve five game tiles and one paging tile',()=>{const list=Array.from({length:20},(_,i)=>({id:String(i)}));assert.equal(cataloguePage(list,0).entries.length,5);assert.equal(cataloguePage(list,0).pages,4);assert.equal(cataloguePage(list,3).entries.length,5);assert.equal(cataloguePage(list,99).index,3);assert.equal(cataloguePage(list.slice(0,7),1).entries.length,2);assert.equal(cataloguePage(list.slice(0,6),0).entries.length,6);assert.equal(cataloguePage(list.slice(0,6),0).pages,1);assert.equal(cataloguePage(list.slice(0,5),0).entries.length,5)});

test('public launcher names override only explicitly named built-in games',()=>{const merlin=registry.find(g=>g.id==='merlin');assert.equal(validate({...raw,title:'The Office Switch Edition'},entry,origin).title,'THE OFFICE - Wrestling Management');assert.equal(validate({...raw,id:'merlin',title:'Merlin'},merlin,origin).title,'MERLIN - The Battle of Camlann');const taxi=registry.find(g=>g.id==='taxi');assert.equal(validate({...raw,id:'taxi',title:'Updated taxi title'},taxi,origin).title,'Updated taxi title')});

test('profile saves are explicit versioned opt-in',()=>{assert.equal(validate({...raw,profileSaves:1},entry,origin).profileSaves,1);assert.equal(validate(raw,entry,origin).profileSaves,undefined);assert.throws(()=>validate({...raw,profileSaves:2},entry,origin))});

test('native keyboard navigation is independent explicit opt-in',()=>{assert.equal(validate({...raw,keyboardNavigation:1},entry,origin).keyboardNavigation,1);assert.equal(validate(raw,entry,origin).keyboardNavigation,undefined);for(const value of [true,0,2,'1',null])assert.throws(()=>validate({...raw,keyboardNavigation:value},entry,origin))});
test('games are listed alphabetically whatever order they were added in',async()=>{
 const titles={'/scp/':'SCP: Unremembered','/doom/':'Hell Descent','/ink/':'Ink & Ember','/civ2/':'civilization II'};
 const entries=extendRegistry(Object.keys(titles).map((path,i)=>({id:'added-'+i,path})));
 const load=list=>loadCatalogue(origin,async url=>{const path=url.pathname.replace('hub.config.json','');return titles[path]?{ok:true,status:200,json:async()=>({...raw,id:list.find(e=>e.path===path).id,title:titles[path],launchPath:'./',image:undefined})}:{status:404}},list);
 const names=(await load(entries)).map(g=>g.title);
 assert.deepEqual(names,['civilization II','Dead Signal','Hell Descent','Ink & Ember','MERLIN - The Battle of Camlann','THE OFFICE - Wrestling Management','Oh No, Pipes!','SCP: Unremembered','Switch Cab']);
 assert.deepEqual((await load([...entries].reverse())).map(g=>g.title),names);
});

test('genre browsing keeps multi-genre games in each relevant list',()=>{
 const list=[{id:'headswap'},{id:'broom'},{id:'office'},{id:'new-game'}];
 assert.deepEqual(catalogueGenres(list),['Action','Management','Puzzle','Sports','Strategy']);
 assert.deepEqual(filterCatalogue(list,'Management').map(g=>g.id),['office']);
 assert.deepEqual(filterCatalogue(list,'Strategy').map(g=>g.id),['headswap']);
 assert.deepEqual(filterCatalogue(list,'Puzzle').map(g=>g.id),['broom']);
 assert.deepEqual(filterCatalogue(list,null),list);
});

test('portrait paging keeps each game reachable exactly once, including filtered and short pages',()=>{
 for(const size of [1,2,3])for(const count of [0,1,3,4,5,6,7,17]){
  const list=Array.from({length:count},(_,id)=>({id}));
  const last=cataloguePage(list,999,size);
  assert.equal(last.pages,Math.max(1,Math.ceil(count/size)));
  assert.deepEqual(Array.from({length:last.pages},(_,i)=>cataloguePage(list,i,size).entries).flat(),list);
 }
});
test('covers are asked for only where they exist',()=>{
 const image=origin+'/broom/cover.webp';
 assert.deepEqual(coverSources({id:'broom',image}),[image],'A discovered game uses its own cover');
 assert.deepEqual(coverSources({id:'broom',image,offlineInstalled:true}),['previews/broom.webp',image],'An offline record without preview hints tries the cached Hub cover first');
 assert.deepEqual(coverSources({id:'taxi',image}),['previews/taxi.webp',image]);
 assert.deepEqual(coverSources({id:'broom',image:null}),[]);
 for(const file of readdirSync(new URL('../previews/',import.meta.url)))assert.equal(coverSources({id:file.replace('.webp','')})[0],'previews/'+file);
});

test('optimized cover hints apply only to the exact same owner-controlled manifest image',()=>{
 const image=origin+'/broom/cover.webp',entry=extendRegistry([{id:'broom',path:'/broom/'}]).at(-1);
 const [g]=withHubPreviews([entry],{schemaVersion:1,covers:[{id:'broom',source:image}]},origin);
 assert.deepEqual(coverSources({...g,image}),['previews/broom.webp',image]);
 assert.deepEqual(coverSources({...g,image:origin+'/broom/new.webp'}),[origin+'/broom/new.webp']);
 for(const source of ['https://untrusted.example/broom/cover.webp',origin+'/taxi/cover.webp',image+'?other=1']){
  const [candidate]=withHubPreviews([entry],{schemaVersion:1,covers:[{id:'broom',source}]},origin);
  assert.deepEqual(coverSources({...candidate,image}),[image]);
 }
 assert.deepEqual(coverSources({...withHubPreviews([entry],null,origin)[0],image}),[image]);
});

import {publicEntries,snapshotCatalogue} from '../catalogue.js';
test('startup snapshot uses the same registry and validation, never hidden previews',()=>{
 const discovery=[{id:'broom',path:'/broom/'},{id:'civ2',path:'/civ2/'}];
 const records=publicEntries(discovery,null,origin).map(e=>({id:e.id,manifest:e.manifest,status:200,raw:{...raw,id:e.id,title:e.id,hubs:{switch:e.id!=='merlin',benny:true}}}));
 const base={schemaVersion:1,generatedAt:Date.now(),discovery,coverIndex:null,manifests:records};
 const result=snapshotCatalogue(base,origin);
 assert.ok(result.find(g=>g.id==='broom').snapshotEntry);
 assert.deepEqual(result.find(g=>g.id==='civ2').launchQuery,{switch:'1'});
 assert.ok(!result.some(g=>g.id==='merlin'||g.id==='browsercol'));
 for(const bad of [{...base,generatedAt:0},{...base,manifests:records.slice(1)},{...base,manifests:[...records,records[0]]},{...base,manifests:records.map(e=>e.id==='broom'?{...e,raw:{...e.raw,launchPath:'https://other.example/'}}:e)}])assert.equal(snapshotCatalogue(bad,origin),null);
});
test('asset content hashes are attached only to matching generated covers',()=>{
 const sha='a'.repeat(64),image=origin+'/broom/cover.webp',entry=extendRegistry([{id:'broom',path:'/broom/'}]).at(-1);
 const index={schemaVersion:1,covers:[{id:'broom',source:image,sha256:sha},{id:'taxi',source:null,sha256:sha}]};
 const [g,taxi]=withHubPreviews([entry,registry.find(r=>r.id==='taxi')],index,origin);
 assert.deepEqual(coverSources({...g,image}),['previews/broom.webp?asset='+sha,image]);
 assert.deepEqual(coverSources({...g,image:origin+'/broom/new.webp'}),[origin+'/broom/new.webp']);
 assert.equal(coverSources(taxi)[0],'previews/taxi.webp?asset='+sha);
 assert.equal(coverSources({...withHubPreviews([entry],{...index,covers:[{...index.covers[0],sha256:'invalid'}]},origin)[0],image})[0],'previews/broom.webp');
});

import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {buildSnapshot} from '../scripts/build-catalogue-snapshot.mjs';
test('build snapshot records checked live replies; omits failures and preserves opt-outs',async()=>{
 const root=await mkdtemp(join(tmpdir(),'hub-snapshot-'));
 try{
  const discovery=[{id:'broom',path:'/broom/'}];
  await writeFile(join(root,'catalogue-index.json'),JSON.stringify(discovery));
  await writeFile(join(root,'cover-index.json'),JSON.stringify({schemaVersion:1,covers:[]}));
  const good=await buildSnapshot(root,{origin,fetcher:async url=>url.pathname==='/broom/hub.config.json'?new Response(JSON.stringify({...raw,id:'broom',hubs:{switch:false,benny:true}})):new Response(null,{status:404})});
  assert.ok(snapshotCatalogue(good,origin));
  assert.ok(!snapshotCatalogue(good,origin).some(g=>g.id==='broom'));
  const partial=await buildSnapshot(root,{origin,fetcher:async url=>new Response(null,{status:url.pathname==='/broom/hub.config.json'?503:404})});
  assert.equal(snapshotCatalogue(partial,origin),null);
 }finally{await rm(root,{recursive:true,force:true})}
});
