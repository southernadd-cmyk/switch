import {bout,intent,moves,resolve} from './combat.js'
import {pit,wake,sound} from './pit.js'
import {landscape,lanes} from './field.js'
import {sites,newRun,choices} from './salvage.js'
import {gunzipSync} from 'three/addons/libs/fflate.module.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
let scene=new T.Scene(),cam=new T.PerspectiveCamera(30,1,.05,80),r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true}),box=document.querySelector('main')
box.append(r.domElement);r.setPixelRatio(Math.min(devicePixelRatio,2));r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
let ctl=new OrbitControls(cam,r.domElement);ctl.enablePan=false;ctl.maxPolarAngle=1.76;ctl.minDistance=3;ctl.maxDistance=26
scene.add(new T.HemisphereLight(0xeaf6ff,0xffd4c0,1.9))
for(let [x,y,z,c,v] of [[4,8,5,0xffedcf,2.55],[-5,4,-4,0xa7deff,3],[-5,2,4,0xc8e6ff,1.1]]){
 let l=new T.DirectionalLight(c,v);l.position.set(x,y,z);scene.add(l)
 if(x>0){l.castShadow=true;l.shadow.mapSize.set(1024,1024);l.shadow.normalBias=.012}
}
let pad=new T.Mesh(new T.CylinderGeometry(3.25,3.32,.18,96),new T.MeshStandardMaterial({color:0x333c48}));pad.position.y=-.1;pad.receiveShadow=true;scene.add(pad)
for(let rad of [3.04,3.09]){let m=new T.Mesh(new T.RingGeometry(rad,rad+.017,100),new T.MeshBasicMaterial({color:0xedaf41}));m.rotation.x=-Math.PI/2;m.position.y=0;scene.add(m)}
const $=q=>document.querySelector(q),grid=$('#grid'),names=Object.keys(plans),slots=['Drive','Chassis','Left','Right'],labels=['Movement','Body','Left arm','Right arm']
const list=[['Tank tracks','Spider legs','Six wheels','Walking legs','Split tracks'],['Truck grille','Boiler shell','Satellite dish','Gas bottles','Roll cage'],['Hydraulic claw','Circular saw','Electromagnet','Flame nozzle','Excavator'],['Oil drum hammer','Drill','Tesla coil','Rocket pod','Crushing jaws']]
for(let n of names.slice(5))slots.forEach((s,j)=>list[j].push(plans[n][s].title))
let page=0
const code=a=>a.map(v=>(v+1).toString(16).toUpperCase()).join('')
const paths=['M6 8h12a5 5 0 010 10H6A5 5 0 016 8ZM5 13h2m4 0h2m4 0h2','M4 6h16v12H4zM9 3v3m6-3v3M7 11h3m4 0h3M9 15h6','M6 3v7l6 4 6-4V3M9 4l3 4 3-4m-3 10v8M7 19h10','M4 4h16v7H4zM9 11v10h6V11','M4 4h16v16H4zM8 4v6h8V4M8 20v-6h8v6','M4 6h4l8 12h5m-4-4 4 4-4 4M4 18h4l8-12h5m-4-4 4 4-4 4','M4 10h10a6 6 0 010 12M9 4l-6 6 6 6','M3 12a9 9 0 119 9M3 5v7h7','M4 15v5h16v-5M12 3v13m-5-5 5 5 5-5']
function icon(i){return '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="'+paths[i]+'"/></svg>'}
$('#turn').insertAdjacentHTML('afterbegin',icon(7))
for(let j=0;j<56;j++){let a=j*Math.PI/28,m=new T.Mesh(new T.BoxGeometry(.18,.014,.22),new T.MeshStandardMaterial({color:j%2?0x202425:0xdba545}));m.position.set(2.91*Math.sin(a),-.006,2.91*Math.cos(a));m.rotation.y=a+.32;scene.add(m)}
let prefs={build:[0,0,0,0],saved:[null,null,null],auto:false,voice:true,speed:1},persistent=true
const key='ScrapzillaGarage02'
try{Object.assign(prefs,JSON.parse(localStorage.getItem(key)||'{}'))}catch{persistent=false}
function store(){try{localStorage.setItem(key,JSON.stringify(prefs))}catch{persistent=false}}
let build=prefs.build,history=[],model=new T.Group(),cache={},loader=new GLTFLoader(),rev=0,angle=0,mode='main',slot=0,focus=-1,timer,speechID=0,scan=false,hold=false,steps=[1200,2000,3000,4500]
scene.add(model)
const file=(a,j)=>plans[names[a[j]]][slots[j]].file,position=(a,j)=>plans[names[a[0]]][slots[j]].position
const bytes=f=>gunzipSync(Uint8Array.from(atob(parts[f]),s=>s.charCodeAt(0)))
let running=false
function draw(){if(running){if(mode==='fight')arena?.paint(r,cam.aspect);else fieldDraw();return}r.render(scene,cam)}
ctl.addEventListener('change',draw)
function reset(){if(running){if(mode==='fight')arena?.paint(r,cam.aspect);else fieldDraw();return}
 const y=model.children.length?new T.Box3().setFromObject(model).max.y*.48:1.6
 ctl.target.set(0,y,.12);cam.position.set(4.4,3.35,11).normalize().multiplyScalar(Math.max(12.05,y*5.58,10.6/cam.aspect)).add(ctl.target);ctl.update();draw()
}
function resize(){cam.aspect=box.clientWidth/box.clientHeight;cam.updateProjectionMatrix();r.setSize(box.clientWidth,box.clientHeight);reset()}
window.onresize=resize;resize()
function title(a){return a.every(v=>v==a[0])?names[a[0]]:'Custom '+code(a)}
async function show(a,preview=false){
 const id=++rev
 let wait=setTimeout(()=>{if(id==rev)$('#busy').hidden=false},170)
 try{
 let objs=await Promise.all(slots.map((s,j)=>{let f=file(a,j);return cache[f]??=loader.parseAsync(bytes(f).buffer,'').then(o=>{o.scene.traverse(m=>{if(m.isMesh)m.castShadow=true});return o.scene})}))
 if(id!=rev)return
 model.clear();objs.forEach((m,j)=>{m.position.fromArray(position(a,j));model.add(m)})
 $('#plate h1').textContent=title(a);$('#tag').textContent=preview?'Preview  /  '+names[a[slot]]:'Assembly bay  /  01'
 $('#busy').hidden=true;reset();document.body.dataset.build=a.join('');document.body.dataset.code=code(a)
 }catch(e){$('#busy').hidden=false;$('#busy').textContent='Could not load the part. Try another.';console.error(e)}finally{clearTimeout(wait)}
}
function turn(by){if(inField)return;model.rotation.y=angle+=by;draw()}
$('#turn').onclick=()=>{turn(Math.PI/4);park()}
$('#front').onclick=()=>{model.rotation.y=angle=0;reset();park()}
let settingsBack='main';$('#settings').onclick=()=>{if(mode!=='settings')settingsBack=mode==='fight'?'fight':['atlas','field','rig'].includes(mode)?mode:'main';mode==='settings'?backSettings():menu('settings')}
function backSettings(){
 if(settingsBack==='fight')startBattle(fight.id,practice,fight)
 else menu(settingsBack)
}
function cancel(){clearTimeout(timer);speechID++;if('speechSynthesis'in window)speechSynthesis.cancel()}
function say(t,done=()=>{}){
 cancel()
 if(!prefs.voice||!('speechSynthesis'in window)||!('SpeechSynthesisUtterance'in window)){done();return}
 let id=speechID,u=new SpeechSynthesisUtterance(t);u.lang='en-GB';let finish=()=>{if(id==speechID){speechID++;done()}};u.onend=u.onerror=finish;try{speechSynthesis.speak(u);setTimeout(()=>{if(!speechSynthesis.speaking)finish()},2200)}catch{finish()}
}
function options(){if(inField)return [...grid.querySelectorAll("button:enabled"),$("#settings")];return [...grid.querySelectorAll('button:enabled'),$('#turn'),$('#front'),$('#settings')]}
function schedule(){clearTimeout(timer);if(locked)return;if(prefs.auto&&!hold&&!document.hidden)timer=setTimeout(()=>advance(1),steps[prefs.speed])}
function clear(){document.querySelectorAll('.scan').forEach(b=>b.classList.remove('scan'))}
function park(){clear();focus=-1;scan=false;cancel();schedule()}
function advance(dir){if(locked)return;
 clear();scan=true;let opts=options();focus=(focus+dir+opts.length+1)%(opts.length+1)
 if(focus==opts.length){focus=-1;document.activeElement?.blur();restoreView();cancel();schedule();return}
 let b=opts[focus];b.classList.add('scan');b.focus({preventScroll:true});say(b.getAttribute('aria-label')||b.innerText,schedule)
}
function restoreView(){if(!inField)show(['stock','rig','atlas'].includes(mode)?run.rig:build)}
function button(t,action,sub='',pic=-1,on=false,preview=null){
 let b=document.createElement('button');b.className=(sub?'wide ':'')+(on?'active':'')
 b.innerHTML=(pic>=0?icon(pic):'')+'<span>'+(sub?'<small>'+sub+'</small>':'')+t+'</span>'
 b.setAttribute('aria-label',t+(sub?', '+sub:''));b.onclick=action
 if(preview){b.onpointermove=e=>{if(e.pointerType=='mouse'&&!scan&&!b.dataset.hover){b.dataset.hover=1;show(preview,true)}};b.onfocus=()=>show(preview,true);b.onpointerleave=()=>{delete b.dataset.hover;if(!scan&&b.isConnected)restoreView()};b.onblur=()=>{if(b.isConnected)restoreView()}}
 grid.append(b);return b
}
function change(a,msg){
 if(a.join()!=build.join()){history.push(build);if(history.length>40)history.shift();prefs.build=build=a;store()}
 menu('main',msg)
}
window.addEventListener('pointerdown',()=>{if(!quiet())wake()})
const run=prefs.expedition??=newRun()
const field=landscape()
let inField=false,journey=0,finishMotion=()=>{}
function fieldDraw(){field.draw(r,cam.aspect,run.at)}
 const loadRig=async arr=>{
  const group=new T.Group()
  const modules=await Promise.all(slots.map(async(_,j)=>{
   let f=file(arr,j)
   let obj=await(cache[f]??=loader.parseAsync(bytes(f).buffer,'').then(o=>o.scene))
   let copy=obj.clone();copy.position.fromArray(position(arr,j));copy.traverse(m=>{if(m.isMesh)m.castShadow=true});return copy
  }))
  group.add(...modules);return group
 }

let arena=null,fight=null,locked=false,practice=false
const hud=$('#hud')
function hitReadout(side,amount,health,maximum){
 const hit=$('#impact')
 hit.hidden=false;hit.className=side;hit.textContent=amount?'−'+amount:'MISS'
 $('#'+(side==='hero'?'leftHp':'rightHp')).style.width=100*health/maximum+'%'
 $(side==='hero'?'#ally':'#rival').textContent=(side==='hero'?'YOU':names[fight.id].toUpperCase())+'  '+health
}
const quiet=()=>prefs.silent===true
function meters(){
 const f=fight
 $('#ally').textContent='YOU  '+f.hp
 $('#rival').textContent=names[f.id].toUpperCase()+'  '+f.enemy
 $('#leftHp').style.width=100*f.hp/f.maximum+'%'
 $('#rightHp').style.width=100*f.enemy/f.target+'%'
 $('#charge').textContent='Power '+f.power+'/3'
}
function lock(active){
 locked=active
 grid.inert=active
 $('#settings').disabled=active
 document.body.classList.toggle('acting',active)
 if(active){cancel();clear();focus=-1;scan=false;document.activeElement?.blur()}
}
function finishArena(){
 arena?.dispose();arena=null;$('#impact').hidden=true;lock(false);hud.hidden=true
}
function battleButtons(note=''){
 $('#impact').hidden=true
 const s=fight
 grid.replaceChildren();clear();focus=-1;scan=false
 meters();lock(false)
 let help='',headline='',name=names[s.id]
 const leave=()=>menu(practice?'main':'field')
 if(!s.enemy||!s.hp){
  const won=!s.enemy
  headline=won?'Knockout!':'Disabled'
  help=won?name+' is down.':'Your robot is safe. Retry with full health.'
  if(won&&!practice)button('Salvage '+name,()=>{
   const loot=choices(run).find(x=>x.title==='Strip wreck')
   if(!loot){leave();return}
   loot.fn();store();menu('reward',name+' recovered. Four parts unlocked.')
  },'Take all four parts',4)
  if(practice&&won)button('Next rival',()=>startBattle((s.id+1)%names.length,true),'Fight '+names[(s.id+1)%names.length],1)
  button(won?'Rematch':'Retry',()=>startBattle(s.id,practice),'Full repairs',7)
  button(practice?'Garage':'Withdraw',leave,'Keep your parts',6)
 }else{
  const threat=intent(s)
  headline=threat.label+' · '+threat.damage+' dmg'
  help=name+' will '+['strike','charge','smash'][threat.type]+' for '+threat.damage+'.'
  const speak=help+' You have '+s.hp+' health, '+name+' has '+s.enemy+'. Power '+s.power+' of 3.'
  for(let act of moves(s)){
   let title=act.slot?list[act.slot][s.rig[act.slot]]:({burst:'Overdrive',barrel:'Throw oil drum',counter:act.damage?'Dodge & counter':'Dodge'})[act.kind]
   const safe=act.guard||act.damage>=s.enemy
   let sub=act.damage+' dmg · '+(safe?'Finisher':act.gain>0?(s.power===3?'Power full':'+1 power'):'−1 power')
   if(act.kind==='counter')sub=(act.damage?act.damage+' dmg':'Avoid hit')+(s.power<3?' · +1 power':' · Power full')
   if(act.kind==='barrel')sub='31 damage · Stun once'
   if(act.kind==='burst')sub='58 damage · Stun · −3 power'
   let b=button(title,()=>{
    if(locked)return
    lock(true)
    const result=resolve(s,act.kind)
    $('h2').textContent=title
    $('#msg').textContent=act.guard?'Incoming hit blocked.':'Attack in progress'
    arena.play(result,()=>{
     fight=result.after
     battleButtons('Hit for '+act.damage+(result.hurt?' · Took '+result.hurt:' · No damage taken'))
    })
   },sub,act.slot||5)
   b.dataset.move=act.kind
   if(safe)b.classList.add('safe')
   b.setAttribute('aria-label',title+'. '+sub+'. '+(safe?'No incoming damage.':'Take '+threat.damage+' damage.'))
  }
  button(practice?'Garage':'Withdraw',leave)
  button(quiet()?'Sound off':'Sound on',()=>{prefs.silent=!quiet();store();battleButtons(quiet()?'Effects muted':'Effects enabled')})
  help=speak+(s.recovering?' Dodge recharging for one turn.':'')
 }
 $('h2').textContent=headline
 $('#msg').textContent=s.hp&&s.enemy?s.recovering?'Dodge recharging · '+(note||'1 turn'):note||'Dodge or throw to avoid the hit.':help
 $('#hint').textContent=prefs.auto?'Press to select':'Space moves · Enter selects'
 say([note,headline,help].filter(Boolean).join('. '),schedule)
}
async function startBattle(id,free,resume){
 finishMotion();journey++;rev++;finishArena()
 let token=journey
 practice=free;mode='fight';running=inField=true;ctl.enabled=false
 document.body.dataset.menu=mode
 $('#tools').hidden=true;$('#busy').hidden=false;$('#busy').textContent='Starting fight…'
 grid.replaceChildren();lock(true)
 fight=resume||bout(free?build:run.rig,id)
 hud.hidden=false;meters()
 $('h2').textContent=names[id];$('#msg').textContent='Loading arena'
 try{
  const [hero,rival]=await Promise.all([loadRig(fight.rig),loadRig([id,id,id,id])])
  if(token!==journey)return
  arena=pit(hero,rival,free?id%5:run.site,draw,quiet,hitReadout)
  arena.pose(fight);$('#busy').hidden=true
  resize();battleButtons()
 }catch(error){
  if(token===journey)menu(free?'main':'field','Could not load fight. Try again.')
  console.error(error)
 }
}

async function deploy(effect='',oldAt=0){
 const token=++journey
 const s=sites[run.site],a=run.areas[run.site]
 try{
  const [bot,...wrecks]=await Promise.all([loadRig(run.rig),...s.ids.map((id,j)=>run.owned.includes(id)||j==2&&!a.seen?null:loadRig([id,id,id,id]))])
  if(!inField||token!==journey)return
  field.layout(run,bot,wrecks)
  $('#busy').hidden=true
  fieldDraw()
  if(effect&&!quiet())sound(effect==='break'?'boom':effect==='move'?'rush':'zap')
  if(!effect||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const target=bot.position.clone(),start=performance.now()
  const debris=[]
  if(effect==='break'||effect==='open'){
   for(let j=0;j<34;j++){
    let m=new T.Mesh(new T.BoxGeometry(.39,.24,.31),new T.MeshStandardMaterial({color:run.site===3&&run.at===1?0x9ee0ef:j%2?0xa75a30:0xf0c984}))
    field.world.add(m);debris.push(m)
   }
  }
  let frame
  finishMotion=()=>{
   cancelAnimationFrame(frame);bot.position.copy(target)
   debris.forEach(m=>{m.removeFromParent();m.geometry.dispose();m.material.dispose()})
   finishMotion=()=>{}
  }
  function step(now){
   let t=Math.min(1,(now-start)/650),v=Math.sin(t*Math.PI)
   if(effect==='move'){
    let u=t*t*(3-2*t)
    bot.position.x=lanes[run.site][oldAt]*(1-u)+target.x*u
    bot.position.z=(oldAt?1.25:3.85)*(1-u)+target.z*u+v*1.95
   }else if(effect==='break')bot.position.z=target.z-v*1.12
   debris.forEach((m,j)=>{
    m.position.set(target.x+Math.cos(j*4)*(.6+t*2.1),Math.max(.15,.67+(3+j%5)*t-7*t*t),-1+Math.sin(j)*2.25*t)
    m.rotation.set(t*j,t*7,t*4);m.scale.setScalar(1-t*.77)
   })
   if(t<1)frame=requestAnimationFrame(step);else finishMotion()
   fieldDraw()
  }
  frame=requestAnimationFrame(step)
 }catch(e){if(token===journey){$('#busy').textContent='Could not open site. Return to garage.';$('#busy').hidden=false}console.error(e)}
}
function expedition(m,data){
 const s=sites[run.site],a=run.areas[run.site],at=run.at,id=s.ids[at-1]
 let heading,help
 const done=run.owned.includes(s.ids[0])
 function visit(i){if(run.site!==i)run.at=0;run.site=i;store();menu('field')}
 if(m==='reward'){
  heading=names[id]+' recovered'
  help='Four parts added to your field robot inventory.'
  labels.forEach((l,j)=>button(list[j][id],()=>{
   run.rig[j]=id;store();menu('reward',list[j][id]+' fitted.')
  },l+(run.rig[j]===id?' · Fitted':' · Fit now'),j,run.rig[j]===id))
  button('Fit all',()=>{run.rig=[id,id,id,id];store();menu('reward',names[id]+' fitted.')})
  button('Continue',()=>menu('field'))
 }else if(m==='atlas'){
  heading='Salvage sites'
  help='Recover each main wreck to open the next site.'
  sites.forEach((v,i)=>{
   let ready=!i||run.owned.includes(sites[i-1].ids[0])
   let count=v.ids.filter(x=>run.owned.includes(x)).length
   button((ready?'':'Locked · ')+v.name,()=>visit(i),ready?count+' / '+v.ids.length+' wrecks':'Recover '+names[sites[i-1].ids[0]],1,count===v.ids.length).disabled=!ready
  })
  button('Fit salvage',()=>menu('rig'));button('Free build',()=>menu())
 }else if(m==='rig'){
  heading='Field robot'
  help='Choose a fitting. Only recovered parts can go out.'
  labels.forEach((l,j)=>button(list[j][run.rig[j]],()=>{slot=j;page=Math.floor(run.owned.indexOf(run.rig[j])/5);menu('stock')},l+' · '+names[run.rig[j]],j))
  button('Deploy',()=>visit(run.site));button('Sites',()=>menu('atlas'))
  button('Free build',()=>menu(),'Return to all 60 parts',6)
 }else if(m==='stock'){
  const pages=Math.ceil(run.owned.length/5)
  heading=labels[slot]+' '+(page+1)+' / '+pages;help='Fit a recovered part to your field robot.'
  if(pages>1){
   for(let dir of [-1,1])button(dir<0?'Previous':'Next',()=>{page=(page+dir+pages)%pages;menu('stock')})
  }
  for(let i of run.owned.slice(5*page,5*page+5)){
   let rig=[...run.rig];rig[slot]=i
   button(list[slot][i],()=>{run.rig=rig;store();menu('rig',list[slot][i]+' fitted.')},names[i],slot,run.rig[slot]===i,rig)
  }
  button('Back',()=>menu('rig'),'Keep current fitting',6)
 }else{
  heading=at?s.places[at-1]:'Junction'
  help=done?(s.ids.every(v=>run.owned.includes(v))?'Site cleared.': 'Main wreck secured. Explore for extra parts.'):a.open?'Recover '+names[s.ids[0]]+' at '+s.places[0]+'.':s.task
  if(run.owned.length===15)help='Collection complete · All 60 parts recovered.'
  $('#plate h1').textContent=s.name
  $('#tag').textContent=run.owned.length*4+' / 60 parts · '+(done?'Contract complete':'Find '+names[s.ids[0]])
  for(let act of choices(run)){
   let combat=act.title==='Strip wreck'&&!prefs.peace
   let label=combat?'Fight '+names[id]:act.title==='Strip wreck'?'Salvage '+names[id]:act.title
   let detail=combat?'Win to claim four parts':act.title==='Strip wreck'?list[2][id]+' + 3 more':act.detail
   button(label,()=>{
    if(combat){startBattle(id,false);return}
    let effect=act.fn();store()
    let note=effect==='loot'?names[id]+' recovered · 4 new parts.':effect==='discover'?'Found '+s.places[2]+'.':effect==='break'?'Path cleared.':effect==='open'?'Route changed.':''
    if(effect==='loot')menu('reward',note);else menu('field',note,-1,{effect,oldAt:at})
   },detail,act.title==='Strip wreck'?4:undefined)
  }
  if(done&&run.site<4)button('Next site',()=>visit(run.site+1),sites[run.site+1].name,1)
  button('Fit salvage',()=>menu('rig'));button('Sites',()=>menu('atlas'))
  deploy(data?.effect,data?.oldAt)
 }
 return {heading,help}
}

function menu(m='main',msg='',start=-1,data=null){
 finishMotion();journey++;rev++;finishArena();$('#busy').textContent='Opening garage…'
 inField=running=m==='field'
 ctl.enabled=!inField
 $('#tools').hidden=inField
 $('#busy').hidden=true
 
 if(mode=='pick'||mode=='robots')document.activeElement?.blur()
 mode=m;document.body.dataset.menu=m;clear();scan=false;focus=-1;cancel();grid.replaceChildren();if(!inField)show(m==='reward'?Array(4).fill(sites[run.site].ids[run.at-1]):['atlas','stock','rig'].includes(m)?run.rig:build)
 let heading='Change parts',help='60 parts · Choose a fitting or browse 15 robots.',back=()=>button('Back',()=>menu('main','',slot))
 if(['atlas','field','rig','stock','reward'].includes(m)){
  ;({heading,help}=expedition(m,data))
 }else if(m=='main'){
  button('Quick fight',()=>startBattle((build[1]+1)%names.length,true)).classList.add('salvage')
  button('Salvage sites',()=>menu('atlas'))
 
 labels.forEach((s,j)=>button(list[j][build[j]],()=>{slot=j;page=Math.floor(build[j]/5);menu('pick')},s+' · '+names[build[j]],j))
 button('Robots',()=>{page=0;menu('robots')},'',1);button('Shuffle',()=>change(slots.map(()=>Math.floor(Math.random()*names.length)),'New mix fitted.'),'',5)
 button('Undo',()=>{prefs.build=build=history.pop();store();menu('main','Last change undone.')},'',6).disabled=!history.length
 button('Save / load',()=>menu('saves'),'',4)
 }else if(m=='pick'||m=='robots'){
 let pick=m=='pick';heading=(pick?labels[slot]:'Robots')+'   '+(page+1)+' / 3';help='Highlight to preview. Select to fit.'
 const flip=step=>{page=(page+step+3)%3;menu(m)}
 button('Previous',()=>flip(-1));button('Next',()=>flip(1))
 
 names.forEach((n,i)=>{if(Math.floor(i/5)!=page)return;let a=pick?[...build]:[i,i,i,i];a[slot]=i;let on=a.join()==build.join(),t=pick?list[slot][i]:n
 button(t,()=>change(a,t+' fitted.'),(on?'Fitted · ':'')+(pick?n:list[0][i]),pick?slot:1,on,a)})
 button('Back',()=>menu('main','',pick?slot+2:6),'Cancel preview',6)
 }else if(m=='settings'){
 heading='Settings';help='Space moves. Enter selects. One switch scans automatically.'
 button(prefs.auto?'One switch':'Two switches',()=>{prefs.auto=!prefs.auto;store();menu(m,'Controls changed.')},'Controls · select to change')
 button(prefs.voice?'Speech on':'Speech off',()=>{prefs.voice=!prefs.voice;store();menu(m)},'Read highlighted options')
 button(steps[prefs.speed]/1000+' seconds',()=>{prefs.speed=(prefs.speed+1)%steps.length;store();menu(m)},'Automatic scan delay')
 button(prefs.peace?'Combat off':'Combat on',()=>{prefs.peace=!prefs.peace;store();menu(m)},'Salvage sites')
  button(quiet()?'Sound off':'Sound on',()=>{prefs.silent=!quiet();store();menu(m)},'Action effects')
  button('Back',backSettings,'Return')
 }else if(m=='saves'){
 heading='Save / load';help=persistent?'Saved in this browser. Export a GLB to keep a copy.':'Storage unavailable. Saves last until you close the page.'
 prefs.saved.forEach((a,i)=>button('Bay '+(i+1)+' · '+(a?title(a):'Empty'),()=>{if(a)menu('bay'+i);else save(i)},a?'Load or replace':'Save here',4))
 button('Export GLB',download,'Download current robot',8);button('Back',()=>menu())
 }else{
 let i=+m.at(-1),a=prefs.saved[i];heading='Bay '+(i+1);help=title(a)
 button('Load robot',()=>change([...a],'Robot loaded.'),'Use saved build',1,false,a)
 button('Replace save',()=>save(i),'Overwrite with '+title(build),4);button('Back',()=>menu('saves'))
 }
 $('h2').textContent=heading;$('#msg').textContent=msg||help;$('#hint').textContent=prefs.auto?'Space or Enter selects':'Space moves · Enter selects'
 if(start>=0&&!prefs.auto){focus=start-1;advance(1)}else say((msg?msg+'. ':'')+heading+'. '+help,schedule)
}
function save(i){prefs.saved[i]=[...build];store();menu('saves',persistent?'Saved in bay '+(i+1)+'.':'Saved for this session only.')}
document.addEventListener('visibilitychange',()=>{hold=false;park()})
window.onblur=()=>{hold=false;cancel()}
window.onfocus=()=>{if(!document.hidden&&!hold){cancel();schedule()}}
window.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey)return
 if(locked){e.preventDefault();return}
 if(!quiet()&&['Enter',' '].includes(e.key))wake()
 if((mode=='pick'||mode=='robots')&&['PageDown','PageUp'].includes(e.key)){e.preventDefault();grid.children[e.key=='PageDown'?1:0].click();return}
 if(e.key=='Escape'){menu(mode==='fight'?(practice?'main':'field'):inField?'atlas':mode==='reward'?'field':mode==='stock'?'rig':'main');return}
 if(e.key=='Tab'){park();return}
 if(![' ','Enter','ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(e.key))return
 e.preventDefault();if(e.repeat)return
 if(e.key=='ArrowLeft'||e.key=='ArrowRight'){turn(e.key=='ArrowLeft'?-.4:.4);return}
 if(e.key=='ArrowUp'||e.key=='ArrowDown'||(!prefs.auto&&e.key==' ')){advance(e.key=='ArrowUp'?-1:1);return}
 if(prefs.auto){hold=true;clearTimeout(timer);if(focus<0)return}
 if(scan&&focus>=0)options()[focus]?.click()
 else if(!scan&&document.activeElement?.tagName=='BUTTON')document.activeElement.click()
 else if(!prefs.auto)advance(1)
})
window.addEventListener('keyup',e=>{if(hold&&[' ','Enter'].includes(e.key)){hold=false;if(!window.speechSynthesis?.speaking)schedule()}})
// Merge the four embedded GLBs without re-encoding their meshes or textures.
function assemble(a){
 const d={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{name:title(a),children:[]}],meshes:[],bufferViews:[],accessors:[],images:[],textures:[],materials:[],buffers:[{byteLength:0}]},bins=[]
 slots.forEach((s,j)=>{
 let u=bytes(file(a,j)),n=new DataView(u.buffer).getUint32(12,true),o=JSON.parse(new TextDecoder().decode(u.slice(20,20+n))),bin=u.slice(28+n)
 let k=Object.fromEntries(Object.keys(d).filter(x=>Array.isArray(d[x])).map(x=>[x,d[x].length]))
 for(let v of o.bufferViews){v.byteOffset=(v.byteOffset||0)+d.buffers[0].byteLength;d.bufferViews.push(v)}
 d.buffers[0].byteLength+=bin.length;bins.push(bin)
 for(let v of o.accessors){v.bufferView+=k.bufferViews;d.accessors.push(v)}
 for(let v of o.images||[]){v.bufferView+=k.bufferViews;d.images.push(v)}
 for(let v of o.textures||[]){v.source+=k.images;d.textures.push(v)}
 for(let v of o.materials){let t=v.pbrMetallicRoughness.baseColorTexture;if(t)t.index+=k.textures;d.materials.push(v)}
 for(let v of o.meshes){for(let p of v.primitives){for(let f in p.attributes)p.attributes[f]+=k.accessors;if(p.indices!=null)p.indices+=k.accessors;p.material+=k.materials}d.meshes.push(v)}
 for(let v of o.nodes){if(v.mesh!=null)v.mesh+=k.meshes;if(v.children)v.children=v.children.map(x=>x+k.nodes);d.nodes.push(v)}
 let root=o.scenes[o.scene||0].nodes[0]+k.nodes;d.nodes[root].translation=position(a,j);d.nodes[0].children.push(root)
 })
 let json=JSON.stringify(d);json+=' '.repeat((4-json.length%4)%4)
 let size=d.buffers[0].byteLength
 return new Blob([new Uint32Array([0x46546c67,2,json.length+size+28,json.length,0x4e4f534a]),json,new Uint32Array([size,0x004e4942]),...bins],{type:'model/gltf-binary'})
}
function download(){
 let a=document.createElement('a');a.href=URL.createObjectURL(assemble(build));a.download='Scrapzilla-'+title(build).replace(' ','-')+'.glb';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);menu('saves','GLB download requested.')
}
menu()
