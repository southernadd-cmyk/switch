import test from 'node:test';
import assert from 'node:assert/strict';
import {compatibleVoices,resolveVoice,nextVoicePreference,voiceSelectionLabel,defaults,profileState,selectProfile} from './core.js';
import {voiceState,handleMessage} from './protocol.js';
const fr={name:'French',lang:'fr-FR'},a={name:'Sonia',lang:'en-GB'},b={name:'Alex',lang:'en-US'};
test('voice list matches English game manager index convention',()=>{
 assert.deepEqual(compatibleVoices([fr,a,b]),[a,b]);
 assert.deepEqual(nextVoicePreference([fr,a,b],defaults),{voiceName:'Sonia',voiceIndex:0});
 assert.deepEqual(nextVoicePreference([fr,a,b],{voiceName:'Sonia'}),{voiceName:'Alex',voiceIndex:1});
 assert.deepEqual(nextVoicePreference([fr,a,b],{voiceName:'Alex'}),{voiceName:'Sonia',voiceIndex:0});
 assert.deepEqual(compatibleVoices([fr]),[fr]);
});
test('name wins when device voices reorder',()=>{
 const p={voiceName:'Alex',voiceIndex:1};
 assert.equal(resolveVoice([b,a],p),b);
 assert.equal(resolveVoice([fr,a,b],{voiceName:'French'}),fr);
});
test('temporarily missing voices preserve saved selection and recover',()=>{
 const p={voiceName:'Alex',voiceIndex:1};
 assert.equal(resolveVoice([],p),null);
 assert.equal(nextVoicePreference([],p),null);
 assert.equal(resolveVoice([a],p),a);
 assert.equal(voiceSelectionLabel([a],p),'Alex unavailable. Using Sonia instead');
 assert.equal(resolveVoice([a,b],p),b);
 assert.deepEqual(p,{voiceName:'Alex',voiceIndex:1});
});
test('profiles and bridge preserve voice identity and numeric preferences',()=>{
 const p={...defaults,voiceName:'Alex',voiceIndex:1,rate:.75,pitch:1.25,volume:.5};
 const state=profileState(null,p),second=selectProfile(state,1,p);
 const changed={...p,voiceName:'Sonia',voiceIndex:0};
 const back=selectProfile(second,0,changed);
 assert.deepEqual(voiceState(back.slots[0]),voiceState(p));
 const frame={},origin='https://example.test';
 const result=handleMessage({source:frame,origin,data:{type:'narbe-voice-settings-changed',settings:{rate:1.5,pitch:.75,volume:.25}}},frame,origin,p,null);
 assert.deepEqual(voiceState(result.prefs),{...voiceState(p),rate:1.5,pitch:.75,volume:.25});
});
