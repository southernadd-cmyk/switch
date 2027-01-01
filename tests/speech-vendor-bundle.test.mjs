import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {bundledVendorEnd} from '../scripts/speech-vendor-boundary.mjs';
// A tiny reviewed-prefix witness models the script passed to the helper by
// both packaging layouts. No TypeScript/HTML parser is needed at unit-test time.
const prefix='(()=>{const vendorDiagnostic="Three shader compile diagnostic";';
const marker='var Vt=s=>document.querySelector(s),';
const authored=marker+' gameLabel="Your chorus begins";say("Your chorus begins");})();';
const review={boundary:prefix.length,marker,digest:createHash('sha256').update(prefix).digest('hex')};
const game='clockwork-nightingale-playtest';
test('reviewed Dawn prefix matches both inline and external engine packaging, leaves the authored suffix unchanged',()=>{
 for(const path of ['index.html','engine.js']){
  const text=prefix+authored;
  const boundary=bundledVendorEnd({game,path},text,review);
  assert.equal(boundary,prefix.length,path);
  assert.equal(text.slice(boundary),authored,path);
  assert.match(text.slice(boundary),/say\("Your chorus begins"\)/,path);
 }
});
test('reviewed boundary fails closed on a changed prefix or marker, wrong game or wrong source file',()=>{
 for(const [input,text] of [
  [{game,path:'engine.js'},prefix.replace('Three','Other')+authored],
  [{game,path:'engine.js'},prefix+authored.replace(marker,'var Xt=s=>document.querySelector(s),')],
  [{game,path:'other.js'},prefix+authored],
  [{game:'other-game',path:'engine.js'},prefix+authored]
 ])assert.equal(bundledVendorEnd(input,text,review),0,input.path);
});
