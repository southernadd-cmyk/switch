import test from 'node:test';import assert from 'node:assert/strict';
import {extendRegistry,loadCatalogue} from '../catalogue.js';
import {games,gameInformation,gameDescriptionSpeech} from '../core.js';
// Football Manager is a discovered game (scripts/discover-games.mjs), not one of the built-in five.
// Manifest as deployed at /footballManager/hub.config.json, with the hub flags still off.
const origin='https://southernadd-cmyk.github.io';
const manifest={schemaVersion:1,id:'football-manager',title:'Football Manager',description:'Manage a club in a retro 1990–91 football league scenario. Pick your squad, sign players and chase promotion.',version:'1.1',launchPath:'./',image:'cover.svg',standalone:true,profileSaves:1,hubs:{switch:false,benny:false}};
const index=[{id:'football-manager',path:'/footballManager/'}];
const fetchFor=raw=>async url=>String(url)===origin+'/footballManager/hub.config.json'?{status:200,ok:true,json:async()=>raw}:{status:404,ok:false};
test('Football Manager stays out of the built-in registry',()=>assert.ok(!games.some(g=>g.id==='football-manager')));
test('Football Manager is not listed while its switch flag is off',async()=>{
 const list=await loadCatalogue(origin,fetchFor(manifest),extendRegistry(index));
 assert.ok(!list.some(g=>g.id==='football-manager'));
});
test('Football Manager is listed with profile saves and its own artwork once the switch flag is on',async()=>{
 const list=await loadCatalogue(origin,fetchFor({...manifest,hubs:{switch:true,benny:false}}),extendRegistry(index));
 const g=list.find(x=>x.id==='football-manager');
 assert.ok(g);
 assert.equal(g.title,'Football Manager');
 assert.equal(g.path,'/footballManager/');
 assert.equal(g.profileSaves,1);
 assert.equal(g.image,origin+'/footballManager/cover.svg');
 assert.equal(g.keyboardNavigation,undefined);
});
test('Football Manager has hub-style game information rather than the generic fallback',()=>{
 const info=gameInformation({id:'football-manager',description:manifest.description});
 assert.notEqual(info.challenge,'Varies');
 assert.notEqual(info.overview,manifest.description);
 const spoken=gameDescriptionSpeech({id:'football-manager',title:'Football Manager',profileSaves:1});
 assert.match(spoken,/^Football Manager\. About: Manage a football club/);
 assert.match(spoken,/saved separately for this player\.$/);
});
