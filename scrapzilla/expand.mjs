const sides=[-1,1]
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import fs from 'node:fs'
global.FileReader=class{async readAsDataURL(b){this.result='data:application/octet-stream;base64,'+Buffer.from(await b.arrayBuffer()).toString('base64');this.onloadend()}}
let M={},pi=Math.PI,h=pi/2,D=0x252934,B=0x101621,S=0x74808b,L=0xc7d2cb,Y=0xe49b24,R=0xc73d26,C=0x16c8dc,colors=[Y,0xb93823,0x208ba4,R,0xe57819],A
import {execFileSync} from 'node:child_process'
const rust=0x9c4826,sea=0x23877f,ivory=0xe2d3a7,brass=0xc48540,blue=0x316189
let seed=733,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
let noise=Array.from({length:65536},rand)
function value(x,y){
 let a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b,at=(i,j)=>noise[((i&255)<<8)+(j&255)]
 return (at(a,b)*(1-u)+at(a+1,b)*u)*(1-v)+(at(a,b+1)*(1-u)+at(a+1,b+1)*u)*v
}
let pics={}
function patina(key){
 if(pics[key])return pics[key]
 let n=256,buf=Buffer.alloc(3*n*n),c=+key,col=[c>>16,c>>8&255,c&255],dark=c==B||c==D
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 let e=Math.min(x,y,n-1-x,n-1-y),g=rand(),v=value(x/45,y/43)*.37+value(x/12,y/17)*.29+value(x/4,y/4)*.22+g*.12
 let chip=v+.205*Math.exp(-e/9)+.09*(value(x/2,y/54)-.5),w=chip>.71?[99,49,25]:chip>.665?[164,78,38]:chip>.64?[176,150,117]:col
 if(dark&&chip<.74)w=col
 for(let k=0;k<3;k++)buf[(y*n+x)*3+k]=Math.max(0,Math.min(255,w[k]*(.58+.59*v+.18*g)+13*(g-.55)))
 }
 return pics[key]=execFileSync('convert',['-size','256x256','-depth','8','rgb:-','-quality','87','jpg:-'],{input:buf})
}
function label(p,text,x,y,z,w,t,fg='ivory',bg='#282521'){
 let key='label'+text
 pics[key]??=execFileSync('convert',['-size','384x160','xc:'+bg,'-font','DejaVu-Sans-Bold','-fill',fg,'-gravity','center','-pointsize',String(Math.min(131,Math.floor(550/text.length))),'-annotate','0',text,'jpg:-'])
 let g=new T.PlaneGeometry(w,t),uv=g.attributes.uv
 for(let j=0;j<4;j++)uv.setY(j,1-uv.getY(j))
 mesh(p,g,key,x,y,z)
}
function hose(p,c,r,...points){mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v))),16,r,7,false),c,0,0,0)}
function panel(p,c,x,y,z,w,t,a=0){
 let q=group(p,'Patch',x,y,z);q.rotation.z=a
 box(q,c,0,0,0,w,t,.062,.012)
 for(let u of sides)for(let v of sides)cyl(q,S,u*(w/2-.046),v*(t/2-.046),.04,.028,.026,'z',.028,6)
 return q
}
function tyre(p,x,y,z,r){
 let a=group(p,'Spare',x,y,z)
 mesh(a,new T.TorusGeometry(r*.74,r*.25,8,28),B,0,0,0)
 for(let j=0;j<22;j++){let b=j*pi/11;box(a,D,r*.94*Math.cos(b),r*.94*Math.sin(b),0,r*.18,r*.216,r*.45,.008).rotation.z=b}
 cyl(a,rust,0,0,0,r*.57,r*.3);cyl(a,S,0,0,r*.16,r*.26,r*.09)
 for(let j=0;j<6;j++)cyl(a,B,r*.4*Math.cos(j*pi/3),r*.4*Math.sin(j*pi/3),r*.16,r*.086,.02)
 return a
}
function bottle(p,x,y,z,c){
 let a=group(p,'Cylinder',x,y,z)
 cyl(a,c,0,0,0,.234,1.16,'y');cyl(a,c,0,.66,0,.23,.17,'y',.113)
 for(let j of sides)cyl(a,D,0,j*.37,0,.25,.09,'y')
 cyl(a,brass,0,.82,0,.065,.21,'y');cyl(a,R,0,.94,0,.132,.045,'y')
 return a
}
function mat(c){return M[c]??=new T.MeshStandardMaterial({name:String(c),color:typeof c=='string'?0xffffff:c,metalness:c==S||c==L?.56:.22,roughness:.55,emissive:c==C?0x00c6ff:0})}
function group(p,name,x=0,y=0,z=0){let a=new T.Group;a.name=name;a.position.set(x,y,z);p?.add(a);return a}
function mesh(p,g,c,x,y,z){let a=new T.Mesh(g,mat(c));a.position.set(x,y,z);p.add(a);return a}
function box(p,c,x,y,z,w,t,d,r=.035){return mesh(p,r?new RoundedBoxGeometry(w,t,d,1,r):new T.BoxGeometry(w,t,d),c,x,y,z)}
function cyl(p,c,x,y,z,r,len,axis='z',top=r,N=12){let a=mesh(p,new T.CylinderGeometry(top,r,len,N),c,x,y,z);if(axis=='z')a.rotation.x=h;if(axis=='x')a.rotation.z=-h;return a}
function rod(p,c,a,b,r){let u=new T.Vector3(...a),v=new T.Vector3(...b),m=u.clone().lerp(v,.5),q=cyl(p,c,...m,r,u.distanceTo(v),'y');q.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.sub(u).normalize())}
function hub(p,x,y,z,r,s){
 for(let [m,k,f] of [[B,1,0],[S,.81,.05],[D,.64,.08],[A,.4,.1],[L,.19,.12]])cyl(p,m,x+s*f,y,z,r*k,.07,'x')
}
function tread(p,x,z,s,len,r){
 let a=group(p,'Track',x,r+.045,z)
 box(a,B,0,0,0,.52,r*1.85,len+.15)
 for(let j=-1;j<=1;j++)hub(a,.24*s,0,j*len/2,r*.91,s)
 for(let t of sides){
 for(let j=0;j<9;j++)box(a,D,0,t*r,(j-4)*len/9,.64,.09,len/10,.012)
 for(let j=-4;j<=4;j++){let b=j*pi/9;box(a,D,0,r*Math.sin(b),t*(len/2+r*Math.cos(b)),.64,.095,r*.31,.01).rotation.x=h-t*b}
 }
 box(a,A,0,r+.085,0,.57,.11,len*.92)
}
function batch(p){
 let batches={}
 for(let m of [...p.children]){
 if(m.isGroup){batch(m);continue}
 m.updateMatrix()
 let g=m.geometry.index?m.geometry.toNonIndexed():m.geometry
 g.applyMatrix4(m.matrix);g.clearGroups()
 ;(batches[m.material.name]??=[]).push(g);p.remove(m)
 }
 for(let [k,gs] of Object.entries(batches))p.add(new T.Mesh(mergeGeometries(gs),M[k]))
}
async function save(p,path){
 let d=await new GLTFExporter().parseAsync(p,{trs:true});let b=Buffer.from(d.buffers[0].uri.split(',')[1],'base64')
 for(let m of d.materials)if(m.name!=String(C)){
 let num=!isNaN(+m.name)
 if(num)m.pbrMetallicRoughness.baseColorFactor=[1,1,1,1]
 let pic=num?patina(m.name):pics[m.name]||fs.readFileSync(m.name+'.jpg'),v=d.bufferViews.push({buffer:0,byteOffset:b.length,byteLength:pic.length})-1
 b=Buffer.concat([b,pic,Buffer.alloc((4-pic.length%4)%4)])
 let source=(d.images??=[]).push({bufferView:v,mimeType:'image/jpeg'})-1
 m.pbrMetallicRoughness.baseColorTexture={index:(d.textures??=[]).push({source})-1}
 }
 d.buffers=[{byteLength:b.length}]
 let j=Buffer.from(JSON.stringify(d));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)])
 let ints=(...v)=>Buffer.from(new Uint32Array(v).buffer)
 fs.writeFileSync(path+'.glb',Buffer.concat([ints(0x46546c67,2,j.length+b.length+28,j.length,0x4e4f534a),j,ints(b.length,0x004e4942),b]))
}
let plans=JSON.parse(fs.readFileSync('original.json'))
const sets=[
 ['Spin Cycle','Laundry rollers','Washing machine','Scrub brush','Plunger'],
 ['Dead Air','Office castors','CRT television','Broadcast aerial','Speaker stack'],
 ['Whistle','Rail wheels','Steam boiler','Rail spike','Steam whistle'],
 ['Haywire','Tractor tyres','Barn tractor','Hay fork','Chain cutter'],
 ['Deep Six','Pontoon skids','Diving bell','Harpoon','Boat propeller'],
 ['Lunchbox','Trolley wheels','Toaster','Frying pan','Rotary whisk'],
 ['Roadkill','Steamroller','Taxi cab','Traffic ram','Tyre flail'],
 ['Cold Snap','Ice runners','Fridge freezer','Ice pick','Snow blower'],
 ['Blackout','Crab legs','Power substation','Arc welder','Cable reel'],
 ['Dust Devil','Belt crawler','Vacuum cleaner','Suction hose','Fan blade']
]
const green=0x799539,pink=0xd96a68,amber=0xff9012
function hoop(p,x,y,z,r,c=S,t=.035){return mesh(p,new T.TorusGeometry(r,t,8,24),c,x,y,z)}
function dial(p,x,y,z,r,c=C){
 for(let [col,t,k] of [[B,0,1],[brass,.04,.83],[D,.07,.68],[c,.09,.5]])cyl(p,col,x,y,z+t,r*k,.056)
}
function fan(p,x,y,z,r,n,col){
 let a=group(p,'Rotor',x,y,z)
 for(let j=0;j<n;j++){let b=j*2*pi/n;let m=box(a,col,.55*r*Math.sin(b),.55*r*Math.cos(b),0,r*.335,r*.82,.08);m.rotation.z=-b;m.rotateY(.53)}
 cyl(a,rust,0,0,0,r*.245,.23);cyl(a,L,0,0,.123,r*.124,.04,'z',r*.124,6)
 return a
}
function wheel(p,x,z,r,w,c=B){
 let s=Math.sign(x),a=group(p,'Axle',x,r,z)
 cyl(a,c,0,0,0,c==B?r*.94:r,w,'x',r*.94,24)
 if(c==B)for(let j=0;j<16;j++){let t=j*pi/8;box(a,D,0,.94*r*Math.cos(t),.94*r*Math.sin(t),w+.03,r*.12,r*.22,.01).rotation.x=t}
 hub(a,s*w/2,0,0,r*.72,s)
 rod(p,S,[x,r,z],[0,r,z],.09)
}
function drive(i){
 let p=group(null,'Drive'),y=[.78,.8,.86,1.08,.82,.91,1.09,.78,1.19,.84][i]
 box(p,D,0,y-.24,0,1.52,.39,1.64)
 box(p,A,0,y-.06,0,1.71,.17,1.8)
 cyl(p,rust,0,y+.035,0,.54,.2,'y')
 for(let s of sides){
 if(i==0){cyl(p,ivory,0,.33,s*.63,.33,1.86,'x',.33,22);for(let j of sides)hub(p,j*.93,.33,s*.63,.29,j)}
 if(i==1||i==5)for(let z of sides){
 let x=s*(i==1?.94:.69),v=z*(i==1?.94:.67)
 rod(p,S,[s*.48,y-.18,z*.45],[x,.47,v],.075)
 box(p,rust,x,.44,v,.38,.13,.27)
 for(let u of sides)rod(p,S,[x+.123*u,.446,v],[x+.123*u,.219,v],.037)
 wheel(p,x,v,i==1?.21:.255,.14,i==1?B:rust)
 }
 if(i==2){
 for(let z of [-.73,0,.73]){wheel(p,s*.86,z,.35,.18,S);cyl(p,R,s*.97,.35,z,.28,.05,'x')}
 rod(p,ivory,[1.04*s,.27,-.78],[1.04*s,.27,.78],.052)
 for(let k=0;k<5;k++)rod(p,rust,[s*.17*k,.68,.77],[s*.2*k,.085,1.18],.046)
 }
 if(i==3){wheel(p,1.02*s,-.56,.69,.39);wheel(p,s*.87,.82,.39,.27)
 rod(p,S,[.8*s,.39,.82],[.55*s,.829,.546],.081)
 box(p,green,s*.98,1.39,-.55,.51,.09,1.08)}
 if(i==4){
 cyl(p,sea,s*.84,.35,0,.35,2.1)
 for(let z of sides){
 cyl(p,rust,s*.84,.35,z*.74,.365,.1)
 mesh(p,new T.SphereGeometry(.347,12,8),ivory,s*.84,.35,z*1.05)
 }}
 if(i==6){wheel(p,s*.81,-.65,.5,.38);box(p,Y,s*.98,.62,.53,.14,.22,1.06)
 hub(p,1.045*s,.54,.87,.32,s)}
 if(i==7){
 box(p,blue,.8*s,.16,0,.33,.26,2.11)
 box(p,L,.8*s,.03,0,.118,.06,2.114)
 for(let j of sides){rod(p,L,[.8*s,.16,j*1.01],[.8*s,.52,j*1.35],.099);rod(p,S,[.8*s,.2,j*.55],[.5*s,.6,j*.55],.075)}
 }
 if(i==8)for(let z of [-1,0,1]){
 let a=group(p,'Strut',s*.59,.84,.55*z)
 rod(a,A,[0,0,0],[s*.6,.04,.32*z],.12);rod(a,S,[s*.6,.04,.32*z],[s*.88,-.76,.66*z],.081)
 cyl(a,rust,s*.61,.02,z*.32,.17,.23);box(a,B,s*.88,-.76,.66*z,.32,.16,.32)
 }
 if(i==9){box(p,rust,s*.63,.49,0,.13,.53,1.41);wheel(p,s*.78,-.8,.22,.14)}
 }
 if(i==6)cyl(p,S,0,.54,.87,.54,1.91,'x',.54,28)
 if(i==9){tread(p,0,0,1,1.7,.38);p.children.find(o=>o.name=='Track').scale.x=2.15}
 let q=panel(p,i%2?rust:D,0,y-.205,.85,1.04,.22,.022)
 for(let j=-2;j<=2;j++)box(q,i%2?ivory:Y,j*.159,0,.042,.077,.192,.025,0).rotation.z=-.33
 return [p,y]
}
function shell(i){
 let p=group(null,'Chassis')
 cyl(p,D,0,.89,0,.23,2.48,'x')
 cyl(p,S,0,.16,0,.43,.25,'y')
 for(let s of sides){
 cyl(p,rust,s*.91,.89,0,.295,.19,'x')
 hose(p,s<0?B:brass,.042,[s*.77,.94,-.08],[s*1.01,.47,-.27],[s*.62,.3,-.76],[s*.24,.67,-.51])
 }
 function caseBox(w,t,d,c){box(p,c,0,t/2+.18,0,w,t,d,.095);let a=panel(p,D,0,t*.48+.16,-d/2-.025,w*.75,t*.61);a.rotation.y=pi;for(let k=-2;k<=2;k++)box(a,S,0,k*.12,.051,w*.52,.04,.046)}
 function eyes(y,z,x=.32){for(let s of sides)dial(p,x*s,y,z,.157,s==1?Y:C)}
 if(i==0){
 caseBox(1.56,1.86,1.17,ivory)
 cyl(p,B,0,.95,.605,.6,.087);cyl(p,blue,0,.95,.66,.465,.068);hoop(p,0,.95,.713,.493,S,.083)
 fan(p,0,.95,.73,.36,3,sea);box(p,D,0,1.79,.602,1.38,.3,.081);eyes(1.78,.65,.47);label(p,'WASH',0,1.78,.647,.49,.19)
 hose(p,B,.08,[-.46,1.77,-.53],[-.87,2.14,-.23],[-.49,2.28,.11],[-.14,2,.12])
 }
 if(i==1){
 box(p,rust,0,.4,0,.98,.42,.9);caseBox(1.76,1.36,1.19,0x805036)
 box(p,D,-.138,.91,.623,1.26,1.05,.14,.12);box(p,0x2b5555,-.138,.91,.705,1.1,.9,.11,.12)
 for(let s of sides){box(p,C,s*.23-.138,.94,.762,.22,.144,.02).rotation.z=s*.22;rod(p,L,[0,1.49,0],[s*.59,2.24+s*.15,0],.024);dial(p,.65,1+s*.2,.641,.134,S)}
 for(let j=0;j<4;j++)box(p,B,.64,.46+j*.061,.61,.29,.03,.035,0)
 }
 if(i==2){
 cyl(p,green,0,1,0,.771,1.53);cyl(p,B,0,1,.78,.703,.111);hoop(p,0,1,.85,.624,brass,.066);eyes(1.13,.85,.24)
 for(let z of sides)cyl(p,rust,0,1,z*.52,.797,.096)
 cyl(p,D,0,1.98,.15,.24,.67,'y',.365);cyl(p,brass,0,2.34,.15,.411,.105,'y')
 for(let j=-2;j<=2;j++)box(p,S,j*.118,.776,.865,.063,.227,.08)
 }
 if(i==3||i==6){
 caseBox(1.57,1.04,1.35,A)
 box(p,D,0,1.51,-.165,1.34,.73,.92,.1)
 box(p,0x49636b,0,1.53,.307,1.23,.55,.06);eyes(1.53,.352)
 box(p,A,0,1.91,-.16,1.6,.13,1.16)
 box(p,B,0,.73,.68,.82,.69,.071)
 for(let j=-3;j<=3;j++)box(p,S,j*.11,.73,.735,.051,.601,.04)
 for(let s of sides)dial(p,.58*s,.831,.67,.151,ivory)
 if(i==3){cyl(p,rust,-.68,1.82,.53,.093,1.36,'y');cyl(p,D,-.68,2.5,.53,.146,.094,'y')}
 else {box(p,Y,0,2.11,-.12,.78,.33,.36);label(p,'TAXI',0,2.11,.068,.72,.296,'black','#ffbb26')}
 }
 if(i==4){
 cyl(p,brass,0,.85,0,.756,1.24,'y')
 mesh(p,new T.SphereGeometry(.752,20,14),brass,0,1.45,0)
 for(let j of [.39,1.41])cyl(p,sea,0,j,0,.796,.124,'y')
 dial(p,0,1.195,.72,.492);hoop(p,0,1.195,.82,.443,rust,.064)
 for(let j of sides)box(p,D,j*.111,1.19,.849,.041,.717,.044)
 for(let s of sides)bottle(p,s*.683,1.34,-.534,sea)
 }
 if(i==5){
 caseBox(1.71,1.12,1.26,pink)
 for(let s of sides){box(p,B,0,1.303,s*.29,1.47,.046,.276)
 box(p,brass,s*.037,1.42+.116*s,s*.29,1.06,.74,.157,.07).rotation.z=s*.116}
 eyes(.934,.64)
 let a=panel(p,ivory,0,.508,.651,.91,.289,-.05);label(a,'TOAST',0,0,.035,.66,.203)
 }
 if(i==7){
 caseBox(1.39,2.15,1.13,ivory)
 box(p,sea,0,1.58,.57,1.381,.09,.104);eyes(1.959,.58)
 for(let j of [.977,1.94])box(p,S,-.549,j,.653,.078,.421,.128)
 for(let [x,y,c] of [[.2,.77,R],[-.1,1.28,Y],[.36,1.14,green]])box(p,c,x,y,.593,.264,.224,.073).rotation.z=x*1.2
 }
 if(i==8){
 caseBox(1.39,1.37,1.09,blue);eyes(1.206,.557)
 for(let s of sides){
 cyl(p,brass,s*.453,1.954,0,.08,1.078,'y')
 for(let k=0;k<5;k++)cyl(p,ivory,s*.453,1.649+k*.154,0,.191,.082,'y')
 hose(p,B,.044,[s*.452,2.46,0],[s*.909,2.177,-.31],[s*.793,1.219,-.34],[s*.3,.86,-.46])}
 let a=panel(p,Y,0,.692,.58,1.02,.445,.04);label(a,'440 V',0,0,.04,.846,.315,'black','#ffbd31')
 }
 if(i==9){
 cyl(p,R,0,1,0,.726,1.535,'y',.635)
 for(let y of [.342,1.718])cyl(p,D,0,y,0,.748,.139,'y')
 mesh(p,new T.SphereGeometry(.638,18,10),D,0,1.697,0)
 eyes(1.768,.6,.243);dial(p,0,.942,.683,.287,S)
 hose(p,B,.133,[0,.94,.752],[.446,.556,.79],[.873,.909,.35],[.754,1.87,-.21],[.26,2.32,-.11],[.04,2.21,0])
 }
 return p
}
function tool(i,s){
 let p=group(null,s==1?'Left':'Right'),col=s==1?A:[sea,rust,green,Y,brass,blue,R,ivory,B,S][i]
 cyl(p,D,0,0,0,.293,.572,'x')
 hub(p,s*.28,0,0,.299,s)
 box(p,col,0,.274,0,.597,.161,.797).rotation.z=.12*s
 let q=panel(p,s==1?rust:col,0,.203,.384,.63,.261,-.05*s)
 for(let u=-1;u<=1;u++)box(q,u==0?Y:ivory,u*.12,0,.044,.062,.171,.018,0).rotation.z=-.34
 rod(p,D,[0,0,0],[0,-.229,.708],.157)
 hose(p,B,.046,[s*.24,0,.01],[s*.423,-.249,.152],[s*.257,-.414,.457],[0,-.235,.73])
 let a=group(p,'Wrist',0,-.217,.665)
 cyl(a,col,0,0,0,.233,.45)
 for(let z of sides)cyl(a,S,0,0,z*.181,.25,.057)
 let f=group(a,'Tool',0,0,.227)
 function shaft(r=.08,len=.69,c=S){cyl(f,c,0,0,len*.5,r,len)}
 switch(i*2+(s<0?1:0)){
 case 0:
 shaft();cyl(f,blue,0,0,.48,.467,.19)
 for(let j=0;j<22;j++)cyl(f,j%2?ivory:sea,.38*Math.cos(j*pi/11),.38*Math.sin(j*pi/11),.71,.052,.33)
 cyl(f,ivory,0,0,.72,.27,.316);break
 case 1:shaft(.095,.859,brass);cyl(f,R,0,0,.85,.137,.356,'z',.41);hoop(f,0,0,1.024,.403,R,.057);cyl(f,D,0,0,1.031,.344,.014);break
 case 2:shaft(.065,1.13);for(let j=0;j<5;j++)cyl(f,j%2?L:brass,0,0,.214+j*.22,.039,1.076-j*.14,'x');break
 case 3:box(f,rust,0,0,.22,.728,1.32,.449)
 for(let j of sides){cyl(f,B,0,j*.317,.454,.306,.044);hoop(f,0,j*.317,.493,.25,S);cyl(f,D,0,j*.317,.508,.231,.126,'z',.113);cyl(f,brass,0,j*.317,.578,.099,.041)}break
 case 4:shaft(.219,.422,D);cyl(f,rust,0,0,.358,.279,.159);cyl(f,S,0,0,.902,.222,.998,'z',.006,4);break
 case 5:shaft(.156,.47,rust)
 for(let j=-1;j<=1;j++){let x=j*.269;cyl(f,brass,x,.062,.436,.12,.887+j*.248,'y');cyl(f,D,x,.51+j*.124,.436,.087,.016,'y');cyl(f,S,x,.403+j*.124,.436,.135,.077,'y')}box(f,green,0,0,.42,.887,.134,.311);break
 case 6:shaft(.067,.452,brass);box(f,rust,0,0,.39,.942,.162,.155)
 for(let j=-1;j<=1;j++){cyl(f,S,j*.397,0,.822,.064,.867);cyl(f,L,j*.397,0,1.304,.07,.209,'z',0)}break
 case 7:box(f,D,0,0,.59,.143,.374,1.291);box(f,S,0,0,.56,.171,.247,1.184)
 for(let j of sides)for(let k=0;k<10;k++)box(f,ivory,0,.2*j,k*.124+.052,.152,.11,.096,.008).rotation.x=.37*j
 cyl(f,R,0,0,.163,.168,.247,'x');break
 case 8:shaft(.062,1.077);cyl(f,brass,0,0,1.211,.147,.448,'z',0)
 for(let j of sides)rod(f,S,[0,0,1.17],[j*.239,0,.825],.039);break
 case 9:shaft(.111,.428);fan(f,0,0,.443,.555,4,brass);hoop(f,0,0,.451,.59,sea);break
 case 10:shaft(.086,.69,D);cyl(f,D,0,0,.967,.454,.126,'y');cyl(f,B,0,.069,.967,.406,.031,'y');cyl(f,ivory,0,.104,.967,.273,.053,'y');mesh(f,new T.SphereGeometry(.124,12,7),Y,0,.14,.967);break
 case 11:shaft(.091,.36)
 for(let k=0;k<5;k++){let m=group(f,'Wire');m.rotation.z=k*pi/5;hose(m,L,.029,[0,0,.256],[.269,0,.683],[.229,0,1.02],[0,0,1.161],[-.229,0,1.02],[-.269,0,.683],[0,0,.256])}break
 case 12:shaft(.14,.711);cyl(f,D,0,0,.681,.504,.125);for(let k=0;k<4;k++)cyl(f,k==1?ivory:amber,0,0,.839+k*.186,.406-k*.086,.188,'z',.32-k*.086);break
 case 13:shaft(.07,.36)
 for(let k=0;k<5;k++)hoop(f,0,-.023*k,.338+.117*k,.096,S,.025).rotation.y=k%2*h
 tyre(f,0,-.414,.883,.435);break
 case 14:shaft(.072,.899,brass);cyl(f,S,0,.173,.86,.135,.75,'y',.008);cyl(f,blue,0,-.241,.86,.19,.306,'y',.117);break
 case 15:box(f,blue,0,0,.294,1.03,.764,.634);cyl(f,B,0,0,.621,.363,.064);fan(f,0,0,.705,.347,6,ivory);cyl(f,S,0,.525,.232,.164,.414,'y');cyl(f,blue,-.123,.728,.232,.168,.421,'x');break
 case 16:shaft(.151,.695,D);for(let s of sides){rod(f,brass,[0,0,.626],[s*.247,0,.82],.072);rod(f,S,[s*.247,0,.82],[s*.159,0,1.147],.051);cyl(f,C,s*.159,0,1.153,.054,.072)}break
 case 17:shaft(.127,.463)
 for(let s of sides)cyl(f,green,s*.351,0,.517,.426,.071,'x')
 for(let j=-3;j<=3;j++)cyl(f,j%2?rust:brass,j*.095,0,.517,.319,.091,'x')
 hose(f,B,.038,[.178,.21,.473],[.24,.1,1.025],[.135,-.457,.875],[0,-.31,.374]);break
 case 18:shaft(.157,.557,B)
 for(let k=0;k<6;k++)cyl(f,S,0,0,.081*k,.186,.039)
 cyl(f,rust,0,0,.677,.176,.443,'z',.468);cyl(f,B,0,0,.908,.409,.041);hoop(f,0,0,.898,.456,S);break
 case 19:shaft(.148,.39);fan(f,0,0,.445,.55,7,sea);for(let j=0;j<3;j++)hoop(f,0,0,.586,.265+j*.132,S,.021)
 for(let j of sides)box(f,S,0,0,.591,.035,1.064,.036).rotation.z=j*.8;break
 }
 return p
}
for(let [i,[name,...titles]] of sets.entries()){
 A=[sea,rust,green,green,brass,pink,Y,blue,blue,R][i]
 let [base,y]=drive(i),plan=plans[name]={}
 for(let [j,p] of [base,shell(i),tool(i,1),tool(i,-1)].entries()){
 batch(p);let file='Parts/'+name.replace(' ','')+'-'+p.name
 await save(p,file)
 plan[p.name]={file:file+'.glb',position:j==0?[0,0,0]:j==1?[0,y,0]:[j==2?1.35:-1.35,y+.87,0],title:titles[j]}
 }
}
fs.writeFileSync('builds.json',JSON.stringify(plans,null,2))
