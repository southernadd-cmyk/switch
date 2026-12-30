import test from 'node:test';import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {blocked,LISTING,newGames,scope} from '../scripts/ci-scope.mjs';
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
test('listing a new game plays only that game and one other',()=>{
 const base=Object.fromEntries(LISTING.map(f=>[f,readFileSync(new URL('../'+f,import.meta.url),'utf8').replaceAll('\r\n','\n')]));
 const edit=(files,file,from,to)=>{assert.ok(files[file].includes(from),from);return {...files,[file]:files[file].replace(from,()=>to)}};
 const [core,catalogue,probe,journey]=LISTING,ids=[...Object.keys(publishedGameplayGames),'new-game'];
 let after=edit(base,core,"\n 'ink-ember':[\n","\n 'new-game':[\n  'It’s new: [a, b], {c}.',\n  \"Don't rush.\"\n ],\n 'ink-ember':[\n");
 after=edit(after,core,"'ink-ember':['Board game']","'ink-ember':['Board game'],'new-game':['Puzzle','Story']");
 after=edit(after,catalogue,"\n];\n/**\n * Games being tested",",\n {id:'new-game',title:'New Game',description:'A game',symbol:'🎲',path:'/new-game/',manifest:'/new-game/hub.config.json',launchQuery:{switch:'1'},discovered:true}\n];\n/**\n * Games being tested");
 after=edit(after,probe,"\n});\nexport const checkpoints",",'new-game':'/new-game/'\n});\nexport const checkpoints");
 after=edit(after,probe,"\n});\nexport const conditions",",\n 'new-game':['title','play','end']\n});\nexport const conditions");
 for(const block of ["    case 'new-game':\n     await choose(/^Play$/i);\n     break;\n","    case 'new-game':{\n     for(const n of [1]){\n      if(n)break;\n     }\n     break;\n    }\n"]){
  const listed=edit(after,journey,"    case 'bass':\n",block+"    case 'bass':\n");
  assert.deepEqual(newGames(base,listed,ids),['new-game']);
  // Anything else in the same change means every game is played.
  for(const [file,from,to] of [[core,"'ink-ember':['Board game']","'ink-ember':['Puzzle']"],[core,'export const gameGenres=','const extra=1;export const gameGenres='],[catalogue,"path:'/civ2/'","path:'/new-game/'"],[probe,"bass:'/bass/'","bass:'/other/'"],[journey,"    case 'bass':\n","    case 'bass':\n     await page.reload();\n"]])assert.deepEqual(newGames(base,edit(listed,file,from,to),ids),[],file+' '+to);
  assert.deepEqual(newGames(base,edit(listed,catalogue,"title:'New Game'","title:alert(1)"),ids),[]);
  // Publishing a game that was hidden while it was tested is a listing too.
  const hidden=edit(base,catalogue,"hiddenGames=[","hiddenGames=[{id:'new-game',title:'New Game',description:'A game',symbol:'🎲',path:'/new-game/'},");
  assert.deepEqual(newGames(hidden,listed,ids),['new-game']);
 }
 assert.deepEqual(newGames(base,base),[]);
 const id=Object.keys(publishedGameplayGames)[0],files=[...LISTING,'README.md','tests/hidden-games.test.js'];
 const {heavy,games:which,voice,live}=scope(files,[id]);
 assert.deepEqual([heavy,which,voice,live.map(l=>l.name)],[true,'new','quick',['Pipes',id+' gameplay']]);
 for(const file of ['protocol.js','app.js','scripts/audit-merlin-keyboard.mjs'])assert.equal(scope([...files,file],[id]).games,'all',file);
 assert.equal(scope(files).games,'all');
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
