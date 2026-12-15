import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createGameSpeechBridge,createHybridSpeech,preferences} from '../../core.js';
const fixtures=[["taxi","hub/voice-manager.js","3a665c4dc64d5388721ed427943de00f3ad81456"],["pipes","hub/voice-manager.js","991d062127b46112909577cdb6748270b7ae88ad"],["merlin","shared/voice-manager.js","9d2c5bcefe2f5d84547436e2a3055557eb75d2dd"],["wrestler","switch/vendor/narbe-choice-voice.js","9b80137062794ab4dc018e94c91c9030aee96cc1"],["deadsignal","public/vendor/narbe-choice-voice.js","b90d67fefac04ceddcc80a77484cda53d7830d47"]];
for(const [repo,path,sha] of fixtures){
 test(repo+' merged adapter: shared engine, fallback, mute, cancellation and profile voice',async()=>{
  const response=await fetch('https://raw.githubusercontent.com/southernadd-cmyk/'+repo+'/'+sha+'/'+path,{signal:AbortSignal.timeout(20000)});
  assert.ok(response.ok,repo+' source unavailable');
  const source=(await response.text()).split('/* upstream: voice-manager.js */').at(-1);
  const events=[];let prefs=preferences({enhancedSpeech:true,enhancedVoice:'otis'}),pending,settingsCallback;
  const speech=createHybridSpeech({device:{voices:()=>[],cancel(){},speak(t,p,done){events.push(['parent-native',t]);done('ended')}},enhanced:{ready:()=>true,cancel(){},speak(t,p){events.push(['enhanced',p.enhancedVoice,t]);return new Promise(r=>pending=r)}}});
  const child={NarbePlatform:{speech:{getVoices:()=>[{name:'English',lang:'en-GB'}],onVoicesChanged(){},cancel(){},speak(t){events.push(['child-native',t]);return {started:Promise.resolve(true),finished:Promise.resolve({reason:'end',started:true}),cancel(){}}}},settings:{open:({onChange})=>{settingsCallback=onChange;return {readCached:()=>({ttsEnabled:true,rate:1,pitch:1,volume:1}),save:p=>p}}}}};
  const bridge=createGameSpeechBridge({speech,preferences:()=>prefs,authorize:c=>c===child});
  child.parent={SwitchHubSpeech:{version:1,speak:bridge.speak,cancel:bridge.cancel}};
  vm.runInNewContext(source,{window:child,console,setTimeout,clearTimeout});
  const voice=child.NarbeVoiceManager;
  const options=repo==='deadsignal'?{completeUtterance:true}:{};
  let t=voice.speak('Select profile.',options);await Promise.resolve();assert.deepEqual(events.at(-1),['enhanced','otis','Select profile.']);pending('played');assert.equal((await t.finished).reason,'end');
  prefs=preferences({enhancedSpeech:true,enhancedVoice:'edith'});
  t=voice.speak('Back',options);await Promise.resolve();assert.deepEqual(events.at(-1),['enhanced','edith','Back']);const stale=pending;bridge.reset();assert.equal((await t.finished).reason,'cancelled');stale('played');
  prefs=preferences({enhancedSpeech:true,pitch:.75});t=voice.speak('Back',options);assert.equal((await t.finished).reason,'end');assert.deepEqual(events.at(-1),['parent-native','Back']);
  prefs=preferences({enhancedSpeech:false});assert.equal((await voice.speak('Back',options).finished).reason,'end');assert.deepEqual(events.at(-1),['child-native','Back']);
  prefs=preferences({enhancedSpeech:true});settingsCallback({ttsEnabled:false,rate:1,pitch:1,volume:1});const count=events.length;assert.equal((await voice.speak('Back',options).finished).reason,'disabled');assert.equal(events.length,count);
  await voice.speak('I need help',{force:true}).finished;assert.deepEqual(events.at(-1),['child-native','I need help']);
  voice.cancel();
 });
}

test('enhanced profiles cannot disable speech-aware scanning, including old saved preferences',()=>{assert.equal(preferences({}).waitForSpeech,true);assert.equal(preferences({waitForSpeech:false}).waitForSpeech,false);assert.equal(preferences({enhancedSpeech:true,waitForSpeech:false}).waitForSpeech,true)});
