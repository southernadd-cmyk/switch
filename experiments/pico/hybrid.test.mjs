import test from 'node:test';
import assert from 'node:assert/strict';
import {createHybridSpeech,preferences,profileState,selectProfile} from '../../core.js';
const p=preferences({enhancedSpeech:true,enhancedVoice:'edith'});
function harness({ready=true,speak=async()=> 'played'}={}){
 const calls=[],done=[];let nativeDone;
 const speech=createHybridSpeech({device:{speak(t,p,cb){calls.push(['device',t]);nativeDone=cb},cancel(){nativeDone=null},voices(){return []}},enhanced:{ready:()=>ready,speak(t,p){calls.push(['enhanced',t,p.enhancedVoice]);return speak(t,p)},cancel(){}}});
 return {speech,calls,done,complete:()=>nativeDone?.('ended'),say:(t,prefs=p)=>speech.speak(t,prefs,r=>done.push(r))};
}
const tick=()=>new Promise(r=>setImmediate(r));
test('enhanced opt-in and voice persist per profile',()=>{assert.equal(preferences({}).enhancedSpeech,false);assert.equal(preferences({enhancedVoice:'bad'}).enhancedVoice,'eleanor');const s=profileState(null,p);s.slots[1]=preferences({enhancedVoice:'frank'});const next=selectProfile(s,1,p);assert.equal(next.slots[0].enhancedVoice,'edith');assert.equal(next.slots[1].enhancedSpeech,false)});
test('enhanced finishes only after playback',async()=>{let resolve;const h=harness({speak:()=>new Promise(r=>resolve=r)});h.say('Select profile.');await tick();assert.equal(h.speech.busy,true);assert.deepEqual(h.done,[]);resolve('played');await tick();assert.deepEqual(h.done,['ended']);assert.equal(h.speech.busy,false)});
test('unavailable engine and disabled option use device',()=>{for(const [ready,prefs] of [[false,p],[true,{...p,enhancedSpeech:false}],[true,{...p,pitch:1.5}]]){const h=harness({ready});h.say('hello',prefs);assert.deepEqual(h.calls,[['device','hello']]);h.complete();assert.deepEqual(h.done,['ended'])}});
test('unsupported text falls back once',async()=>{const h=harness({speak:async()=>{throw Error('unknown')}});h.say('unknown');await tick();assert.equal(h.calls.length,2);h.complete();assert.deepEqual(h.done,['ended'])});
test('cancel rejects stale speech and completion',async()=>{let resolve;const h=harness({speak:()=>new Promise(r=>resolve=r)});h.say('old');await tick();h.speech.cancel();resolve('played');await tick();assert.deepEqual(h.done,[]);assert.equal(h.speech.busy,false)});
test('speech disabled never starts either engine',()=>{const h=harness();h.say('hello',{...p,ttsEnabled:false});assert.deepEqual(h.calls,[]);assert.deepEqual(h.done,['disabled'])});
