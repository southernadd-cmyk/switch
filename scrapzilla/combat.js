// Combat advances only on a confirmed input. The renderer reads immutable results.
const light=[22,25,21,24,23,26,22,24,27,25,23,26,24,22,25]
const heavy=[37,35,39,41,38,36,40,35,39,36,37,38,40,36,39]
const ranged=[[2,3,6,9,13,14],[2,3,6,7,9,12,14]]
export function bout(rig,id){
 const maximum=100+[12,0,5,2,18,9,3,14,11,7,2,12,10,8,6][rig[1]]
 const target=100+5*(id%5)
 return {rig:[...rig],id,maximum,target,hp:maximum,enemy:target,turn:0,power:1,drum:true}
}
export function intent(s){
 const pattern=[[1,0,2,0],[0,1,2,1],[2,0,1,1],[0,2,0,1]][s.id%4]
 const type=pattern[s.turn%4]
 return {type,label:['Quick strike','Charge','Power smash'][type],damage:[20,35,48][type]+s.id%3,weapon:type===0?2:3}
}
export function attack(rig,slot){
 const id=rig[slot]
 return {damage:(slot===2?light:heavy)[id],ranged:ranged[slot-2].includes(id),slot,id}
}
export function moves(s){
 if(!s.hp||!s.enemy)return []
 const a=intent(s),fast=attack(s.rig,2),strong=attack(s.rig,3)
 const actions=[{...fast,kind:'quick',gain:1}]
 if(s.power)actions.push({...strong,kind:'heavy',gain:-1})
 if(s.power===3)actions.unshift({kind:'burst',damage:58,guard:true,gain:-3})
 if(!s.recovering)actions.push({kind:'counter',damage:a.type===1?26:a.type===2?15:0,guard:true,gain:1})
 if(s.drum)actions.push({kind:'barrel',guard:true,damage:31,gain:0})
 return actions
}
export function resolve(s,kind){
 const act=moves(s).find(m=>m.kind===kind)
 if(!act)throw Error('Unavailable move')
 const threat=intent(s),enemy=Math.max(0,s.enemy-act.damage)
 const hurt=act.guard||!enemy?0:threat.damage
 const after={...s,enemy,hp:Math.max(0,s.hp-hurt),power:Math.min(3,s.power+act.gain),drum:s.drum&&kind!=='barrel',recovering:kind==='counter',turn:s.turn+1}
 return {before:s,after,act,threat,hurt}
}
