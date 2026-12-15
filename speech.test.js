import test from 'node:test';
import assert from 'node:assert/strict';
import {createSpeechController,defaults} from './core.js';

function fixture(overrides={}){
 let clock=0,next=0;const timers=new Map(),utterances=[];let cancelled=0;
 const engine={speaking:false,getVoices:()=>[{name:'Chosen'}],speak(u){utterances.push(u)},cancel(){cancelled++},...overrides};
 const controller=createSpeechController({engine,Utterance:class{constructor(text){this.text=text}},
  setTimer(fn,ms){timers.set(++next,{fn,at:clock+ms});return next},clearTimer(id){timers.delete(id)}});
 function tick(ms){const end=clock+ms;while(true){const item=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!item||item[1].at>end)break;clock=item[1].at;timers.delete(item[0]);item[1].fn()}clock=end}
 return {controller,engine,utterances,tick,timers,get cancelled(){return cancelled}};
}
test('normal speech preserves settings and completes once',()=>{
 const f=fixture(),done=[];f.controller.speak('Read me',{...defaults,voiceName:'Chosen',rate:.75,pitch:1.25,volume:.5},r=>done.push(r));
 const u=f.utterances[0],end=u.onend;assert.equal(u.voice.name,'Chosen');assert.equal(u.rate,.75);assert.equal(u.pitch,1.25);assert.equal(u.volume,.5);
 u.onstart();end();end();f.tick(100000);assert.deepEqual(done,['ended']);assert.equal(f.timers.size,0);assert.equal(f.controller.busy,false);
});
test('missing start releases scanning',()=>{const f=fixture(),done=[];f.controller.speak('Label',defaults,r=>done.push(r));f.tick(3999);assert.deepEqual(done,[]);f.tick(1);assert.deepEqual(done,['failed-to-start']);assert.equal(f.timers.size,0)});
test('started but missing end releases scanning at watchdog',()=>{const f=fixture(),done=[];f.controller.speak('Label',defaults,r=>done.push(r));f.utterances[0].onstart();f.tick(6000);assert.deepEqual(done,['timeout']);assert.equal(f.controller.busy,false)});
test('speaking without start callback still has a bounded end',()=>{const f=fixture({speaking:true}),done=[];f.controller.speak('Label',defaults,r=>done.push(r));f.tick(4000);assert.deepEqual(done,[]);f.tick(2000);assert.deepEqual(done,['timeout'])});
test('late events cannot finish replacement or restart cancelled scanning',()=>{const f=fixture(),done=[];f.controller.speak('Old',defaults,r=>done.push(r));const old=f.utterances[0],end=old.onend,error=old.onerror;f.controller.speak('New',defaults,r=>done.push(r));end();error();assert.deepEqual(done,[]);assert.equal(f.controller.busy,true);const later=f.utterances[1].onend;f.controller.cancel();later();f.tick(100000);assert.deepEqual(done,[]);assert.equal(f.timers.size,0)});
test('disabled and unavailable complete immediately',()=>{const f=fixture(),done=[];f.controller.speak('Muted',{...defaults,ttsEnabled:false},r=>done.push(r));createSpeechController().speak('No API',defaults,r=>done.push(r));assert.deepEqual(done,['disabled','unavailable']);assert.equal(f.utterances.length,0)});
test('native exceptions and errors recover',()=>{const f=fixture({cancel(){throw Error('cancel')},getVoices(){throw Error('voices')},speak(){throw Error('speak')}}),done=[];f.controller.speak('Label',defaults,r=>done.push(r));assert.deepEqual(done,['error']);assert.deepEqual(f.controller.voices(),[]);assert.equal(f.timers.size,0);const g=fixture();g.controller.speak('Label',defaults,r=>done.push(r));g.utterances[0].onerror();assert.deepEqual(done,['error','error'])});
test('slow long speech has a longer but bounded completion window',()=>{const f=fixture(),done=[];f.controller.speak('word '.repeat(400),{...defaults,rate:.5},r=>done.push(r));f.utterances[0].onstart();f.tick(10000);assert.deepEqual(done,[]);f.tick(80000);assert.deepEqual(done,['timeout'])});
