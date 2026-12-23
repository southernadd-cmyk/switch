import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gameRepos,originalRepos} from '../experiments/pico/game-repos.mjs';
test('the voice learns the words of every game the hub lists',()=>{
 const repos=gameRepos([{id:'unremembered',path:'/scp/'},{id:'new-game',path:'/new-game/'},{id:'bad',path:'https://example.com/'}]);
 assert.deepEqual(originalRepos,['wrestler','taxi','deadsignal','pipes','merlin']);
 for(const name of [...originalRepos,'civ2','scp','new-game'])assert.equal(repos.filter(r=>r===name).length,1,name);
 assert.ok(repos.every(r=>/^[a-zA-Z0-9_-]+$/.test(r)));
 assert.throws(()=>gameRepos(null));
});
test('publishing uses that list and rebuilds the voice when it changes',()=>{
 const pages=readFileSync(new URL('../.github/workflows/pages.yml',import.meta.url),'utf8');
 assert.equal(pages.split('experiments/pico/game-repos.mjs').length,3);
});
