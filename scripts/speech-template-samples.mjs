// Deterministic slot-specific sampling. Source candidates are not proof that
// a value reaches a specific expression; provenance and unknowns stay visible.
const nameKey=/name|surname|first.?name|last.?name|forename|identity|stable|manager|wrestler|wizard|crew|captain|rival/i;
const dialogueKey=/dialogue|dialog|story|narration|commentary|speech|spoken|description|message|line|summary|text|status|\bbody\b/i;
const numberKey=/count|round|row|col|level|health|score|turn|price|cost|fuel|money|distance|seconds|minutes|number|index|total|amount|length|damage|rating|progress/i;
const human=s=>typeof s==='string'&&s.length>0&&s.length<=180&&/[a-z]/i.test(s)&&!/[<>{}\\]/.test(s);
const fieldOf=e=>e.field||e.key?.split('.').at(-1)?.replace(/\[\d+\]/g,'')||'';
export function pools(entries){
 const names=new Set(),dialogue=new Set();
 for(const e of entries){
  const key=e.kind==='value-pool'?e.text:fieldOf(e);
  const values=e.kind==='value-pool'?e.values:e.kind==='data-field'||e.kind==='authored-candidate'&&e.key?[e.text]:[];
  for(const v of values||[]){
   if(!human(v))continue;
   if(nameKey.test(key)&&v.length<=80)names.add(v);
   if(dialogueKey.test(key))dialogue.add(v);
  }
 }
 return {names:[...names].sort(),dialogue:[...dialogue].sort()};
}
export function templateSamples(entry,pool,limit=64){
 const slots=entry.expressions.map(expression=>{
  if(/(?:^|\.)title$/.test(expression)&&pool.names.length)return {expression,kind:'source-name-candidate',values:pool.names.slice(0,12)};
  if(numberKey.test(expression))return {expression,kind:'numeric-boundary',values:['0','1','7','99','1000','9999']};
  if(nameKey.test(expression)&&pool.names.length)return {expression,kind:'source-name-candidate',values:pool.names.slice(0,12)};
  if(dialogueKey.test(expression)&&pool.dialogue.length)return {expression,kind:'source-dialogue-candidate',values:pool.dialogue.slice(0,12)};
  return {expression,kind:'unknown',values:[]};
 });
 // Do not manufacture complete utterances for slots with no plausible domain.
 if(slots.some(s=>!s.values.length))return {slots,samples:[],unresolved:true};
 const baseline=slots.map(s=>s.values[0]), combinations=[baseline];
 // Vary one slot at a time; bounded pairwise extremes cover multi-slot cases.
 for(let i=0;i<slots.length;i++)for(const v of slots[i].values.slice(1)){
  const row=[...baseline];row[i]=v;combinations.push(row);
 }
 for(let i=0;i<slots.length;i++)for(let j=i+1;j<slots.length;j++){
  const row=[...baseline];row[i]=slots[i].values.at(-1);row[j]=slots[j].values.at(-1);combinations.push(row);
 }
 const samples=[...new Map(combinations.map(values=>[JSON.stringify(values),values])).values()].slice(0,limit).map(values=>({values,text:entry.parts.reduce((s,p,i)=>s+(i?values[i-1]:'')+p,'')}));
 return {slots,samples,unresolved:false,truncated:combinations.length>limit};
}
