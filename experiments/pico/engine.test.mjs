import test from 'node:test';
import assert from 'node:assert/strict';
import {createEngine} from './engine.mjs';
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
test('coalesce model initialization',async()=>{let n=0;const e=createEngine({load:async()=>{n++;return {}},stop(){}});await Promise.all([e.ready(),e.ready()]);assert.equal(n,1)});
test('cancel during inference suppresses stale audio',async()=>{const start=deferred(),end=deferred();let played=0;const e=createEngine({load:async()=>({synthesize:async()=>{start.resolve();await end.promise;return [1]}}),play(){played++},stop(){},fallback(){throw Error('unexpected fallback')}});const p=e.speak('one','edith');await start.promise;e.cancel();end.resolve();assert.equal(await p,'cancelled');assert.equal(played,0)});
test('newest speech replaces old speech',async()=>{const start=deferred(),end=deferred(),played=[];const e=createEngine({load:async()=>({synthesize:async t=>{if(t==='one'){start.resolve();await end.promise}return t}}),play:t=>played.push(t),stop(){},fallback(){}});const a=e.speak('one','edith');await start.promise;const b=e.speak('two','edith');end.resolve();assert.equal(await a,'cancelled');assert.equal(await b,'played');assert.deepEqual(played,['two'])});
test('load failure falls back and retries on next request',async()=>{let n=0,falls=0;const e=createEngine({load:async()=>{if(++n===1)throw Error('offline');return {synthesize:async()=>[1]}},play(){},stop(){},fallback(){falls++}});assert.equal(await e.speak('one','edith'),'fallback');assert.equal(await e.speak('two','edith'),'played');assert.equal(falls,1);assert.equal(n,2)});

test('cancellation signal reaches multi-chunk synthesis and suppresses playback',async()=>{
 const started=deferred(),finish=deferred();let played=0,falls=0;
 const e=createEngine({load:async()=>({synthesize:async(_t,_v,{isCancelled})=>{started.resolve();await finish.promise;assert.equal(isCancelled(),true);throw Error('Cancelled')}}),play(){played++},stop(){},fallback(){falls++}});
 const p=e.speak('long narration','edith');await started.promise;e.cancel();finish.resolve();assert.equal(await p,'cancelled');assert.equal(played,0);assert.equal(falls,0);
});
