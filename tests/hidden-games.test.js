import test from 'node:test';import assert from 'node:assert/strict';
import {registry,extendRegistry,hiddenGames,publishedGames,previewGames,loadCatalogue} from '../catalogue.js';
import {games,gameInformation,gameDescriptionSpeech,profileLaunchUrl,profileSavePrefix,deleteProfileDatabases} from '../core.js';
const origin='https://southernadd-cmyk.github.io',id='a'.repeat(32);
const manifest={schemaVersion:1,id:'civ2',title:'Civilization II',description:'Build an empire.',version:'1.0',launchPath:'./',image:'hd/title.webp',standalone:true,profileSaves:1,hubs:{switch:false,benny:false}};
const [civ2]=publishedGames,hidden=[{id:'civ2',title:'Civilization II',path:'/civ2/',launchQuery:{switch:'1'}}];
const load=reply=>loadCatalogue(origin,async()=>reply,previewGames('?preview=civ2',hidden));
test('hidden games are never in the normal catalogue',()=>{
 for(const search of ['','?','?preview=','?preview=other','?preview=CIV2','?civ2'])assert.deepEqual(previewGames(search,hidden),[]);
 assert.deepEqual(previewGames('?preview=civ2',hidden).map(g=>g.id),['civ2']);
});
test('a hidden game uses its own manifest although it opts out of the catalogue',async()=>{
 const [g]=await load({ok:true,status:200,json:async()=>manifest});
 assert.equal(g.profileSaves,1);assert.equal(g.image,origin+'/civ2/hd/title.webp');
 assert.equal(profileLaunchUrl(g,origin,id,true),origin+'/civ2/?switch=1&hubProfile='+id);
 assert.notEqual(gameInformation(g).challenge,'Varies');
 assert.match(gameDescriptionSpeech(g),/saved separately for this player\.$/);
});
test('without a manifest it opens in switch mode and says its saves are shared',async()=>{
 const [g]=await load({ok:false,status:404});
 assert.equal(profileLaunchUrl(g,origin,id),origin+'/civ2/?switch=1');
 assert.match(gameDescriptionSpeech(g),/Game saves are shared on this browser\.$/);
});
test('an invalid hidden manifest cannot launch',async()=>assert.equal((await load({ok:true,status:200,json:async()=>({...manifest,launchPath:'/taxi/'})}))[0].unavailable,true));
test('other games launch without extra parameters',()=>assert.equal(profileLaunchUrl(games[0],origin,id),origin+games[0].path));
test('clearing a player deletes only that player\'s databases',async()=>{
 const mine=profileSavePrefix(id),others=[profileSavePrefix('b'.repeat(32))+'civ2:files','OpenCiv2','pico'];
 const fake=(names,{list=true,fail}={})=>({names:new Set(names),databases:list?async function(){return [...this.names].map(name=>({name}))}:undefined,
  deleteDatabase(name){const r={};queueMicrotask(()=>{if(name===fail)return r.onerror?.();if(fail==='blocked')return;this.names.delete(name);r.onsuccess()});return r}});
 const db=fake([mine+'civ2:files',mine+'later:files',...others]);
 assert.equal(await deleteProfileDatabases(db,id),true);assert.deepEqual([...db.names],others);
 const old=fake([mine+'civ2:files',...others],{list:false});
 assert.equal(await deleteProfileDatabases(old,id,['civ2']),true);assert.deepEqual([...old.names],others);
 assert.equal(await deleteProfileDatabases(fake([mine+'civ2:files'],{fail:mine+'civ2:files'}),id),false);
 assert.equal(await deleteProfileDatabases(fake([mine+'civ2:files'],{fail:'blocked'}),id,[],20),false);
 assert.equal(await deleteProfileDatabases(undefined,id),true);
 await assert.rejects(deleteProfileDatabases(db,''));
});
test('Civilization II is listed only while its own manifest opts in',async()=>{
 const listed=(status,raw)=>loadCatalogue(origin,async()=>({ok:status===200,status,json:async()=>raw}),publishedGames);
 const [g]=await listed(200,{...manifest,hubs:{switch:true,benny:false}});
 assert.equal(g.title,'Civilization II');assert.equal(g.profileSaves,1);
 assert.equal(profileLaunchUrl(g,origin,id),origin+'/civ2/?switch=1&hubProfile='+id);
 assert.deepEqual(await listed(200,manifest),[]);assert.deepEqual(await listed(404),[]);
 for(const list of [games,registry,extendRegistry([])])assert.equal(list.some(x=>x.id===civ2.id||x.path===civ2.path),false);
});

test('Goblin’s Rest needs Switch opt-in and keeps its cover, profile saves and six awards',async()=>{
 const id='the-goblins-rest',entry=publishedGames.find(g=>g.id===id);
 assert.ok(entry);
 assert.equal(entry.path,'/goblins-rest/');
 assert.ok(![...registry,...hiddenGames].some(g=>g.id===id||g.path===entry.path));
 assert.deepEqual(previewGames('?preview='+id),[]);
 const achievements=['first-day','first-favourite','first-improvement','legendary-find','season-complete','royal-tribute'].map(id=>({id,title:id,description:id}));
 const raw={...manifest,id,title:entry.title,launchPath:'index.html',image:'hub-cover.webp',achievements};
 const catalogue=data=>loadCatalogue(origin,async()=>({ok:true,status:200,json:async()=>data}),[entry]);
 assert.deepEqual(await catalogue(raw),[]);
 const [loaded]=await catalogue({...raw,hubs:{switch:true,benny:false}});
 assert.equal(loaded.image,origin+'/goblins-rest/hub-cover.webp');
 assert.deepEqual(loaded.hubs,{switch:true,benny:false});
 assert.equal(loaded.profileSaves,1);
 assert.equal(loaded.achievements.length,6);
 assert.match(profileLaunchUrl(loaded,origin,'a'.repeat(32)),/\/goblins-rest\/index.html\?hubProfile=a{32}$/);
});

test('BrowserCol is hidden until it has been tested, and opens its game with a player of its own',async()=>{
 assert.deepEqual(previewGames(''),[]);
 const entries=previewGames('?preview=browsercol');
 assert.deepEqual(entries.map(g=>g.id),['browsercol']);
 assert.ok(![...registry,...publishedGames].some(g=>g.id==='browsercol'||g.path==='/browsercol/'));
 const raw={...manifest,id:'browsercol',title:'BrowserCol',launchPath:'./play/',image:'cover.webp'};
 const [g]=await loadCatalogue(origin,async()=>({ok:true,status:200,json:async()=>raw}),entries);
 assert.equal(profileLaunchUrl(g,origin,id),origin+'/browsercol/play/?hubProfile='+id);
 assert.notEqual(gameInformation(g).challenge,'Varies');
});

test('Scrapzilla is listed only while its manifest opts in, and opens with a player of its own',async()=>{
 const entries=publishedGames.filter(g=>g.id==='scrapzilla');
 assert.equal(entries.length,1);
 assert.deepEqual(previewGames('?preview=scrapzilla'),[]);
 assert.ok(![...registry,...hiddenGames].some(g=>g.id==='scrapzilla'||g.path==='/scrapzilla/'));
 const raw={...manifest,id:'scrapzilla',title:'Scrapzilla',image:'cover.webp'};
 const catalogue=data=>loadCatalogue(origin,async()=>({ok:true,status:200,json:async()=>data}),entries);
 assert.deepEqual(await catalogue({...raw,hubs:{switch:false,benny:false}}),[]);
 const [g]=await catalogue({...raw,hubs:{switch:true,benny:false}});
 assert.equal(profileLaunchUrl(g,origin,id),origin+'/scrapzilla/?hubProfile='+id);
 assert.notEqual(gameInformation(g).challenge,'Varies');
});
test('Far Lantern is listed only while its manifest opts in, and opens with a player of its own',async()=>{
 const entries=publishedGames.filter(g=>g.id==='far-lantern');
 assert.equal(entries.length,1);
 assert.deepEqual(previewGames('?preview=far-lantern'),[]);
 assert.ok(![...registry,...hiddenGames].some(g=>g.id==='far-lantern'||g.path==='/far-lantern/'));
 const raw={...manifest,id:'far-lantern',title:'Far Lantern',image:'cover.webp'};
 const catalogue=data=>loadCatalogue(origin,async()=>({ok:true,status:200,json:async()=>data}),entries);
 assert.deepEqual(await catalogue({...raw,hubs:{switch:false,benny:false}}),[]);
 const [g]=await catalogue({...raw,hubs:{switch:true,benny:false}});
 assert.equal(profileLaunchUrl(g,origin,id),origin+'/far-lantern/?hubProfile='+id);
 assert.notEqual(gameInformation(g).challenge,'Varies');
});
test('Thornmoot is listed only while its manifest opts in, and opens with a player of its own',async()=>{
 const entries=publishedGames.filter(g=>g.id==='thornmoot');
 assert.equal(entries.length,1);
 assert.deepEqual(previewGames('?preview=thornmoot'),[]);
 assert.ok(![...registry,...hiddenGames].some(g=>g.id==='thornmoot'||g.path==='/thornmoot/'));
 const raw={...manifest,id:'thornmoot',title:'Thornmoot',image:'cover.webp'};
 const catalogue=data=>loadCatalogue(origin,async()=>({ok:true,status:200,json:async()=>data}),entries);
 assert.deepEqual(await catalogue({...raw,hubs:{switch:false,benny:false}}),[]);
 const [g]=await catalogue({...raw,hubs:{switch:true,benny:false}});
 assert.equal(profileLaunchUrl(g,origin,id),origin+'/thornmoot/?hubProfile='+id);
 assert.notEqual(gameInformation(g).challenge,'Varies');
});
test('Dr Gary Pringle is listed only while its manifest opts in, and opens with a player of its own',async()=>{
 const entries=publishedGames.filter(g=>g.id==='dr-gary-pringle');
 assert.equal(entries.length,1);
 assert.deepEqual(previewGames('?preview=dr-gary-pringle'),[]);
 assert.ok(![...registry,...hiddenGames].some(g=>g.id==='dr-gary-pringle'||g.path==='/afterstep-play/'));
 const raw={...manifest,id:'dr-gary-pringle',title:'Dr Gary Pringle',image:'cover.webp'};
 const catalogue=data=>loadCatalogue(origin,async()=>({ok:true,status:200,json:async()=>data}),entries);
 assert.deepEqual(await catalogue({...raw,hubs:{switch:false,benny:false}}),[]);
 const [g]=await catalogue({...raw,hubs:{switch:true,benny:false}});
 assert.equal(profileLaunchUrl(g,origin,id),origin+'/afterstep-play/?hubProfile='+id);
 assert.notEqual(gameInformation(g).challenge,'Varies');
});
