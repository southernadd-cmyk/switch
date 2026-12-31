import test from 'node:test';
import assert from 'node:assert/strict';
import {portraitCatalogueLayout,cataloguePage} from '../catalogue.js';
test('phone catalogue offers multiple cards when height allows, including enlarged text',()=>{
 for(const [w,h,big,capacity] of [[360,550,false,2],[390,620,false,2],[360,670,false,3],[390,740,false,3],[390,650,true,2],[390,844,true,3],[320,500,false,1],[320,560,true,1]]){
  const layout=portraitCatalogueLayout(w,h,big);
  assert.equal(layout.capacity,capacity);
  const games=Array.from({length:21},(_,i)=>i);
  const pages=Math.ceil(games.length/capacity);
  assert.deepEqual(Array.from({length:pages},(_,i)=>cataloguePage(games,i,capacity).entries).flat(),games);
 }
 assert.equal(portraitCatalogueLayout(390,560).density,'title');
 assert.equal(portraitCatalogueLayout(360,550).density,'short');
 assert.equal(portraitCatalogueLayout(390,900).density,'full');
});
