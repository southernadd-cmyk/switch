import {readFile,writeFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=process.argv[2]||'site';
const shell=['index.html','style.css','app.js','core.js','catalogue.js','protocol.js','favicon.svg','fonts/Lexend.woff2','fonts/Mooli-Regular.woff2'];
const files=[...shell,'cover-index.json',...(await readdir(join(root,'previews'))).filter(n=>n.endsWith('.webp')).sort().map(n=>'previews/'+n)];
const worker=join(root,'offline-worker.js'),source=await readFile(worker,'utf8');
assert.ok(source.includes('__BUILD_ID__'),'Expected unversioned worker template');
const hash=createHash('sha256').update(source).update(await readFile(new URL(import.meta.url)));
const sizes={};
for(const path of files){const data=await readFile(join(root,path));hash.update(path).update(data);sizes[path]=data.length}
const id=hash.digest('hex').slice(0,16);
// Pin each page's shell dependencies to its navigation snapshot, even if an
// updated worker takes control between the HTML response and its asset requests.
const references={
 'index.html':[/((?:href|src)="(?:app\.js|style\.css|favicon\.svg|fonts\/[^"?]+\.woff2))"/g,'"'],
 'style.css':[/((?:url\('fonts\/[^'?]+\.woff2))'/g,"'"],
 'core.js':[],
 'app.js':[/((?:from '\.\/(?:core|catalogue|protocol)\.js))'/g,"'"],
 'catalogue.js':[/((?:from '\.\/core\.js))'/g,"'"],
 'protocol.js':[/((?:from '\.\/core\.js))'/g,"'"]
};
for(const [path,[pattern,quote]] of Object.entries(references)){
 const file=join(root,path),original=await readFile(file,'utf8');
 const stamped=pattern?original.replace(pattern,'$1?shell='+id+quote):original;
 const marker='hub shell '+id;
 const versioned=path==='index.html'?stamped+'\n<!-- '+marker+' -->\n':'/* '+marker+' */\n'+stamped;
 sizes[path]=Buffer.byteLength(versioned);
 await writeFile(file,versioned);
}
await writeFile(worker,source.replace('__BUILD_ID__',id));
const shellBytes=shell.reduce((n,p)=>n+sizes[p],0);
const previewBytes=files.filter(p=>p.startsWith('previews/')).map(p=>sizes[p]);
console.log(JSON.stringify({id,shellBytes,previewBytes:previewBytes.reduce((a,b)=>a+b,0),largestPreview:Math.max(0,...previewBytes),files:sizes},null,2));
assert.ok(shellBytes<=2*1024*1024,'Hub shell exceeds 2 MiB budget: '+shellBytes);
assert.ok(previewBytes.every(n=>n<=96*1024),'Individual preview exceeds 96 KiB budget');
