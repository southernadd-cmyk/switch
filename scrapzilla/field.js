import * as T from 'three'
import {sites} from './salvage.js'
export const lanes=[[0,0,-6,6],[0,6,0,-6],[0,-6,6,0],[0,0,6,-6],[0,6,-6,0]]
export function landscape(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.1,100)
 const metal=0x34444a,paint=0xf4b53c,light=0xe4eadc,coal=0x1d292e,red=0xb74d2d
 const sun=new T.DirectionalLight(0xffecc4,2.4)
 sun.position.set(5,12,6);sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13})
 sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.018
 scene.add(sun,new T.HemisphereLight(0xe3f8ff,0xb79583,1.95))
 let world,player,cameraGoal
 const shapes=[new T.BoxGeometry(),new T.CylinderGeometry(.5,.5,1,14)]
 const mats=new Map()
 function item(parent,c,x,y,z,w,h,d,cylinder=0){
  if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.75}))
  const m=new T.Mesh(shapes[cylinder],mats.get(c));m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=m.receiveShadow=true;parent.add(m);return m
 }
 function sign(text,x,y,z,c){
  let canvas=document.createElement('canvas');canvas.width=512;canvas.height=104
  let g=canvas.getContext('2d');g.fillStyle='#142126';g.fillRect(0,0,512,104);g.fillStyle=c;g.fillRect(0,94,512,10);g.font='bold 52px Arial';g.textAlign='center';g.fillText(text,256,66,480)
  let map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
  let a=new T.Sprite(new T.SpriteMaterial({map,depthTest:false}));a.position.set(x,y,z);a.scale.set(4.6,.94,1);a.renderOrder=5;world.add(a)
 }
 function layout(run,robot,wrecks){
  if(world){scene.remove(world);world.traverse(o=>{if(o.isSprite){o.material.map.dispose();o.material.dispose()}})}
  world=new T.Group();scene.add(world)
  const k=run.site,s=sites[k],a=run.areas[k],accent=s.accent
  scene.background=new T.Color([0x465450,0x536c6c,0x776952,0x9abec8,0x285668][k])
  const b=(...args)=>item(world,...args)
  b(k===4?0x206782:s.tint,0,-.39,0,38,.45,35)
  b(metal,0,-.1,4,19,.2,4)
  for(let x=-9;x<=9;x+=1.5)b(paint,x,.018,5.32,.84,.03,.084)
  for(let j=-5;j<=5;j++){let z=-7
   b(coal,j*2,1.65,z,1.83,3.3,.22)
   b(accent,j*2,2.92,z+.12,1.89,.16,.1)
  }
  for(let j=0;j<3;j++){
   let x=lanes[k][j+1],hidden=j===2&&!a.seen&&k!==4,closed=j===0?!a.open:j===2&&k!==4&&!a.secret
   b(k===3?0x88a6ae:metal,x,-.08,-1.6,4.86,.16,8)
   for(let dir of [-1,1])for(let z=-4;z<3;z++)b(light,x+dir*1.77,.018,z,.088,.03,.58)
   b(coal,x,.08,-4.15,4.75,.16,3.53)
   b(accent,x,.17,-2.51,4.73,.08,.155)
   let taken=run.owned.includes(s.ids[j])
   if(!hidden&&!taken&&wrecks[j]){
    const m=wrecks[j];m.scale.setScalar(.74);m.position.set(x,.19,-4);m.rotation.y=.28;m.rotation.z=-.08;world.add(m)
   }
   if(!hidden&&(!run.at||run.at===j+1))sign(taken?'✓ '+s.places[j]:s.places[j],x,run.at?3.63:4.13,-4,taken?'#80edc8':j?'#f2f2d9':'#ffbf46')
   if(k===1){
    for(let u of [-1,1])b(light,x+u*2.26,1.4,-4,.21,2.8,3.7)
    b(accent,x,2.92,-5,4.87,.22,2.15)
    for(let n=-4;n<5;n++)b(n%2?light:accent,x+n*.52,2.86,-3.76,.51,.4,.46)
   }
   if(k===3)for(let dir of [-1,1])for(let n=0;n<5;n++){
    b(0xcde8f3,x+dir*2.25,.37+n*.056,-4+n*.85,.59,.74+n*.112,.76)
   }
   if(closed){
    const block=new T.Group();world.add(block)
    const wall=(...args)=>item(block,...args)
    if(j===2){
     for(let r=0;r<2;r++)for(let n=-1;n<=1;n++){
      let u=x+n*1.33,y=.65+1.28*r
      wall(0x946039,u,y,-1,1.27,1.24,1.28)
      wall(0xe0a662,u,y,-.33,1.52,.14,.09).rotation.z=.77
      for(let t of [-1,1])wall(0x462e20,u+t*.52,y,-.32,.12,1.26,.08)
     }
    }else if(k===0||k===3){
     for(let row=0;row<4;row++)for(let n=-2;n<=2;n++)wall(k===0?(n%2?red:0x94452c):row%2?0xbbe7f5:0x8ac8eb,n*.8+(row%2)*.2-.1,.26+row*.53,-1,.775,.502,.63)
    }else{
     if(k===2)for(let t of [-1,1])wall(coal,x+1.16*t,.42,.04,.82,.22,.82,1).rotation.x=Math.PI/2
     for(let n=0;n<9;n++)wall(n===1||n===7?accent:metal,x,.19+.32*n,-1,4,.29,k===2?1.72:.29)
     for(let n of [-1,1])wall(coal,x+n*1.73,1.43,-.05,.2,2.86,.22)
    }
   }else if(j===0||j===2&&k!==4){
    for(let n of [-1,1])for(let u=0;u<5;u++)b(j?0xbe884c:accent,x+n*(1.6+u*.135),.12,-1+Math.cos(u)*.7,.39,.26,.36).rotation.y=u
   }
   if(j===1&&[1,2,3].includes(k)||j===2&&k===4){
    b(coal,x+1.24,.73,-1,.79,1.46,.72)
    b(a.lever||a.open?0x55e4a5:paint,x+1.24,1.54,-1,.58,.28,.57,1)
   }
  }
  // Site landmarks sit beside the roads to leave the player and salvage visible.
  for(let side of [-1,1]){
   let x=side*8.98
   for(let n=0;n<4;n++){
    let z=-4.5+n*1.65
    if(k===0){
     for(let j=0;j<3+n%2;j++){b(coal,x,.19+j*.4,z,1.38,.36,1.38,1);b(metal,x,.38+j*.4,z,.73,.032,.73,1)}
    }else if(k===1){
     for(let j=0;j<2;j++){b(light,x,.75+1.5*j,z,1.5,1.45,1.57);b(0x27506a,x-side*.764,.71+1.5*j,z,1,.11,1,1).rotation.z=Math.PI/2}
    }else if(k===2||k===4){
     b(n%2?red:accent,x,1,z,1.58,2,1.59)
     for(let v=0;v<5;v++)b(coal,x-side*.8,1,z-.6+v*.3,.08,1.86,.06)
    }else{
     b(n%2?light:0x8ebdcc,x,1+n*.26,z,1.36,2+n*.52,1.42)
    }
   }
   if(k===4||k===2){
    b(accent,x,3,-5,.55,6,.55);b(accent,x-side*1.68,5.8,-5,4,.45,.57)
    b(coal,x-side*3.4,4.54,-5,.065,2.55,.065);b(paint,x-side*3.4,3.38,-5,.45,.44,.45)
   }
  }
  if(k===4){
   for(let x of [-3,3])b(0x246881,x,.01,-2,1.18,.08,8)
   if(a.open)for(let n=0;n<9;n++)b(0x986338,6,.051,-2.15+.34*n,3.2,.095,.29)
 }
 if(k===2)for(let u of [-1,1])b(light,lanes[k][1]+u*1.15,.045,-1,.15,.084,8.8)
  player=robot;world.add(robot);robot.scale.setScalar(.71)
  let x=lanes[k][run.at]
  player.position.set(x,.04,run.at?1.25:3.85);player.rotation.y=run.at?Math.PI+.36: .41
  cameraGoal=new T.Vector3(x,1,run.at?-.94:.27)
  
 }

 function draw(renderer,aspect,at){
  if(!world)return
  camera.aspect=aspect;camera.updateProjectionMatrix()
  let dist=at?Math.max(13.7,10.8/aspect):Math.max(18.8,28.8/aspect)
  camera.position.copy(cameraGoal).addScaledVector(new T.Vector3(.09,.57,.82),dist)
  camera.lookAt(cameraGoal);renderer.render(scene,camera)
 }
 return {layout,draw,get world(){return world}}
}
