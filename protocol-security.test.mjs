import test from 'node:test';
import assert from 'node:assert/strict';
import {preferences,profileSaveKeys,profileLaunchUrl} from '../core.js';
import {handleMessage,SCAN,VOICE,messages} from '../protocol.js';
const frame={},origin='https://southernadd-cmyk.github.io';
const player=preferences({autoScan:false,scanInterval:5000,ttsEnabled:true,rate:1.5,voiceName:'My voice',pitch:.75,volume:.5,waitForSpeech:true});
const game={id:'taxi',path:'/taxi/',achievements:[{id:'one'},{id:'many',progress:{event:'trip',target:3}}]};
const send=(data,overrides={})=>handleMessage({source:frame,origin,data,...overrides},frame,origin,player,game);
test('only active iframe and exact origin can change settings or exit',()=>{
 for(const data of [{type:VOICE+'-changed',settings:{rate:2}},{action:'closeApp'},{type:SCAN+'-request'},{type:'hub-achievement-unlocked',achievementId:'one'}]){
  assert.equal(send(data,{source:{}}),null);
  assert.equal(send(data,{origin:'https://example.com'}),null);
 }
 assert.deepEqual(send({action:'focusBackButton'}),{exit:true});
 assert.deepEqual(send({type:SCAN+'-request'}),{reply:messages(player)[0]});
});
test('malformed settings do not reset existing accessibility preferences',()=>{
 assert.equal(send({type:VOICE+'-changed',settings:{rate:'2',volume:99,voiceName:{},ttsEnabled:'false',pitch:null,voiceIndex:-1}}),null);
 assert.equal(send({type:SCAN+'-changed',settings:{autoScan:'true',scanInterval:100,parking:'invalid',inputSensitivity:0}}),null);
 const result=send({type:VOICE+'-changed',settings:{rate:1.25,volume:9,enhancedSpeech:true,unknown:'ignore'}});
 assert.deepEqual(result.prefs,{...player,rate:1.25});
 assert.equal(send({type:VOICE+'-changed',settings:{rate:1.5}}),null);
 assert.equal(send({type:VOICE+'-changed',settings:[]}),null);
 assert.equal(send({type:VOICE+'-changed',settings:{}}),null);
});
test('legacy scan index and voice name updates retain compatibility',()=>{
 assert.equal(send({type:SCAN+'-changed',settings:{scanSpeedIndex:2}}).prefs.scanInterval,3000);
 assert.equal(send({type:VOICE+'-changed',settings:{voiceName:null}}).prefs.voiceName,null);
 const enhanced=preferences({...player,enhancedSpeech:true});
 const event={source:frame,origin,data:{type:SCAN+'-changed',settings:{waitForSpeech:false,scanInterval:1000}}};
 const result=handleMessage(event,frame,origin,enhanced,game);
 assert.equal(result.prefs.waitForSpeech,true);
 assert.equal(result.prefs.scanInterval,1000);
});
test('achievement messages cannot target unknown or counter-based awards directly',()=>{
 assert.equal(send({type:'hub-achievement-unlocked',achievementId:'many'}),null);
 assert.equal(send({type:'hub-achievement-unlocked',achievementId:'unknown'}),null);
 assert.deepEqual(send({type:'hub-achievement-unlocked',achievementId:'one'}),{achievementId:'one'});
 assert.equal(send({type:'hub-achievement-progress',eventId:'trip',occurrenceId:'x'.repeat(121)}),null);
 assert.equal(send({type:'hub-achievement-progress',eventId:'unknown',occurrenceId:'one'}),null);
});
test('profile deletion only enumerates exact player namespace',()=>{
 const id='a'.repeat(32),other='b'.repeat(32);
 const keys=['switch-hub-v1','narbe-voice-settings','taxi-save','switch-hub-save-v1:'+id+':taxi:record','switch-hub-save-v1:'+other+':taxi:record','switch-hub-save-v1:'+id+'extra:taxi:record'];
 const storage={length:keys.length,key:i=>keys[i]};
 assert.deepEqual(profileSaveKeys(storage,id),[keys[3]]);
 assert.throws(()=>profileSaveKeys(storage,''));
 assert.equal(new URL(profileLaunchUrl({...game,profileSaves:1},origin,id)).searchParams.get('hubProfile'),id);
 assert.equal(new URL(profileLaunchUrl(game,origin,id)).searchParams.has('hubProfile'),false);
});
