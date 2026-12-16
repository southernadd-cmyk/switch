import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,preferences,resolveVoice,voiceSelectionLabel,enhancedVoiceNames} from '../core.js';
const a={name:'Preferred voice',lang:'en-GB'},b={name:'Replacement voice',lang:'en-GB'};
test('named voice survives reorder, removal and restoration without changing preferences',()=>{
 const p=preferences({...defaults,voiceName:a.name,voiceIndex:1});
 assert.equal(resolveVoice([a,b],p),a);
 assert.equal(resolveVoice([b,a],p),a);
 assert.equal(resolveVoice([b],p),b);
 assert.equal(voiceSelectionLabel([b],p),'Preferred voice unavailable. Using Replacement voice instead');
 assert.equal(voiceSelectionLabel([],p),'Preferred voice unavailable. Using system default instead');
 assert.equal(p.voiceName,a.name);assert.equal(p.voiceIndex,1);
 assert.equal(resolveVoice([b,a],p),a);
 assert.equal(voiceSelectionLabel([b,a],p),a.name);
});
test('enhanced voice choices are shared by preference validation',()=>{
 for(const voice of enhancedVoiceNames)assert.equal(preferences({enhancedVoice:voice}).enhancedVoice,voice);
 assert.equal(preferences({enhancedVoice:'unknown'}).enhancedVoice,defaults.enhancedVoice);
});
