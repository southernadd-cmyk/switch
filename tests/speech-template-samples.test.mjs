import test from 'node:test';
import assert from 'node:assert/strict';
import {pools,templateSamples} from '../scripts/speech-template-samples.mjs';
test('extracts unique name and dialogue candidates from structured source',()=>{
 const p=pools([{kind:'value-pool',text:'managerNames',values:['Pat','Marty','Pat']},{kind:'data-field',field:'dialogue',text:'Welcome aboard'},{kind:'authored-candidate',key:'root.crew[0].name',text:'Ravi'}]);
 assert.deepEqual(p.names,['Marty','Pat','Ravi']);
 assert.deepEqual(p.dialogue,['Welcome aboard']);
});
test('samples distinct numeric and name slots without mixing domains',()=>{
 const r=templateSamples({parts:['Round ',' for ',''],expressions:['round','managerName']},{names:['Pat','Ravi'],dialogue:[]});
 assert.equal(r.unresolved,false);
 assert.ok(r.samples.some(x=>x.text==='Round 9999 for Ravi'));
 assert.ok(r.samples.every(x=>/^Round [0-9]+ for (Pat|Ravi)$/.test(x.text)));
});
test('unknown slots are not counted as supported utterances',()=>{
 const r=templateSamples({parts:['Value ',''],expressions:['unknown']},{names:[],dialogue:[]});
 assert.equal(r.unresolved,true);assert.deepEqual(r.samples,[]);
});

test('status and body slots use authored candidates without claiming reachability',()=>{
 const r=templateSamples({parts:['Final bell. ',' ',''],expressions:['status','d.body']},{names:[],dialogue:['Match ended','Ready']});
 assert.equal(r.unresolved,false);assert.ok(r.samples.some(s=>s.text==='Final bell. Match ended Ready'));
 assert.ok(r.slots.every(s=>s.kind==='source-dialogue-candidate'));
});
