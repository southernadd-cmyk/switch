import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {tokenize} from '../experiments/pico/frontend.mjs';
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const inventory=await read('hub-audit/game-speech-source-inventory.json');
const assets=await Promise.all(['lexicon','vocab','labels'].map(n=>read('pico-frontend/'+n+'.json')));
function check(text){
 try{return {pass:true,tokens:tokenize(text,...assets).length}}
 catch(e){return {pass:false,reason:e.message}}
}
const reports=[];
for(const game of inventory){
 const entries=game.records.flatMap(f=>f.entries.map(e=>({...e,path:f.path})));
 const staticCalls=entries.filter(e=>e.kind==='static-call').map(e=>({...e,...check(e.text)}));
 const resolved=entries.filter(e=>e.kind==='resolved-call'||e.kind==='markup-speech').map(e=>({...e,...check(e.text)}));
 const templates=entries.filter(e=>e.kind==='template-call').map(e=>({...e,samples:[0,1,7,99,1000,'Merlin','Pat Rookwood'].map(value=>{
  const text=e.parts.join(String(value));
  return {value,text,...check(text)};
 })}));
 const unresolved=entries.filter(e=>e.kind==='unresolved-call');
 const candidates=[...new Set(entries.filter(e=>e.kind==='authored-candidate').map(e=>e.text))].map(text=>({text,...check(text)}));
 const candidateTemplates=entries.filter(e=>e.kind==='template-candidate');
 const parseErrors=game.records.flatMap(f=>f.parseErrors.map(e=>({...e,path:f.path})));
 const unprocessed=game.records.filter(f=>f.unprocessed).map(f=>({path:f.path,reason:f.unprocessed}));
 const summary={files:game.files,staticCalls:staticCalls.length,staticSupported:staticCalls.filter(e=>e.pass).length,templateCalls:templates.length,templateSamples:templates.reduce((n,e)=>n+e.samples.length,0),templateSamplesSupported:templates.reduce((n,e)=>n+e.samples.filter(s=>s.pass).length,0),resolvedCalls:resolved.length,resolvedSupported:resolved.filter(e=>e.pass).length,unresolvedCalls:unresolved.length,unprocessedContent:entries.filter(e=>e.kind==='unprocessed-content').length,authoredCandidates:candidates.length,authoredCandidatesSupported:candidates.filter(e=>e.pass).length,candidateTemplates:candidateTemplates.length,parseErrors:parseErrors.length,unprocessedFiles:unprocessed.length};
 reports.push({game:game.game,revision:game.revision,summary,excluded:game.excluded,staticCalls,resolved,templates,unresolved,candidates,candidateTemplates,parseErrors,unprocessed});
 console.log('Source speech audit '+game.game+': '+JSON.stringify(summary));
}
await writeFile('hub-audit/game-speech-source-coverage.json',JSON.stringify({scope:'Heuristic speech call names and authored string candidates from parsed JS/TS/JSON/HTML; not complete reachability, dynamic value coverage or acoustic validation. Template samples substitute the same representative value into all slots and may be impossible at runtime.',reports},null,2));
assert.equal(reports.length,5);
assert.ok(reports.every(r=>r.summary.files>0&&r.summary.authoredCandidates>0),'Missing source inventory');
assert.ok(reports.some(r=>r.summary.staticCalls>0),'No speech call sites discovered');
// Report gaps rather than silently counting unknown expressions as passed.
// Subsequent stages resolve call graph and data provenance before gating.
