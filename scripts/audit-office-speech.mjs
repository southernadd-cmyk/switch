import {readFile,writeFile} from 'node:fs/promises';
import {narrationTokens} from '../experiments/pico/frontend.mjs';
import assert from 'node:assert/strict';
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const corpus=await read('hub-audit/office-speech-corpus.json');
const assets=await Promise.all(['lexicon','vocab','labels'].map(n=>read('pico-frontend/'+n+'.json')));
const groups={};
for(const row of corpus.rows){
 const group=groups[row.category]??={count:0,supported:0,unresolvedTemplates:0,failures:[]};
 group.count++;
 // A fixed test substitution is not evidence of every possible runtime value.
 const slots=[...row.text.matchAll(/\{([^{}]+)\}/g)].map(m=>m[1]);
 const sample=row.text.replace(/\{A\}/g,'Alex').replace(/\{D\}/g,'Morgan').replace(/\{part\}/g,'shoulder');
 if(/\{[^{}]+\}/.test(sample)){group.unresolvedTemplates++;group.failures.push({...row,reason:'Unresolved template slots',slots});continue}
 try{narrationTokens(sample,...assets);group.supported++}catch(e){group.failures.push({...row,sample,reason:e.message})}
}
assert.ok(groups['move-template']?.count>0&&groups['singles-commentary']?.count>0&&groups['tag-commentary']?.count>0);
for(const [category,g] of Object.entries(groups))console.log('Office speech '+category+': '+JSON.stringify({count:g.count,supported:g.supported,unresolvedTemplates:g.unresolvedTemplates,failures:g.failures.slice(0,8)}));
console.log('Office simulated move coverage: '+JSON.stringify({rosterCount:corpus.rosterCount,participants:corpus.participants.length,graphNodes:corpus.graphNodes,observedMoveIds:corpus.observedMoveIds.length,observedTagEventIds:corpus.observedTagEventIds}));
await writeFile('hub-audit/office-speech-coverage.json',JSON.stringify({scope:corpus.scope,rosterCount:corpus.rosterCount,participants:corpus.participants,graphNodes:corpus.graphNodes,observedMoveIds:corpus.observedMoveIds,observedTagEventIds:corpus.observedTagEventIds,groups},null,2));
