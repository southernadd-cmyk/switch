import test from 'node:test';
import assert from 'node:assert/strict';
import {gameCatalogueSummary} from '../core.js';
import {catalogueSize,cataloguePage} from '../catalogue.js';
test('short specific game catalogue blurbs and manifest fallback',()=>{
 assert.match(gameCatalogueSummary({id:'broom',description:'Fixture'}),/brooms.*spell/i);
 assert.match(gameCatalogueSummary({id:'thornmoot',description:'Fixture'}),/tyrant/i);
 assert.equal(gameCatalogueSummary({id:'future-game',description:'A new puzzle.'}),'A new puzzle.');
});
test('roomy desktop holds eight cards plus pager; compact landscape holds three plus pager',()=>{
 const games=Array.from({length:20},(_,i)=>i);
 assert.equal(catalogueSize(20,9),8);
 assert.equal(catalogueSize(20,4),3);
 assert.deepEqual(cataloguePage(games,2,9).entries,[16,17,18,19]);
 assert.equal(catalogueSize(5,9),9);
});
