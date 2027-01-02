import test from 'node:test';import assert from 'node:assert/strict';import {defaults} from '../core.js';import {handleMessage,scanState,voiceState,displayState,messages,SCAN} from '../protocol.js';
const frame={},origin='https://southernadd-cmyk.github.io',event=data=>({source:frame,origin,data}),handle=data=>handleMessage(event(data),frame,origin,defaults);
test('scan request uses upstream field names and indices',()=>{const r=handle({type:'narbe-scan-settings-request'}).reply;assert.equal(r.type,'narbe-scan-settings-changed');assert.equal(r.settings.scanSpeedIndex,1);assert.equal(r.settings.inputSensitivity,50);assert.equal(r.settings.spaceBrake,false)});
test('games hear about a Pause switch only when there are two switches',()=>{const brake=p=>scanState({...defaults,...p}).spaceBrake;assert.equal(brake({autoInput:'single',spaceBrake:true}),false);assert.equal(brake({autoInput:'dual',spaceBrake:true}),true);assert.equal(brake({autoInput:'dual',spaceBrake:false}),false)});
test('voice request and initial push',()=>{assert.deepEqual(handle({type:'narbe-voice-settings-request'}).reply.settings,voiceState(defaults));assert.equal(messages(defaults).length,3)});
test('both upstream exit actions close game',()=>{for(const action of ['closeApp','focusBackButton'])assert.equal(handle({action}).exit,true)});
test('reject foreign frames and origins',()=>{for(const patch of [{source:{}},{origin:'https://evil.example'}])assert.equal(handleMessage({...event({action:'closeApp'}),...patch},frame,origin,defaults),null)});
test('scan changes validate and cannot alter voice',()=>{const p=handle({type:'narbe-scan-settings-changed',settings:{scanSpeedIndex:3,spaceBrake:false,ttsEnabled:false}}).prefs;assert.equal(p.scanInterval,4000);assert.equal(p.spaceBrake,false);assert.equal(p.ttsEnabled,true)});
test('voice changes cannot alter scan and reject malformed fields',()=>{const p=handle({type:'narbe-voice-settings-changed',settings:{ttsEnabled:false,rate:999,autoScan:false}}).prefs;assert.equal(p.ttsEnabled,false);assert.equal(p.rate,1);assert.equal(p.autoScan,true)});
test('unknown messages ignored',()=>assert.equal(handle({type:'electronAPI:system:shutdown'}),null));

test('upstream parking modes and fifth scan speed round trip',()=>{const p=handle({type:'narbe-scan-settings-changed',settings:{scanSpeedIndex:4,parking:'chosen',loopsBeforeParking:3}}).prefs;assert.equal(p.scanInterval,5000);assert.equal(scanState(p).scanSpeedIndex,4);assert.equal(scanState(p).parking,'chosen');assert.equal(scanState(p).loopsBeforeParking,3);assert.equal(handle({type:'narbe-scan-settings-changed',settings:{parking:'auto'}}).prefs.parking,'auto')});

test('achievement signals require active declared achievement and trusted frame',()=>{
 const g={id:'taxi',achievements:[{id:'first-fare'}]};
 const e=event({type:'hub-achievement-unlocked',achievementId:'first-fare'});
 assert.deepEqual(handleMessage(e,frame,origin,defaults,g),{achievementId:'first-fare'});
 assert.equal(handleMessage(e,frame,origin,defaults),null);
 assert.equal(handleMessage({...e,source:{}},frame,origin,defaults,g),null);
 assert.equal(handleMessage({...e,origin:'https://other.example'},frame,origin,defaults,g),null);
 assert.equal(handleMessage(event({type:'hub-achievement-unlocked',achievementId:'unknown'}),frame,origin,defaults,g),null);
 assert.deepEqual(handleMessage(event({type:'hub-achievements-request'}),frame,origin,defaults,g),{achievementRequest:true});
});

test('progress messages require declared event and stable occurrence id',()=>{const g={id:'office',achievements:[{id:'ring-general',progress:{event:'match-complete',target:10}}]};const e=event({type:'hub-achievement-progress',eventId:'match-complete',occurrenceId:'match1'});assert.deepEqual(handleMessage(e,frame,origin,defaults,g),{progress:{eventId:'match-complete',occurrenceId:'match1'}});assert.equal(handleMessage({...e,source:{}},frame,origin,defaults,g),null);assert.equal(handleMessage(event({type:'hub-achievement-unlocked',achievementId:'ring-general'}),frame,origin,defaults,g),null)});

test('display settings are profile-specific, read-only and sent to trusted games',()=>{const p={...defaults,highContrast:true,largeText:true,reducedMotion:true,highlight:'pink'};const request=event({type:'switch-hub-display-settings-request'});const expected={highContrast:true,largeText:true,reducedMotion:true,highlight:'pink'};assert.deepEqual(displayState(p),expected);assert.deepEqual(messages(p)[2],{type:'switch-hub-display-settings-changed',settings:expected});assert.deepEqual(handleMessage(request,frame,origin,p),{reply:messages(p)[2]});assert.equal(handleMessage({...request,source:{}},frame,origin,p),null);assert.equal(handleMessage({...request,origin:'https://other.example'},frame,origin,p),null);assert.equal(handleMessage(event({type:'switch-hub-display-settings-changed',settings:{highContrast:false}}),frame,origin,p),null)});

test('a manual keyboard session cannot echo its temporary mode back into switch profiles',()=>{
 const saved={...defaults,autoInput:'dual',autoScan:true,spaceBrake:true,parking:'auto'};
 const play=data=>handleMessage(event(data),frame,origin,saved,{id:'test'},true);
 const temporary=play({type:SCAN+'-request'}).reply.settings;
 assert.deepEqual(temporary,{...scanState(saved),autoScan:false,spaceBrake:false,parking:'off'});
 assert.equal(play({type:SCAN+'-changed',settings:temporary}),null);
 const updated=play({type:SCAN+'-changed',settings:{...temporary,scanInterval:4000}}).prefs;
 assert.deepEqual(updated,{...saved,scanInterval:4000});
 assert.deepEqual(handleMessage(event({type:SCAN+'-request'}),frame,origin,saved).reply.settings,scanState(saved));
});
