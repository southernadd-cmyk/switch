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
const roster=[...new Map([...D.TALENT,...D.FOES,...(D.ALL||[])].map(w=>[w.id,w])).values()];
for(const w of roster){
 for(const k of ['name','short','finisher','bio'])add('roster-'+k,w[k],{id:w.id});
}
for(const [key,list] of Object.entries(G.IDENTITY_ARCHIVE))for(const text of list)add('identity-'+key,text);
// Read the deployed payloads, not just the legacy authoring banks.
const bankDir=path.resolve(process.argv[2],'assets/promo-banks');
for(const file of fs.readdirSync(bankDir).filter(x=>x.endsWith('.json')).sort()){
 const bank=JSON.parse(fs.readFileSync(path.join(bankDir,file),'utf8'));
 assert.equal(bank.v,1);assert.ok(Array.isArray(bank.rows));
 for(const row of bank.rows){assert.equal(typeof row[5],'string');add('promo-bank',row[5],{owner:bank.owner,id:row[0],file});}
}
for(const [owner,pack] of Object.entries(D.VOICE_PACKS||{})){
 for(const [topic,lines] of Object.entries(pack.room||{}))for(const line of lines)add('backstage-room',line,{owner,topic});
 for(const [topic,line] of Object.entries(pack.promo||{}))add('backstage-promo',line,{owner,topic});
}
assert.ok(rows.some(x=>x.category==='promo-bank')&&rows.some(x=>x.category==='backstage-room'),'Missing Office dialogue data');
const finishes=['win_clean','win_dirty','lose_clean','lose_protected'];
const moves=new Set(),tagEvents=new Set();
const singlesCount=Math.max(160,roster.length);
const tagCount=48;
const participants=new Set();
for(let i=0;i<singlesCount;i++){
 const w=roster[i%roster.length],f=roster.find((x,j)=>j>=(i*7)%roster.length&&x.id!==w.id&&D.divisionOf(x)===D.divisionOf(w))||roster.find(x=>x.id!==w.id&&D.divisionOf(x)===D.divisionOf(w));
 assert.ok(f,'Missing same-division opponent '+w.id);
 participants.add(w.id);participants.add(f.id);
 const p=D.PROMOS[i%D.PROMOS.length];
 const slot=['opener','mid','feature','main'][Math.floor(i/5)%4];
 const m=E.create({w:{...w,flags:{},fatigue:i%40},f,p,slot,minutes:D.SLOTS[slot].mins,finish:finishes[i%4],plan:{game:['story','technical','brawl','spots','safe'][i%5],leash:'script',talk:'calm'},preparation:{},flags:{},seed:1003+i*71});
 for(let j=0;j<9000&&!m.done;j++){if(m.decision&&!m.queue.length)E.resolve(m,m.decision.options[0].id);E.next(m)}
 assert.ok(m.done,'singles bout stalled');
 for(const l of m.log)add('singles-commentary',l.text,{seed:1003+i*71,who:l.who,kind:l.kind,actionId:l.actionId});
 for(const e of m.graph.events)moves.add(e.id);
}
for(let i=0;i<tagCount;i++){
 const s=G.S,teams=s.tagTeams.teams,a=teams[i%teams.length],b=teams.find((t,j)=>j>=(i+1)%teams.length&&t.id!==a.id&&t.members.every(id=>!a.members.includes(id)))||teams.find(t=>t.id!==a.id&&t.members.every(id=>!a.members.includes(id))),seed=7000+i;
 assert.ok(b,'Missing distinct tag opponent');
 const m=T.create({cid:'speech-'+seed,seed,p:JSON.parse(JSON.stringify(s.promoters[0])),slot:'main',minutes:16,finish:finishes[i%4],teams:[a,b].map(t=>({id:t.id,name:t.name,members:t.members.map(id=>({...r.OfficeTagCircuit.worker(s,id),fatigue:10}))}))});
 for(let j=0;j<2500&&!m.done;j++){const frame=T.next(m);for(const l of frame?.lines||[])add('tag-commentary',l.text,{seed,who:l.who,kind:l.kind});for(const e of frame?.events||[])tagEvents.add(e.id);if(m.M.decision)T.resolve(m,m.M.decision.options[0].id)}
 assert.ok(m.done,'tag bout stalled');
}
assert.ok(rows.some(x=>x.category==='singles-commentary')&&rows.some(x=>x.category==='tag-commentary'));
fs.writeFileSync(process.argv[3],JSON.stringify({scope:`${singlesCount} seeded singles and ${tagCount} seeded tag bouts; engine-generated lines, not acoustic playback or exhaustive paths`,rosterCount:roster.length,participants:[...participants],graphNodes:Object.keys(E.GRAPH.A).length,observedMoveIds:[...moves],observedTagEventIds:[...tagEvents],rows}));
