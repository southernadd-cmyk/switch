import {readFile,writeFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=process.argv[2]||'site';
const shell=['index.html','style.css','app.js','core.js','catalogue.js','protocol.js','favicon.svg','fonts/AtkinsonHyperlegible-Regular.woff2','fonts/AtkinsonHyperlegible-Bold.woff2','fonts/Kablammo.woff2'];
const files=[...shell,...(await readdir(join(root,'previews'))).filter(n=>n.endsWith('.webp')).sort().map(n=>'previews/'+n)];
const worker=join(root,'offline-worker.js'),source=await readFile(worker,'utf8');
assert.ok(source.includes('__BUILD_ID__'),'Expected unversioned worker template');
const hash=createHash('sha256').update(source);
const sizes={};
for(const path of files){const data=await readFile(join(root,path));hash.update(path).update(data);sizes[path]=data.length}
const id=hash.digest('hex').slice(0,16);
await writeFile(worker,source.replace('__BUILD_ID__',id));
const shellBytes=shell.reduce((n,p)=>n+sizes[p],0);
const previewBytes=files.filter(p=>p.startsWith('previews/')).map(p=>sizes[p]);
console.log(JSON.stringify({id,shellBytes,previewBytes:previewBytes.reduce((a,b)=>a+b,0),largestPreview:Math.max(0,...previewBytes),files:sizes},null,2));
assert.ok(shellBytes<=2*1024*1024,'Hub shell exceeds 2 MiB budget: '+shellBytes);
assert.ok(previewBytes.every(n=>n<=512*1024),'Individual preview exceeds 512 KiB budget');
