import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {inventory} from '../scripts/inventory-game-speech.mjs';
// A tiny reviewed-prefix witness models both packaging layouts. The real
// release uses the fixed SHA256 and boundary in inventory-game-speech.mjs.
const prefix='(()=>{const vendorDiagnostic="Three shader compile diagnostic";';
const marker='var Vt=s=>document.querySelector(s),';
const authored=marker+' gameLabel="Your chorus begins";say("Your chorus begins");})();';
const review={boundary:prefix.length,marker,digest:createHash('sha256').update(prefix).digest('hex')};
const game='clockwork-nightingale-playtest';
const candidates=r=>r.entries.filter(e=>e.kind==='authored-candidate').map(e=>e.text);
const call=r=>r.entries.some(e=>e.kind==='static-call'&&e.text==='Your chorus begins');
test('reviewed Dawn prefix is excluded in both legacy inline and external engine packaging, authored speech retained',()=>{
 for(const [path,text] of [['index.html','<script>'+prefix+authored+'</script>'],['engine.js',prefix+authored]]){
  const result=inventory({game,path,text},review);
  assert.deepEqual(result.parseErrors,[]);
  assert.equal(candidates(result).includes('Three shader compile diagnostic'),false,path);
  assert.ok(candidates(result).includes('Your chorus begins'),path);
  assert.ok(call(result),path);
 }
});
test('reviewed boundary fails closed on a changed prefix, wrong game or wrong source file',()=>{
 for(const input of [
  {game,path:'engine.js',text:prefix.replace('Three','Other')+authored},
  {game,path:'other.js',text:prefix+authored},
  {game:'other-game',path:'engine.js',text:prefix+authored}
 ]){
  const result=inventory(input,review);
  assert.ok(candidates(result).some(x=>x.includes('shader compile diagnostic')),input.path);
  assert.ok(call(result),input.path);
 }
});
