import test from 'node:test';
import assert from 'node:assert/strict';
import { publishedGameplayGames, checkpoints, conditions, summarize, validateReport, captureRenderedGameplay, measureGameplay } from '../scripts/gameplay-visual-probe.mjs';

import { games } from '../core.js';
test('every current public game has explicit gameplay checkpoints',()=>{
 const expected=[...games.map(g=>g.id),...Object.keys(publishedGameplayGames)].sort();
 assert.deepEqual(Object.keys(checkpoints).sort(),expected);
 assert.equal(expected.length,15);
 assert.equal(Object.values(checkpoints).flat().length*conditions.length,336);
 for(const list of Object.values(checkpoints))assert.ok(list.length>=3&&new Set(list).size===list.length);
});
const control=(overrides={})=>({rect:[10,10,28,28],outside:false,fullyOutside:false,hitSamples:5,testedSamples:5,clippedLabel:false,...overrides});
const observed=(overrides={})=>({controls:[control()],viewport:[640,360],document:[640,360],frameVisible:true,
 focus:control(),forcedColours:false,bodyStyle:{fontSize:'16px',lineHeight:'24px',letterSpacing:'1.92px',wordSpacing:'2.56px'},enlargedElements:1,enlargedVerified:1,...overrides});
test('target, clipping and hit-test candidates remain separate from geometry visibility',()=>{
 const sample=observed({viewport:[320,240],document:[400,500],controls:[
  control({rect:[0,0,23.9,30]}),
  control({outside:true,fullyOutside:true,hitSamples:0,testedSamples:0}),
  control({hitSamples:0,clippedLabel:true}),
  control({rect:[0,0,24,24]})],focus:control({hitSamples:0})});
 assert.deepEqual(summarize(sample),{controls:4,frameUnavailable:false,below24:1,outsideViewport:1,fullyOutsideViewport:1,noVisibleHit:1,
  clippedLabel:1,horizontalOverflow:true,verticalOverflow:true,missingFocus:false,focusNoVisibleHit:true,enlargementNotApplied:false});
});
test('hidden frame and missing focus are explicit review candidates',()=>{
 assert.equal(summarize(observed({viewport:[0,0],frameVisible:false,controls:[],focus:null})).frameUnavailable,true);
 assert.equal(summarize(observed({focus:null})).missingFocus,true);
});
function fixture(){
 const game='taxi';
 return {game,checkpoints:checkpoints[game],conditions,samples:checkpoints[game].flatMap(checkpoint=>conditions.map(condition=>{
  const data=observed({forcedColours:condition==='forced-colours'});
  return {checkpoint,condition,observed:data,summary:summarize(data),screenshot:'fixture.png'};
 }))};
}
test('report coverage rejects missing, duplicate, empty desktop and unapplied probes',()=>{
 assert.doesNotThrow(()=>validateReport(fixture(),'taxi'));
 const missing=fixture();missing.samples.pop();assert.throws(()=>validateReport(missing,'taxi'),/incomplete sample count/);
 const duplicate=fixture();duplicate.samples[0]=duplicate.samples[1];assert.throws(()=>validateReport(duplicate,'taxi'),/duplicated sample/);
 const empty=fixture();empty.samples[0].observed.controls=[];empty.samples[0].summary=summarize(empty.samples[0].observed);
 assert.throws(()=>validateReport(empty,'taxi'),/empty desktop/);
 const forced=fixture();forced.samples.find(s=>s.condition==='forced-colours').observed.forcedColours=false;
 assert.throws(()=>validateReport(forced,'taxi'),/forced colours was not applied/);
 const text=fixture();const row=text.samples.find(s=>s.condition==='text-200-proxy');row.observed.enlargedVerified=0;row.summary=summarize(row.observed);
 assert.throws(()=>validateReport(text,'taxi'),/enlarged text probe not applied/);
 const control=fixture();const c=control.samples.find(s=>s.condition==='text-200-proxy');c.observed.enlargedControlTargets=2;c.observed.enlargedControlVerified=0;
 assert.throws(()=>validateReport(control,'taxi'),/no control text enlarged/);
 assert.equal(summarize(observed({enlargedRequested:2,enlargedElements:1,enlargedVerified:1})).enlargementNotApplied,true);
});

test('visual evidence inventories computed styles after screenshot compositor barrier',async()=>{
 const order=[];
 const page={screenshot:async opts=>{assert.equal(opts.path,'fixture.png');order.push('render')}};
 const frame={evaluate:async fn=>{assert.equal(fn,measureGameplay);order.push('measure');return observed()}};
 assert.deepEqual(await captureRenderedGameplay(page,frame,'fixture.png'),observed());
 assert.deepEqual(order,['render','measure']);
});
