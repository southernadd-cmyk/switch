import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameSpeechBridge,preferences} from '../../core.js';
function harness(){
 const caller={},other={},events=[],done=[];let active=caller,prefs=preferences({enhancedSpeech:true}),finish;
 const b=createGameSpeechBridge({authorize:c=>c===active,preferences:()=>prefs,speech:{speak(t,p,cb){events.push([t,p.enhancedVoice]);finish=cb},cancel(){events.push('cancel')}}});
 return {b,caller,other,events,done,say:(t,c=caller)=>b.speak(c,t,r=>done.push(r)),complete:r=>finish?.(r),setPrefs:p=>prefs=preferences(p),exit:()=>{b.reset();active=null}};
}
test('only authorized active game with opt-in can borrow speech',()=>{const h=harness();assert.equal(h.say('test',h.other),false);h.setPrefs({enhancedSpeech:false});assert.equal(h.say('test'),false);assert.deepEqual(h.events,[])});
test('shared engine respects active profile and completion',()=>{const h=harness();h.setPrefs({enhancedSpeech:true,enhancedVoice:'edith'});assert.equal(h.say('Select player two.'),true);assert.deepEqual(h.events,[['Select player two.','edith']]);h.complete('ended');assert.deepEqual(h.done,['ended'])});
test('cancel and exit suppress stale completion',()=>{const h=harness();h.say('old');assert.equal(h.b.cancel(h.other),false);assert.equal(h.b.cancel(h.caller),true);h.complete('ended');assert.deepEqual(h.done,['cancelled']);h.say('new');h.exit();h.complete('ended');assert.deepEqual(h.done,['cancelled','cancelled']);assert.equal(h.say('after exit'),false)});
test('replacing game speech cancels old callback once',()=>{const h=harness();h.say('first');h.say('second');h.complete('ended');assert.deepEqual(h.done,['cancelled','ended'])});
test('reject malformed requests',()=>{const h=harness();assert.equal(h.say(''),false);assert.equal(h.say('x'.repeat(2001)),false);assert.equal(h.b.speak(h.caller,'valid',null),false)});
