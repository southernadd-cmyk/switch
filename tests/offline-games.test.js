import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {validateOfflineManifest,offlineFileUrl,offlinePaths,offlineSupported} from '../offline-games.js';
const digest=x=>createHash('sha256').update(x).digest('hex');
const records=[{path:'index.html',bytes:8,sha256:digest('12345678')},{path:'hub.config.json',bytes:2,sha256:digest('{}')},{path:'assets/first image.png',bytes:1,sha256:digest('x')}];
const make=(files=records,overrides={})=>{
 const sorted=files.map(({path,bytes,sha256})=>({path,bytes,sha256})).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
 return {schemaVersion:1,gameId:'broom',entry:'index.html',files,version:digest(JSON.stringify(sorted)),totalBytes:sorted.reduce((n,x)=>n+x.bytes,0),...overrides};
};
const validate=(x,id='broom')=>validateOfflineManifest(x,id,webcrypto.subtle);
test('offline manifest canonical version, exact file records and safe encoded paths',async()=>{
 const result=await validate(make());assert.deepEqual(result.files,make().files.toSorted((a,b)=>a.path<b.path?-1:1));
 assert.equal(offlineFileUrl('https://example.test/broom/','assets/first image.png'),'https://example.test/broom/assets/first%20image.png');
 assert.ok(offlineSupported('broom'));assert.ok(offlineSupported('headswap'));assert.ok(offlineSupported('swamp-gate'));assert.equal(offlineSupported('__proto__'),false);assert.equal(offlineSupported('taxi'),true);assert.equal(offlineSupported('deadsignal'),true);assert.equal(offlineSupported('clockwork-nightingale'),true);
});
test('the eleven latest release IDs retain exact scopes and reject aliases or mismatched game manifests',async()=>{
 for(const [id,path] of [['thornmoot','/thornmoot/'],['dr-gary-pringle','/afterstep-play/'],['merlin','/merlin/'],['unremembered','/scp/'],['deadsignal','/deadsignal/'],['ink-ember','/ink-ember-unity/'],['clockwork-nightingale','/clockwork-nightingale-playtest/'],['bass','/bass/'],['office','/wrestler/switch/'],['scrapzilla','/scrapzilla/'],['civ2','/civ2/']]){
  assert.equal(offlinePaths[id],path);
  const raw=make(records,{gameId:id});
  assert.equal((await validate(raw,id)).gameId,id);
  assert.equal(offlineFileUrl('https://example.test'+path,'index.html'),'https://example.test'+path+'index.html');
  await assert.rejects(()=>validate(raw,'broom'));
 }
 for(const id of ['Thornmoot','afterstep-play','drGaryPringle','Merlin','scp','dead-signal','ink-ember-unity','Unremembered','DeadSignal','Ink-Ember','dawn-chorus','DawnChorus','clockwork-nightingale-playtest','BASS','wrestler','the-office','Scrapzilla','Civ2','Civilization II','openciv2'])await assert.rejects(()=>validate(make(records,{gameId:id}),id));
});
test('offline manifests reject unknown ids, mismatched versions and sums, no missing entry or config',async()=>{
 for(const raw of [make(records,{gameId:'taxi'}),make(records,{totalBytes:999}),make(records,{version:'0'.repeat(64)}),make(records,{entry:'game.html'}),make(records.filter(x=>x.path!=='hub.config.json')),make(records.filter(x=>x.path!=='index.html')),make([...records,records[0]])])await assert.rejects(()=>validate(raw));
});
test('offline manifests reject traversal, escapes, private or excluded paths and excessive file sizes',async()=>{
 for(const path of ['../secret','a/../b','a//b','/absolute','http://example.com/x','a%2fb','a\\b','a?x','a#x','.private','assets/.hidden','tests/fixture.js','a/saves/data.json','a/secret.zip','offline-worker.js','offline-installed.json']){
  await assert.rejects(()=>validate(make([...records,{path,bytes:1,sha256:digest('x')}])),path);
 }
 for(const bytes of [-1,1.5,64*1024*1024+1])await assert.rejects(()=>validate(make([...records,{path:'assets/file',bytes,sha256:digest('x')}])));
});

import {createSpeechController,defaults} from '../core.js';
test('offline speech prefers declared local voice without changing selected network voice',()=>{
 const preferred={name:'Network voice',lang:'en-GB',localService:false},local={name:'Local voice',lang:'en-GB',localService:true};
 let online=false,spoken=[],done=[];
 const engine={getVoices:()=>[preferred,local],cancel(){},speak(u){spoken.push(u.voice);u.onstart();u.onend()}};
 const prefs={...defaults,ttsEnabled:true,voiceName:preferred.name};
 const controller=createSpeechController({engine,Utterance:class{},online:()=>online});
 controller.speak('Choose a game',prefs,reason=>done.push(reason));assert.deepEqual(spoken,[local]);assert.equal(prefs.voiceName,preferred.name);
 online=true;controller.speak('Choose a game',prefs,reason=>done.push(reason));assert.deepEqual(spoken,[local,preferred]);assert.deepEqual(done,['ended','ended']);
});
test('offline speech without declared local voices completes immediately and never calls network speech',()=>{
 let calls=0,done=[];
 const controller=createSpeechController({engine:{getVoices:()=>[{name:'Network',lang:'en',localService:false}],cancel(){},speak(){calls++}},Utterance:class{},online:()=>false});
 controller.speak('Help',{...defaults,ttsEnabled:true,waitForSpeech:true},reason=>done.push(reason));
 assert.deepEqual(done,['unavailable']);assert.equal(calls,0);assert.equal(controller.busy,false);
});
