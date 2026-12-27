import * as T from 'three'
import {attack} from './combat.js'
const PI=Math.PI,clamp=t=>Math.max(0,Math.min(t,1)),ease=t=>{t=clamp(t);return t*t*(3-2*t)}
let audio
export function wake(){
 try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume().catch(()=>{})}catch{}
}
// Short mechanical impacts and air releases. No looping audio.
export function sound(kind){
 if(!audio||audio.state!=='running')return
 const [freq,duration,level]=({rush:[155,.31,.08],bang:[93,.43,.19],boom:[57,.76,.26],zap:[465,.24,.09]})[kind]
 const time=audio.currentTime,osc=audio.createOscillator(),vol=audio.createGain()
 osc.type='triangle';osc.frequency.setValueAtTime(freq*2,time);osc.frequency.exponentialRampToValueAtTime(freq*.32,time+duration)
 vol.gain.setValueAtTime(.0001,time);vol.gain.linearRampToValueAtTime(level,time+.01);vol.gain.exponentialRampToValueAtTime(.0001,time+duration)
 osc.connect(vol).connect(audio.destination);osc.start();osc.stop(time+duration)
 const n=audio.createBuffer(1,Math.ceil(audio.sampleRate*duration),audio.sampleRate),data=n.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 const src=audio.createBufferSource(),filter=audio.createBiquadFilter()
 src.buffer=n;filter.type='lowpass';filter.frequency.setValueAtTime(kind==='rush'?370:3800,time);filter.frequency.exponentialRampToValueAtTime(kind==='rush'?2200:125,time+duration)
 src.connect(filter).connect(vol);src.start()
}
export function pit(left,right,site,render,muted,hit){
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,1,.08,95)
 const themes=[[0x493e39,0xd98a32],[0x344e50,0x31a5a0],[0x524439,0xcf5732],[0x36516b,0x83c8f2],[0x23394d,0xe58a33]]
 const [tone,accent]=themes[site],dark=0x1c272f,steel=0x53626a,gold=0xffad2b,red=0xf34c2c,cyan=0x43ebde
 scene.background=new T.Color(tone);scene.fog=new T.FogExp2(tone,.026)
 const arena=new T.Group();scene.add(arena)
 const geo=[new T.BoxGeometry(),new T.CylinderGeometry(.5,.5,1,16),new T.IcosahedronGeometry(.5,1)]
 const materials=new Map()
 function piece(c,x,y,z,w,h,d,k=0,glow=false,parent=arena){
  const key=c+'-'+glow
  if(!materials.has(key))materials.set(key,glow?new T.MeshBasicMaterial({color:c}):new T.MeshStandardMaterial({color:c,metalness:.2,roughness:.74}))
  let obj=new T.Mesh(geo[k],materials.get(key));obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.receiveShadow=true;parent.add(obj);return obj
 }
 const sun=new T.DirectionalLight(0xffedd4,2.7);sun.position.set(3,10,6);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9});sun.shadow.normalBias=.02
 const rim=new T.DirectionalLight(0x9edffe,2.2);rim.position.set(-4,4,-6)
 const flare=new T.PointLight(0xff9d2e,0,7)
 scene.add(sun,rim,flare,new T.HemisphereLight(0xf0faff,0xe6aa85,1.55))
 piece(dark,0,-.22,0,48,.36,40)
 for(let x=-8;x<=8;x+=2)for(let z=-6;z<=6;z+=2)piece((x+z)%4?0x434c50:0x3b4549,x,-.064,z,1.974,.123,1.974)
 for(let side of [-1,1]){
  for(let x=-17;x<=17;x++)piece(x%2?gold:dark,x*.48,.007,side*3.2,.39,.013,.7).rotation.y=.42
  for(let j=0;j<7;j++)piece(0xb0afa0,0,.007,j*.8-2.4,.065,.012,.39)
  for(let t=0;t<3;t++){
   const x=side*(5.8+t*2.38)
   piece(steel,x,3,-9,1.67,7+t,1.51,1)
   for(let y of [1,4,6])piece(accent,x,y,-9,1.84,.33,1.67,1)
   piece(dark,x,7+t*.5,-9,1.97,.2,1.9,1)
   for(let j=0;j<4+t;j++)piece(dark,side*(5.8+t*1.3),.24+j*.47,-3.88,1.28,.41,1.3,1)
  }
 }
 for(let j=-4;j<=4;j++){
  let x=j*2.67
  piece(dark,x,2.6,-6.7,2.64,5.2,.34)
  piece(tone,x,2.3,-6.4,2.42,4.3,.13)
  for(let v=-2;v<=2;v++)piece(steel,x+v*.46,2.34,-6.25,.07,4.4,.11)
  piece(accent,x,1.02,-6.14,2.61,.62,.17)
  piece(dark,x,4.57,-6.12,2.38,.31,.46)
  piece(0xffdb92,x,4.51,-5.86,1.98,.105,.07,0,true)
  if(j%2)piece(steel,x,5.95,-6.3,.29,12,.42)
 }
 for(let j=-1;j<=1;j++){
  piece(dark,0,5.3+j*.31,-5.6,12,.132,.13)
  piece(j===0?accent:steel,0,5.3+j*.31,-5.49,11.8,.055,.08)
 }
 for(let j=0;j<7;j++)piece(accent,-1.2+j*.4,2.76,-6,.3,1.73,.08).rotation.z=-.5
 const actors=[left,right],rings=[],base=[]
 for(let i=0;i<2;i++){
  const obj=actors[i];scene.add(obj)
  const dims=new T.Box3().setFromObject(obj).getSize(new T.Vector3())
  obj.scale.setScalar(Math.min(1,3.58/dims.y))
  base.push(obj.children.map(m=>({p:m.position.clone(),q:m.quaternion.clone()})))
  const glow=i?red:cyan
  const ring=new T.Group();arena.add(ring);rings.push(ring)
  for(let j=0;j<32;j++){let a=j*PI/16;piece(glow,1.69*Math.cos(a),.029,1.69*Math.sin(a),.085,.019,.27,0,true,ring).rotation.y=-a}
 }
 const drum=new T.Group();arena.add(drum)
 drum.position.set(-1.25,.55,1.83)
 piece(red,0,0,0,.72,1.06,.72,1,false,drum)
 for(let y of [-.49,-.24,.24,.49])piece(dark,0,y,0,.76,.074,.76,1,false,drum)
 piece(gold,0,0,0,.739,.31,.739,1,false,drum)
 const sparks=Array.from({length:48},(_,i)=>piece([0xffc447,0xfff4be,0xf36623,steel][i%4],0,0,0,.09,.07,.08,0,i%4!==3))
 const shot=piece(cyan,0,0,0,.4,.4,.4,2,true)
 const trail=piece(0xffcd67,0,0,0,1,.08,.08,0,true)
 const smoke=Array.from({length:8},(_,i)=>piece(i%2?0x465055:0x293035,0,0,0,1,1,1,2))
 let frame,disposed=false,zoom=0,pan=0,shake=0
 function paint(r,aspect){
  cam.aspect=aspect;cam.updateProjectionMatrix()
  const dist=Math.max(9.85,17.85/aspect)*(1-.075*zoom)
  cam.position.set(pan+shake,1.45+dist*.245+shake,dist*.96);cam.lookAt(pan,1.5,0);r.render(scene,cam)
 }
 function pose(state){
  zoom=pan=shake=0;flare.intensity=0
  for(let m of [...sparks,...smoke,shot,trail])m.visible=false
  drum.visible=state.drum;drum.position.set(-1.25,.55,1.83);drum.rotation.z=0
  actors.forEach((o,i)=>{
   let side=i?1:-1,dead=i?!state.enemy:!state.hp
   o.position.set(side*3.15,0,0);o.rotation.set(0,-side*1.11,0)
   rings[i].visible=!dead;rings[i].position.x=o.position.x
   o.children.forEach((m,j)=>{m.position.copy(base[i][j].p);m.quaternion.copy(base[i][j].q)
    if(dead&&j){m.position.set((j-2)*1.5,.57,j===1?1.6:-.46);m.rotation.set(.9*j,1.2,j*.78)}
   })
  })
 }
 function impact(x,t,big){
  if(t<0||t>1)return
  const f=big?1.55:1
  flare.position.set(x,1.7,1.2);flare.intensity=24*Math.max(0,1-4*t)
  shake=Math.sin(t*51)*.093*f*Math.max(0,1-2*t)
  sparks.forEach((o,j)=>{
   let a=j*2.399,v=1.3+j%7*.53
   o.visible=t<.92
   o.position.set(x+Math.cos(a)*v*t*f,Math.max(.13,1.58+v*1.47*t-8*t*t),Math.sin(a)*t*v)
   o.rotation.set(j*t,t*13,a+t*7);o.scale.set(.08,.08,(j%4?.5:.17)*(1-t))
  })
  smoke.forEach((m,j)=>{m.visible=t>.18;let size=.73*Math.sin(t*PI)*f;m.scale.setScalar(size);m.position.set(x+Math.cos(j*3)*t*2,1.1+j*.13+t*1.48,Math.sin(j)*t)})
 }
 function play(result,done){
  const {act,threat,after,before}=result
  let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const noise=k=>{if(!muted())sound(k)}
  if(reduced){noise(after.enemy?'bang':'boom');pose(after);render();done();return}
  const counter=act.kind==='counter',barrel=act.kind==='barrel',burst=act.kind==='burst'
  const second=!!result.hurt,phases=second?2:1
  const start=performance.now(),seen=new Set()
  function tick(now){
   if(disposed)return
   let time=Math.min(phases,(now-start)/(second?930:1170))
   if(time>=phases){pose(after);render();done();return}
   let stage=Math.floor(time),t=time-stage
   pose(before)
   const i=stage||counter?1:0,side=i?-1:1,o=actors[i],target=actors[1-i]
   const weapon=i?attack([0,0,before.id,before.id],threat.weapon):act
   const slot=weapon.slot||3,arm=o.children[slot]
   const saw=arm.getObjectByName('Saw')||arm.getObjectByName('Rotor')
   if(saw){if(!saw.userData.origin)saw.userData.origin=saw.quaternion.clone()
    saw.quaternion.copy(saw.userData.origin)
    if(arm.getObjectByName('Saw'))saw.rotateX(t*PI*10)
    else saw.rotateZ(t*PI*10)
   }
   const projectile=weapon.ranged&&!counter&&!burst&&(!i||threat.type===0)
   const advance=ease((t-.12)/.31)*(1-ease((t-.58)/.42))
   const strike=ease((t-.33)/.1)*(1-ease((t-.55)/.27))
   const recoil=Math.sin(PI*clamp((t-.425)/.575))
   const wind=Math.sin(PI*clamp(t/.36))
   zoom=Math.sin(t*PI);pan=side*(.67*zoom-.5*wind)
   o.position.x+=side*(advance*(barrel?.43:projectile?.57:3.34)-wind*.28)
   o.rotation.y=side*(1.11+advance*.4)
   o.rotation.z=side*(wind*.12-strike*.11)
   arm.rotation.x+=wind*.79-strike*.38
   arm.position.z+=strike*.52
   if(burst){o.rotation.y+=2*PI*ease(t/.44);o.position.y=wind*1.02}
   if(counter){
    target.position.z=-1.74*advance;target.rotation.y=1.11+advance*1.23
    o.position.x+=side*1.18*advance
    target.children[3].rotation.x=-.89*strike
    o.rotation.z+=recoil*.54;o.position.y=recoil*.58
   }else{
    target.position.x+=side*recoil*(burst?1.03:.64)
    target.position.y+=recoil*(barrel||burst?.76:.26);target.rotation.z=-side*.38*recoil
   }
   actors.forEach((a,k)=>{rings[k].position.set(a.position.x,0,a.position.z)})
   const fly=ease((t-.15)/.28)
   if(barrel){
    drum.visible=t<.43;drum.position.set(-1.25+4.38*fly,.55+fly+Math.sin(fly*PI)*1.8,1.83*(1-fly));drum.rotation.z=-fly*7
   }
   if(projectile&&t>.15&&t<.43){
    shot.visible=trail.visible=true;shot.position.set(side*(-1.38+4.26*fly),1.59,.37)
    trail.position.copy(shot.position);trail.position.x-=side*.48
   }
   let hitX=counter?-1.39:side*2.62
   if(!seen.has(stage)){seen.add(stage);noise(projectile?'zap':'rush')}
   const destroyed=stage?!after.hp:!after.enemy
   if(t>=.43&&!seen.has(stage+3)){
    seen.add(stage+3)
    hit(stage?'hero':'rival',stage?Math.min(result.hurt,before.hp):Math.min(act.damage,before.enemy),stage?after.hp:after.enemy,stage?before.maximum:before.target)
    noise(destroyed||barrel?'boom':counter&&!act.damage?'rush':'bang')
   }
   if(!counter||act.damage)impact(hitX,(t-.43)/.57,destroyed||burst||barrel)
   if(destroyed&&t>.43){
    let dead=after.enemy?0:1,dt=(t-.43)/.57
    actors[dead].children.forEach((m,j)=>{if(!j)return
     m.position.lerp(new T.Vector3((j-2)*1.5,.57,j===1?1.6:-.46),dt)
     m.position.y+=Math.sin(PI*dt)*(1.22+j*.42);m.rotation.set(.9*j*dt,1.2*dt,j*.78*dt)
    })
   }
   render();frame=requestAnimationFrame(tick)
  }
  frame=requestAnimationFrame(tick)
 }
 return {pose,paint,play,dispose(){disposed=true;cancelAnimationFrame(frame);geo.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());sun.shadow.dispose()}}
}
