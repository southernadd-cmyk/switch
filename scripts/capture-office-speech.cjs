'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {engine}=require(path.resolve(process.argv[2],'tests/_world.cjs'));
const {root:r}=engine(43,null,{features:{tagTeams:true}});
const {OfficeData:D,OfficeGame:G,OfficeMatch:E,OfficeTagMatch:T}=r;
G.fresh();
const rows=[];
function add(category,text,meta={}){if(typeof text==='string'&&text.trim())rows.push({category,text,...meta});}
for(const [id,node] of Object.entries(E.GRAPH.A)){
 add('move-name',node.name,{id});
 for(const line of node.lines||[])add('move-template',line,{id});
}
for(const w of D.ALL||[...D.TALENT,...D.FOES]){
 for(const k of ['name','short','finisher','bio'])add('roster-'+k,w[k],{id:w.id});
}
for(const [key,list] of Object.entries(G.IDENTITY_ARCHIVE))for(const text of list)add('identity-'+key,text);
const finishes=['win_clean','win_dirty','lose_clean','lose_protected'];
const moves=new Set(),tagEvents=new Set();
for(let i=0;i<32;i++){
 const w=D.TALENT[i%D.TALENT.length],f=D.FOES[(i*7)%D.FOES.length],p=D.PROMOS[i%D.PROMOS.length];
 const m=E.create({w:{...w,flags:{},fatigue:i%40},f,p,slot:'mid',minutes:10,finish:finishes[i%4],plan:{game:['story','technical','brawl','spots','safe'][i%5],leash:'script',talk:'calm'},preparation:{},flags:{},seed:1003+i*71});
 for(let j=0;j<9000&&!m.done;j++){if(m.decision&&!m.queue.length)E.resolve(m,m.decision.options[0].id);E.next(m)}
 assert.ok(m.done,'singles bout stalled');
 for(const l of m.log)add('singles-commentary',l.text,{seed:1003+i*71,who:l.who,kind:l.kind,actionId:l.actionId});
 for(const e of m.graph.events)moves.add(e.id);
}
for(let i=0;i<16;i++){
 const s=G.S,[a,b]=s.tagTeams.teams,seed=7000+i;
 const m=T.create({cid:'speech-'+seed,seed,p:JSON.parse(JSON.stringify(s.promoters[0])),slot:'main',minutes:16,finish:finishes[i%4],teams:[a,b].map(t=>({id:t.id,name:t.name,members:t.members.map(id=>({...r.OfficeTagCircuit.worker(s,id),fatigue:10}))}))});
 for(let j=0;j<2500&&!m.done;j++){const frame=T.next(m);for(const l of frame?.lines||[])add('tag-commentary',l.text,{seed,who:l.who,kind:l.kind});for(const e of frame?.events||[])tagEvents.add(e.id);if(m.M.decision)T.resolve(m,m.M.decision.options[0].id)}
 assert.ok(m.done,'tag bout stalled');
}
assert.ok(rows.some(x=>x.category==='singles-commentary')&&rows.some(x=>x.category==='tag-commentary'));
fs.writeFileSync(process.argv[3],JSON.stringify({scope:'32 seeded singles and 16 seeded tag bouts; engine-generated lines, not acoustic playback or exhaustive paths',graphNodes:Object.keys(E.GRAPH.A).length,observedMoveIds:[...moves],observedTagEventIds:[...tagEvents],rows}));
