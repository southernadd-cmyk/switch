import assert from 'node:assert/strict'
import {sites,newRun,choices} from './salvage.js'
let r=newRun()
function act(title){
 const a=choices(r).find(x=>x.title===title)
 assert.ok(a,'Unavailable action '+title)
 a.fn()
}
const cannot=t=>assert.ok(!choices(r).some(x=>x.title===t))
const strip=()=>{act('Strip wreck');cannot('Strip wreck');act('Back to junction')}
for(const [i,s] of sites.entries()){
 r.site=i
 act(s.places[0]);cannot('Strip wreck')
 if(i===0)act('Smash brick wall')
 if(i===1){act(s.places[1]);act('Raise shutter');act(s.places[0])}
 if(i===2){act(s.places[1]);act('Divert wagon');act(s.places[0])}
 if(i===3){cannot('Shatter the ice');act(s.places[1]);act('Start generator');act(s.places[0]);act('Shatter the ice')}
 if(i===4){act(s.places[2]);act('Lower drawbridge');act(s.places[0])}
 strip()
 act(s.places[1]);strip()
 if(i!==4){
  cannot(s.places[2]);act('Search the yard');act(s.places[2]);cannot('Strip wreck')
  act('Smash the crates');strip()
 }
 r=JSON.parse(JSON.stringify(r))
}
assert.equal(new Set(r.owned).size,15)
assert.equal(r.owned.length,15)
for(const [site,tool,action] of [[3,3,'Melt the ice'],[2,0,'Wreck the wagon'],[0,1,'Cut a gap'],[1,4,'Lift the crates']]){
 r=newRun();r.site=site;r.rig[2]=tool
 if(site<=1)act('Search the yard')
 act(sites[site].places[site<=1?2:0]);act(action);strip()
}
console.log('All 14 wrecks, progression, repeat collection and bypasses passed')
