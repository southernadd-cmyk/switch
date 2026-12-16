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
 const sample=row.text.replace(/\{A\}/g,'Alex').replace(/\{D\}/g,'Morgan').replace(/\{part\}/g,'shoulder').replace(/\{(speaker|client|W)\}/g,'Alex').replace(/\{(opponent|them|F)\}/g,'Morgan').replace(/\{(venue|VENUE)\}/g,'Town Hall').replace(/\{(move|finisher)\}/g,'side headlock').replace(/\{strength\}/g,'technical skill');
 if(/\{[^{}]+\}/.test(sample)){group.unresolvedTemplates++;group.failures.push({...row,reason:'Unresolved template slots',slots});continue}
 try{narrationTokens(sample,...assets);group.supported++}catch(e){group.failures.push({...row,sample,reason:e.message})}
}
assert.ok(groups['move-template']?.count>0&&groups['singles-commentary']?.count>0&&groups['tag-commentary']?.count>0);
for(const [category,g] of Object.entries(groups))console.log('Office speech '+category+': '+JSON.stringify({count:g.count,supported:g.supported,unresolvedTemplates:g.unresolvedTemplates,failures:g.failures.slice(0,8)}));
console.log('Office simulated move coverage: '+JSON.stringify({rosterCount:corpus.rosterCount,participants:corpus.participants.length,graphNodes:corpus.graphNodes,observedMoveIds:corpus.observedMoveIds.length,observedTagEventIds:corpus.observedTagEventIds}));
await writeFile('hub-audit/office-speech-coverage.json',JSON.stringify({scope:corpus.scope,rosterCount:corpus.rosterCount,participants:corpus.participants,graphNodes:corpus.graphNodes,observedMoveIds:corpus.observedMoveIds,observedTagEventIds:corpus.observedTagEventIds,groups},null,2));

// Keep the verified engine corpus as a regression gate, separate from heuristic source candidates.
assert.equal(corpus.participants.length,corpus.rosterCount,'Every roster participant must be sampled');
for(const [category,min] of Object.entries({'move-name':878,'move-template':1894,'roster-name':80,'roster-finisher':80,'singles-commentary':10000,'tag-commentary':8000})){
 const group=groups[category];
 assert.ok(group&&group.count>=min,'Office speech corpus shrank: '+category);
 assert.equal(group.supported,group.count,'Office speech regression: '+category+' '+JSON.stringify(group.failures.slice(0,5)));
}

// The verified authored dialogue corpus must remain supported as banks evolve.
for(const [category,min] of Object.entries({'promo-bank':8424,'backstage-room':1040,'backstage-promo':320})){
 const group=groups[category];
 assert.ok(group&&group.count>=min,'Office dialogue corpus shrank: '+category);
 assert.equal(group.unresolvedTemplates,0,'Unresolved Office dialogue template: '+category);
 assert.equal(group.supported,group.count,'Office dialogue speech regression: '+category+' '+JSON.stringify(group.failures.slice(0,5)));
}
