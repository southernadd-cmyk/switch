import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {games} from '../core.js';
import {publishedGames} from '../catalogue.js';
import {publishedGameplayGames} from '../scripts/gameplay-visual-probe.mjs';
import {practicalGuides,optionGuides,researchGuides,gameGuides,challengeLevels,levelNotes,guideSpeech} from '../carers.js';
const listed=[...new Set([...games,...publishedGames].map(g=>g.id).concat(Object.keys(publishedGameplayGames)))].sort();
test('every listed game has a guide with a level, obstacles and tips',()=>{
 assert.deepEqual(Object.keys(gameGuides).sort(),listed);
 for(const [id,g] of Object.entries(gameGuides)){
  assert.ok(challengeLevels[g.level]&&levelNotes[g.level],id);assert.equal(g.pages.length,g.pageNames.length,id);
 }
});
test('every page is short enough to read on one screen',()=>{
 for(const g of [...practicalGuides,...optionGuides,...researchGuides,...Object.values(gameGuides)])for(const p of g.pages)
  assert.ok(p.length>=60&&p.length<=360&&/[.?]$/.test(p),g.id+' ('+p.length+'): '+p);
});
test('each study names its source and links to it securely',()=>{
 assert.equal(new Set(researchGuides.map(g=>g.url)).size,researchGuides.length);
 for(const g of researchGuides){assert.match(g.url,/^https:\/\//);assert.match(g.source,/20\d\d/);assert.match(guideSpeech(g,g.pages.length-1),/ Source: /);assert.match(g.pages.at(-1),/^In the hub: /)}
});
test('every setting on the settings screens is explained',()=>{
 const words=JSON.stringify(optionGuides),app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 for(const label of ['Auto Scan','Auto input','Input filter','Wait for speech','Scan parking','Loops before parking','High contrast','Larger text','Reduced motion','Highlight colour','Speech speed','volume','pitch','Enhanced voices','Keyboard navigation','Choose switch keys','Test and calibrate switches','Getting started']){
  assert.ok(app.includes(label),label+' is a real label');assert.ok(words.includes(label),label+' is explained');
 }
});
