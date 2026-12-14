import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {games} from '../core.js';
import {extendRegistry} from '../catalogue.js';
const root=process.argv[2]||'site';
const index=JSON.parse(await readFile(join(root,'catalogue-index.json'),'utf8'));
if(!Array.isArray(index)||extendRegistry(index).length!==games.length+index.length)throw Error('Invalid discovered catalogue');
for(const g of games){
 const b=await readFile(join(root,'previews',g.id+'.webp'));
 if(b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WEBP')throw Error('Invalid preview: '+g.id);
}
console.log('Verified independent game previews and catalogue');
