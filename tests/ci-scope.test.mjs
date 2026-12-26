import test from 'node:test';import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {blocked,scope} from '../scripts/ci-scope.mjs';
import {games} from '../core.js';
import {publishedGameplayGames} from '../scripts/gameplay-visual-probe.mjs';
const pick=files=>{const {heavy,games,voice}=scope(files);return [heavy,games,voice]};
test('small changes run only the checks they can affect',()=>{
 assert.deepEqual(pick(['docs/MANIFEST.md','tests/core.test.js','speech.test.js']),[false,'none','none']);
 assert.deepEqual(pick(['style.css']),[true,'one','quick']);
 assert.deepEqual(pick(['style.css','docs/MANIFEST.md']),[true,'one','quick']);
 assert.deepEqual(pick(['style.css','app.js','index.html','scripts/audit-hub.mjs']),[true,'one','quick']);
 for(const file of ['core.js','protocol.js','catalogue.js','scripts/audit-integration.mjs','scripts/audit-merlin-keyboard.mjs'])
  assert.deepEqual(pick(['app.js',file]),[true,'all','quick'],file);
});
test('voice, workflow, unlisted and unknown changes run everything',()=>{
 for(const file of ['experiments/pico/frontend.mjs','requirements-voice.txt','.github/workflows/ci.yml','package-lock.json','scripts/audit-enhanced-labels.mjs','scripts/ci-scope.mjs','scripts/capture-previews.mjs','new-file.js'])
  assert.deepEqual(pick(['style.css',file]),[true,'all','full'],file);
 assert.deepEqual(pick(null),[true,'all','full']);
 assert.deepEqual(pick([]),[true,'all','full']);
});
test('a full run plays every built-in game with both live checks',()=>{
 const live=scope(null).live,ids=games.map(g=>g.id).sort();
 assert.deepEqual(live.map(l=>l.integration).filter(Boolean).sort(),ids);
 assert.deepEqual(live.map(l=>l.keyboard).filter(Boolean).sort(),ids);
 assert.deepEqual(live.map(l=>l.gameplay).filter(Boolean).sort(),Object.keys(publishedGameplayGames).sort());
 assert.equal(scope(['scripts/audit-published-gameplay.mjs']).games,'all');
 const scripts=readdirSync(new URL('../scripts/',import.meta.url));
 for(const id of ids)assert.ok(scripts.includes('audit-'+id+'-keyboard.mjs'),id);
 assert.deepEqual(scope(['style.css']).live.map(l=>l.name),['Pipes']);
});
test('merging is blocked unless every chosen check passed',()=>{
 const run=({heavy='true',planned='quick',found='quick',...results}={})=>blocked(Object.fromEntries(['test','site','screens','hub','live','voice'].map(job=>[job,{result:results[job]??'success',outputs:job==='test'?{heavy,voice:planned}:job==='screens'&&found?{voice:found}:{}}])));
 const none={site:'skipped',screens:'skipped',hub:'skipped',live:'skipped',voice:'skipped',found:''};
 for(const allowed of [{voice:'skipped'},{planned:'full'},{found:'full'},{heavy:'false',planned:'none',...none}])assert.equal(run(allowed),'',JSON.stringify(allowed));
 for(const result of ['failure','cancelled','skipped']){
  for(const job of ['test','site','screens','hub','live'])assert.ok(run({voice:'skipped',[job]:result}),job+' '+result);
  assert.ok(run({planned:'full',voice:result}),result);assert.ok(run({found:'full',voice:result}),result);
 }
 assert.ok(run({found:'',voice:'skipped'}));assert.ok(run({heavy:'',...none}));assert.ok(run({heavy:'false',...none,test:'failure'}));
});
