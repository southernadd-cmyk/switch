import {readFile,writeFile} from 'node:fs/promises';
import {tokenize} from '../experiments/pico/frontend.mjs';
import assert from 'node:assert/strict';
import {descriptionUtterances} from './game-description-speech.mjs';
import {carersUtterances} from '../carers.js';
const load=async name=>JSON.parse(await readFile('pico-frontend/'+name+'.json','utf8'));
const [lex,vocab,labels]=await Promise.all(['lexicon','vocab','labels'].map(load));
const audit=JSON.parse(await readFile('hub-audit/accessibility-report.json','utf8'));
const texts=new Set(audit.results.flatMap(r=>r.layout?.speechLabels||[]));
for(const text of ['Recently played','Test and calibrate switches','Switch practice. With one switch, wait for the highlight and press your switch to choose. With two switches, Next moves and Select chooses.'])texts.add(text);
const descriptions=descriptionUtterances();
assert.ok(descriptions.length>=10,'Incomplete description coverage');
for(const text of [...descriptions,...carersUtterances()])texts.add(text);
for(const text of JSON.parse(await readFile('experiments/pico/game-speech-fixtures.json','utf8')))texts.add(text);
// Labels written directly in app.js that no audited screen happens to show (as in build_frontend.py).
for(const [,,text] of (await readFile('app.js','utf8')).matchAll(/\b(?:button\(\w+,|say(?:Label)?\(|add\(|nav\(\s*['"][^'"]+['"],)\s*(['"])(.*?)\1/g))if(/^[A-Za-z][A-Za-z ,.!?:-]*$/.test(text)&&text.length<120)texts.add(text);
const results=[...texts].sort().map(text=>{try{return {text,tokens:tokenize(text,lex,vocab,labels).length,pass:true}}catch(e){return {text,pass:false,reason:e.message}}});
await writeFile('hub-audit/enhanced-speech-coverage.json',JSON.stringify({scope:'Actual audited hub screen labels, calibration narration and all bundled game description chunks; token coverage, not acoustic playback',results},null,2));
console.log(JSON.stringify({total:results.length,passed:results.filter(r=>r.pass).length,failures:results.filter(r=>!r.pass)},null,2));
assert.ok(texts.size>=40,'Incomplete label collection');
// Every rendered label in the audited configuration must be supported.
assert.deepEqual(results.filter(r=>!r.pass),[],'Enhanced speech coverage regression');
const required=['Select profile','Achievements','Accessibility settings','About','Play Switch Cab','The Office','Switch Cab','Dead Signal','Oh No, Pipes!','Merlin','Recently played','Test and calibrate switches','Switch practice. With one switch, wait for the highlight and press your switch to choose. With two switches, Next moves and Select chooses.'];
for(const t of required)assert.ok(tokenize(t,lex,vocab,labels).length>2,t);
