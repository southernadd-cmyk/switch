import test from 'node:test';
import assert from 'node:assert/strict';
import {createSpeechController,defaults,narrationChunks,createNarrator,speechNotice} from './core.js';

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

test('narration splits long text without dropping words, respects slow rate',()=>{
 const text='This is a sentence. '.repeat(30).trim();const parts=narrationChunks(text,.5);
 assert.ok(parts.length>1);assert.ok(parts.every(x=>x.length<=90));assert.equal(parts.join(' '),text);
});
test('narration speaks all chunks in order and completes once',()=>{
 const f=fixture(),n=createNarrator(f.controller),done=[],text='A long description. '.repeat(35);
 n.read(text,defaults,r=>done.push(r));assert.equal(n.busy,true);
 const expected=narrationChunks(text,1);
 for(let i=0;i<expected.length;i++){assert.equal(f.utterances[i].text,expected[i]);f.utterances[i].onend()}
 assert.deepEqual(done,['ended']);assert.equal(n.busy,false);
});
test('cancelled narration cannot restart from late callbacks',()=>{
 const f=fixture(),n=createNarrator(f.controller),done=[];
 n.read('Many words here. '.repeat(40),defaults,r=>done.push(r));const stale=f.utterances[0].onend;
 n.cancel();stale();f.tick(100000);assert.equal(f.utterances.length,1);assert.deepEqual(done,[]);assert.equal(n.busy,false);
});
test('failed narration releases the caller without reading remaining chunks',()=>{
 const f=fixture(),n=createNarrator(f.controller),done=[];
 n.read('Many words here. '.repeat(40),defaults,r=>done.push(r));f.tick(4000);
 assert.deepEqual(done,['failed-to-start']);assert.equal(f.utterances.length,1);assert.equal(n.busy,false);
});
test('speech disabled does not leave narration active',()=>{
 const f=fixture(),n=createNarrator(f.controller),done=[];
 n.read('Some text',{...defaults,ttsEnabled:false},r=>done.push(r));assert.deepEqual(done,['disabled']);assert.equal(n.busy,false);
});

test('engine error codes reach the caller',()=>{
 const f=fixture(),done=[];f.controller.speak('Label',defaults,r=>done.push(r));
 f.utterances[0].onerror({error:'interrupted'});assert.deepEqual(done,['interrupted']);
 const g=fixture(),more=[];g.controller.speak('Label',defaults,r=>more.push(r));
 g.utterances[0].onerror({error:'not-allowed'});assert.deepEqual(more,['not-allowed']);
 const h=fixture(),none=[];h.controller.speak('Label',defaults,r=>none.push(r));
 h.utterances[0].onerror();assert.deepEqual(none,['error']);
});
test('only a real speech failure earns the fault notice',()=>{
 assert.equal(speechNotice('ended'),'');
 assert.equal(speechNotice('disabled'),'');
 assert.equal(speechNotice('interrupted'),'');
 assert.equal(speechNotice('canceled'),'');
 assert.equal(speechNotice('cancelled'),'');
 assert.match(speechNotice('not-allowed'),/first switch press/);
 for(const reason of ['error','unavailable','failed-to-start','timeout','synthesis-failed'])
  assert.match(speechNotice(reason),/Speech unavailable or interrupted/);
});
