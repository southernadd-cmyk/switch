import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {pools,templateSamples} from './speech-template-samples.mjs';
import {narrationTokens} from '../experiments/pico/frontend.mjs';
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const inventory=await read('hub-audit/game-speech-source-inventory.json');
const assets=await Promise.all(['lexicon','vocab','labels'].map(n=>read('pico-frontend/'+n+'.json')));
function check(text){
 try{const chunks=narrationTokens(text,...assets);return {pass:true,tokens:chunks.reduce((n,c)=>n+c.length,0),chunks:chunks.length}}
 catch(e){return {pass:false,reason:e.message}}
}
const reports=[];
for(const game of inventory){
 const entries=game.records.flatMap(f=>f.entries.map(e=>({...e,path:f.path})));
 const staticCalls=entries.filter(e=>e.kind==='static-call').map(e=>({...e,...check(e.text)}));
 const resolved=entries.filter(e=>e.kind==='resolved-call'||e.kind==='markup-speech').map(e=>({...e,...check(e.text)}));
 const domains=pools(entries);
 const names=domains.names.map(text=>({text,...check(text)}));
 const dialogue=domains.dialogue.map(text=>({text,...check(text)}));
 const templates=entries.filter(e=>e.kind==='template-call').map(e=>{
  const sampled=templateSamples(e,domains);
  return {...e,...sampled,samples:sampled.samples.map(s=>({...s,...check(s.text)}))};
 });
 const unresolved=entries.filter(e=>e.kind==='unresolved-call');
 const candidates=[...new Set(entries.filter(e=>e.kind==='authored-candidate').map(e=>e.text))].map(text=>({text,...check(text)}));
 const candidateTemplates=entries.filter(e=>e.kind==='template-candidate');
 const parseErrors=game.records.flatMap(f=>f.parseErrors.map(e=>({...e,path:f.path})));
 const unprocessed=game.records.filter(f=>f.unprocessed).map(f=>({path:f.path,reason:f.unprocessed}));
 const summary={files:game.files,staticCalls:staticCalls.length,staticSupported:staticCalls.filter(e=>e.pass).length,templateCalls:templates.length,templateSamples:templates.reduce((n,e)=>n+e.samples.length,0),templateSamplesSupported:templates.reduce((n,e)=>n+e.samples.filter(s=>s.pass).length,0),resolvedCalls:resolved.length,resolvedSupported:resolved.filter(e=>e.pass).length,unresolvedCalls:unresolved.length,nameCandidates:names.length,nameCandidatesSupported:names.filter(e=>e.pass).length,dialogueCandidates:dialogue.length,dialogueCandidatesSupported:dialogue.filter(e=>e.pass).length,templatesWithUnknownSlots:templates.filter(e=>e.unresolved).length,truncatedTemplates:templates.filter(e=>e.truncated).length,unprocessedContent:entries.filter(e=>e.kind==='unprocessed-content').length,authoredCandidates:candidates.length,authoredCandidatesSupported:candidates.filter(e=>e.pass).length,candidateTemplates:candidateTemplates.length,parseErrors:parseErrors.length,unprocessedFiles:unprocessed.length};
 reports.push({game:game.game,revision:game.revision,summary,excluded:game.excluded,staticCalls,resolved,templates,unresolved,names,dialogue,candidates,candidateTemplates,parseErrors,unprocessed});
 console.log('Source speech audit '+game.game+': '+JSON.stringify(summary));
 console.log('Source speech chunked '+game.game+': '+JSON.stringify([...staticCalls,...resolved,...dialogue,...templates.flatMap(t=>t.samples)].filter(r=>r.chunks>1).map(r=>({text:r.text.slice(0,120),chunks:r.chunks,path:r.path,line:r.line})).slice(0,20)));
 console.log('Source speech unresolved '+game.game+': '+JSON.stringify(unresolved.slice(0,12)));
 for(const [category,rows] of Object.entries({staticCalls,resolved,names,dialogue,templateSamples:templates.flatMap(t=>t.samples)})){
  const failures=rows.filter(r=>!r.pass),reasons={};
  for(const r of failures){
   const kind=(r.reason||'Unknown').split(':')[0];
   reasons[kind]=(reasons[kind]||0)+1;
  }
  console.log('Source speech gaps '+game.game+' '+category+': '+JSON.stringify({reasons,examples:failures.slice(0,8).map(r=>({text:r.text.slice(0,240),reason:r.reason,path:r.path,line:r.line}))}));
 }
}
await writeFile('hub-audit/game-speech-source-coverage.json',JSON.stringify({scope:'Heuristic speech call names and authored string candidates from parsed JS/TS/JSON/HTML; not complete reachability, dynamic value coverage or acoustic validation. Name and dialogue pools are heuristic source candidates; slot-specific samples are bounded and may not be reachable. Unknown slots remain unresolved.',reports},null,2));
assert.equal(reports.length,5);
assert.ok(reports.every(r=>r.summary.files>0&&r.summary.authoredCandidates>0),'Missing source inventory');
assert.ok(reports.some(r=>r.summary.staticCalls>0),'No speech call sites discovered');
// Report gaps rather than silently counting unknown expressions as passed.
// Subsequent stages resolve call graph and data provenance before gating.

// Validate every generated identity, not just the random one seen in gameplay.
const identities=await read('hub-audit/office-identity-values.json');
const identityResults=identities.map(text=>({text,...check(text)}));
await writeFile('hub-audit/office-identity-coverage.json',JSON.stringify(identityResults,null,2));
console.log('Office identity coverage: '+JSON.stringify({total:identities.length,supported:identityResults.filter(r=>r.pass).length,unsupported:identityResults.filter(r=>!r.pass)}));
assert.ok(identities.length>0,'Missing generated identity values');
assert.ok(identityResults.every(r=>r.pass),'Unsupported Office identity: '+JSON.stringify(identityResults.filter(r=>!r.pass)));
