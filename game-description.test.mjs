import test from 'node:test';
import assert from 'node:assert/strict';
import {gameGenres,genreNames,games,gameDescriptionFields,gameDescriptionSpeech} from './core.js';

test('all game descriptions omit difficulty and speak each visible label in order',()=>{
 for(const game of [...games,{id:"unremembered",title:"SCP: Unremembered"},{id:"football-manager",title:"Football Manager"},{id:"hell-descent",title:"Hell Descent"},{id:"swamp-gate",title:"The Swamp Gate"},{id:"headswap",title:"Headswap"},{id:"broom",title:"Broom, Stop!"},{id:"scree",title:"Scree!"},{id:"bass",title:"Beneath a Steel Sky"},{id:"the-goblins-rest",title:"The Goblin's Rest"},{id:"ink-ember",title:"Ink & Ember"}])for(const profileSaves of [undefined,1]){
  const g={...game,profileSaves};
  const fields=gameDescriptionFields(g);
  assert.match(fields[0][1],/\b(you|your)\b/i,game.id);
  assert.match(fields[1][1],/[.!?]$/,game.id);
  assert.deepEqual(fields.map(([label])=>label),['About','Challenge','Session','Genre','Controls']);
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
