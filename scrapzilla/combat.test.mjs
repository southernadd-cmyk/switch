import assert from 'node:assert/strict'
import {bout,moves,intent,resolve} from './combat.js'
const rig=[0,0,0,0]
let s=bout(rig,1)
assert.equal(intent(s).damage,21)
const original=JSON.stringify(s)
for(let i=0;i<20;i++)moves(s)
assert.equal(JSON.stringify(s),original)
s=resolve(s,'quick').after
assert.equal(s.hp,91)
s=resolve(s,'counter').after
assert.equal(s.hp,91)
assert.throws(()=>resolve(s,'counter'))
s=resolve(s,'burst').after
assert.equal(s.enemy,0)
assert.equal(moves(s).length,0)
assert.equal(s.power,0)
let x=resolve(bout(rig,2),'barrel').after
assert.equal(x.hp,x.maximum)
assert.throws(()=>resolve(x,'barrel'))
assert.throws(()=>resolve(resolve(x,'heavy').after,'heavy'))
let losses=0
for(let id=0;id<15;id++){
 let state=bout(rig,id)
 while(state.hp&&state.enemy)state=resolve(state,'quick').after
 if(!state.hp)losses++
 for(let weapon=0;weapon<15;weapon++){
  state=bout([weapon,weapon,weapon,weapon],id)
  for(let t=0;t<10&&state.hp&&state.enemy;t++){
   const options=moves(state)
   const next=options.find(m=>m.damage>=state.enemy)||options.find(m=>m.kind==='burst')||options.find(m=>m.kind==='counter'&&m.damage)||options.find(m=>m.kind==='barrel'&&intent(state).damage>=35)||options.find(m=>m.kind==='quick')
   state=resolve(state,next.kind).after
  }
  assert.equal(state.enemy,0)
 }
}
assert.ok(losses>0)
console.log('225 matchups won, reckless attacks can lose, charge and recovery checks passed')
