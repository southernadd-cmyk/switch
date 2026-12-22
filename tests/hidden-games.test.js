import test from 'node:test';import assert from 'node:assert/strict';
import {registry,extendRegistry,hiddenGames,previewGames} from '../catalogue.js';
import {games,gameInformation,gameDescriptionSpeech,profileLaunchUrl} from '../core.js';
const origin='https://southernadd-cmyk.github.io',id='a'.repeat(32);
test('hidden games are never in the normal catalogue',()=>{
 for(const g of hiddenGames)for(const list of [games,registry,extendRegistry([])])assert.equal(list.some(x=>x.id===g.id||x.path===g.path),false);
 for(const search of ['','?','?preview=','?preview=other','?preview=CIV2','?civ2'])assert.deepEqual(previewGames(search,origin),[]);
});
test('the preview link lists only the game it names',()=>{
 const [g,...rest]=previewGames('?preview=civ2',origin);
 assert.equal(rest.length,0);assert.equal(g.id,'civ2');assert.equal(g.hidden,true);
 assert.equal(g.image,origin+'/civ2/hd/title.webp');
});
test('Civilization II opens in switch mode and says its saves are shared',()=>{
 const [g]=previewGames('?preview=civ2',origin);
 assert.equal(profileLaunchUrl(g,origin,id,true),origin+'/civ2/?switch=1');
 assert.notEqual(gameInformation(g).challenge,'Varies');
 assert.match(gameDescriptionSpeech(g),/Game saves are shared on this browser\.$/);
});
test('other games launch without extra parameters',()=>assert.equal(profileLaunchUrl(games[0],origin,id),origin+games[0].path));
