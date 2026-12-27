import fs from 'node:fs'
const plans=JSON.parse(fs.readFileSync('builds.json'))
const names=Object.keys(plans),slots=['Drive','Chassis','Left','Right']
const file=(a,j)=>plans[names[a[j]]][slots[j]].file,position=(a,j)=>plans[names[a[0]]][slots[j]].position
const bytes=f=>fs.readFileSync(f),title=a=>names[a[0]]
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
fs.mkdirSync('Robots',{recursive:true})
for(let [i,n] of names.entries()){
 let blob=assemble([i,i,i,i])
 fs.writeFileSync('Robots/'+n.replaceAll(' ','')+'.glb',Buffer.from(await blob.arrayBuffer()))
}
