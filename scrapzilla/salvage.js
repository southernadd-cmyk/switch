// A site has a contract, a side route and (except at the docks) a hidden wreck.
// Each wreck yields its four modules independently of the free-build inventory.
export const sites=[
 {name:'Breaker’s Yard',places:['Crusher shed','Tyre stacks','Scrap chute'],ids:[1,10,4],gate:'brick wall',task:'Break through to Ripper.',tint:0x7c5540,accent:0xe6a135},
 {name:'Laundry Row',places:['Wash house','Repair shop','Back alley'],ids:[5,6,14],gate:'shutter',task:'Find the shutter switch in the repair shop.',tint:0x466865,accent:0x4fc8bf},
 {name:'Freight Depot',places:['Engine shed','Farm siding','Dining car'],ids:[7,8,11],gate:'wagon',task:'Clear the wagon or divert it at the siding.',tint:0x706047,accent:0xc95530},
 {name:'Cold Storage',places:['Ice house','Switch room','Fuel store'],ids:[12,13,3],gate:'ice bank',task:'Find power in the switch room, then break the ice.',tint:0x618293,accent:0x98dcec},
 {name:'Flooded Docks',places:['Dry dock','Salvage pier','Winch tower'],ids:[9,2],gate:'drawbridge',task:'Find the winch controls at the tower.',tint:0x376274,accent:0xe98836}
]
export function newRun(){
 return {site:0,at:0,owned:[0],rig:[0,0,0,0],areas:sites.map(()=>({open:false,seen:false,secret:false,lever:false}))}
}
export function choices(run){
 const k=run.site,s=sites[k],a=run.areas[k],at=run.at,has=id=>run.owned.includes(id)
 const out=[],add=(title,detail,fn)=>out.push({title,detail,fn})
 const go=(dest,detail)=>add(s.places[dest-1],detail,()=>{run.at=dest;return 'move'})
 const clear=(title,detail,kind='break')=>add(title,detail,()=>{a.open=true;return kind})
 if(!at){
  go(1,has(s.ids[0])?'Contract complete':'Main wreck')
  go(2,has(s.ids[1])?'Side wreck recovered':'Explore side route')
  if(a.seen||k===4)go(3,k===4?'Bridge controls':has(s.ids[2])?'Recovered':'Hidden wreck')
  else add('Search the yard','Look behind the stacks',()=>{a.seen=true;return 'discover'})
 }else{
  if(at===1&&!a.open){
   if(k===0)clear('Smash brick wall','Ram it with any body')
   if(k===1||k===4)go(k===1?2:3,'Find the controls')
   if(k===2){
    clear('Wreck the wagon','Ram the coupling')
    go(2,'Find the points lever')
   }
   if(k===3){
    if(a.lever)clear('Shatter the ice','Use the dock press')
    else go(2,'Power the dock press')
    if(run.rig[2]===3)clear('Melt the ice','Flame nozzle bypass','open')
   }
  }else if(at===3&&k!==4&&!a.secret){
   add('Smash the crates','Expose the hidden wreck',()=>{a.secret=true;return 'break'})
   if(run.rig[2]===1||run.rig[2]===4)add(run.rig[2]===1?'Cut a gap':'Lift the crates','Use your left arm',()=>{a.secret=true;return 'open'})
  }else{
   if(at===2&&[1,2,3].includes(k)&&!a.open&&!a.lever)
    add(['','Raise shutter','Divert wagon','Start generator'][k],'Open the main route',()=>{a.lever=true;if(k!==3)a.open=true;return 'open'})
   if(at===3&&k===4&&!a.open)clear('Lower drawbridge','Reach the dry dock','open')
   let id=s.ids[at-1]
   if(id!==undefined&&!has(id))add('Strip wreck','Collect all four parts',()=>{run.owned.push(id);return 'loot'})
   if(at!==1&&(a.open||a.lever)&&!has(s.ids[0]))go(1,'Main wreck')
  }
  add('Back to junction','Explore another route',()=>{run.at=0;return 'move'})
 }
 return out
}
