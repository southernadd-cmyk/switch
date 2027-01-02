import test from 'node:test';
import assert from 'node:assert/strict';
import {gameGenres,genreNames,games,gameDescriptionFields,gameDescriptionSpeech,gameInformation} from './core.js';
import {gameGuides} from './carers.js';
import {offlinePaths} from './offline-games.js';

test('all game descriptions omit difficulty and speak each visible label in order',()=>{
 for(const game of [...games,{id:"unremembered",title:"SCP: Unremembered"},{id:"football-manager",title:"Football Manager"},{id:"hell-descent",title:"Hell Descent"},{id:"swamp-gate",title:"The Swamp Gate"},{id:"headswap",title:"Headswap"},{id:"broom",title:"Broom, Stop!"},{id:"scree",title:"Scree!"},{id:"bass",title:"Beneath a Steel Sky"},{id:"the-goblins-rest",title:"The Goblin's Rest"},{id:"ink-ember",title:"Ink & Ember"}])for(const profileSaves of [undefined,1]){
  const g={...game,profileSaves};
  const fields=gameDescriptionFields(g);
  assert.match(fields[0][1],/\b(you|your)\b/i,game.id);
  assert.match(fields[1][1],/[.!?]$/,game.id);
  assert.deepEqual(fields.map(([label])=>label),['About','Challenge','Session','Genre','Controls','Age and content (not a rating)']);
  const spoken=gameDescriptionSpeech(g);
  let previous=-1;
  for(const [label,value] of fields){
   const index=spoken.indexOf(label+': '+value.replace(/[.!?]+$/,''));
   assert.ok(index>previous,game.id+' missing spoken field '+label);
   if(value.endsWith("?"))assert.ok(spoken.includes(value));
   previous=index;
  }
  assert.doesNotMatch(spoken,/difficulty/i);
  assert.match(spoken,profileSaves===1?/saved separately for this player/:/shared on this browser/);
 }
});

test('every known game has one or two genres from the shared list, and an unknown game has none',()=>{
 for(const id of [...games.map(g=>g.id),'civ2','football-manager','hell-descent','ink-ember','unremembered','swamp-gate','headswap','broom','scree','bass','the-goblins-rest']){
  const tags=gameGenres({id});assert.ok(tags.length>=1&&tags.length<=2,id);assert.equal(new Set(tags).size,tags.length,id);
  for(const tag of tags)assert.ok(genreNames.includes(tag),id+' '+tag);
 }
 assert.deepEqual(gameGenres({id:'new-game'}),[]);
 assert.equal(gameDescriptionFields({id:'new-game',description:'New.'}).some(([label])=>label==='Genre'),false);
});

test('all 21 offline catalogue games have advisory content and honest manifest-derived input support',()=>{
 const ids=Object.keys(offlinePaths);
 assert.equal(ids.length,21);
 for(const id of ids){
  assert.ok(gameGuides[id],id+' must have a source guide');
  const base={id,title:id,description:'Description'};
  for(const keyboardNavigation of [undefined,1]){
   const g={...base,keyboardNavigation,profileSaves:1},info=gameInformation(g);
   const fields=gameDescriptionFields(g),spoken=gameDescriptionSpeech(g);
   assert.match(info.controls,/One-switch automatic or two-switch manual scanning/);
   assert.match(info.controls,keyboardNavigation===1?/Keyboard mode: navigate between controls and choose/:/Keyboard mode: move the highlight or focus a control and choose/);
   assert.notEqual(info.content,gameInformation({id:'unknown'}).content,id);
   assert.ok(info.content.length<=110,id+' guidance is compact');
   assert.match(info.content,/[.!?]$/);
   assert.equal(fields.at(-1)[0],'Age and content (not a rating)');
   assert.equal(fields.at(-1)[1],info.content);
   assert.ok(spoken.includes('Controls: '+info.controls));
   assert.ok(spoken.includes('Age and content (not a rating): '+info.content));
   assert.doesNotMatch(info.controls,/screen reader|compatible with all|\b(?:Space|Enter|Tab)\b/i);
   assert.doesNotMatch(info.content,/\b(?:PEGI|ESRB|rated|ages? \d+)\b/i);
  }
 }
 assert.match(gameInformation({id:'hell-descent'}).content,/Horror.*Preview for younger/);
 assert.match(gameInformation({id:'bass'}).content,/older players.*Preview for younger/);
 assert.match(gameInformation({id:'headswap'}).content,/flashes/);
 assert.match(gameInformation({id:'the-goblins-rest'}).content,/Ale, wine/);
 assert.match(gameInformation({id:'unknown'}).content,/No content guide yet/);
});
