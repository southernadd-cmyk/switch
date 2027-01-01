import {readFile,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {games} from '../core.js';
import {extendRegistry,hubCoverIds} from '../catalogue.js';
import {validAchievementId} from '../core.js';
import {createHash} from 'node:crypto';
const root=process.argv[2]||'site';
const branding=["favicon.png","apple-touch-icon.png","social-preview.png","fonts/Lexend.woff2","fonts/Lexend-OFL.txt","fonts/Mooli-Regular.woff2","fonts/Mooli-OFL.txt"];
const brandingOnly=process.argv.includes('--branding-only');
const files=brandingOnly?branding:[...branding,...games.map(g=>'previews/'+g.id+'.webp'),'catalogue-index.json','cover-index.json','catalogue-snapshot.json','offline-games.js'];
for(const file of files){const s=await stat(join(root,file));if(!s.isFile()||!s.size)throw Error('Missing or empty asset: '+file)}
if(!brandingOnly){
 const index=JSON.parse(await readFile(join(root,'catalogue-index.json'),'utf8'));
 if(!Array.isArray(index)||extendRegistry(index).length!==games.length+index.length)throw Error('Invalid discovered catalogue');
 const snapshot=JSON.parse(await readFile(join(root,'catalogue-snapshot.json'),'utf8'));
 if(snapshot.schemaVersion!==1||!Array.isArray(snapshot.manifests)||!Array.isArray(snapshot.discovery)||(await stat(join(root,'catalogue-snapshot.json'))).size>512*1024+1)throw Error('Invalid catalogue snapshot');
 const optimized=JSON.parse(await readFile(join(root,'cover-index.json'),'utf8'));
 if(optimized.schemaVersion!==1||!Array.isArray(optimized.covers))throw Error('Invalid optimized cover index');
 const ids=new Set();
 for(const cover of optimized.covers){
  if(!validAchievementId(cover.id)||ids.has(cover.id)||!Number.isInteger(cover.width)||cover.width<1||cover.width>960||!Number.isInteger(cover.height)||cover.height<1||cover.height>720)throw Error('Invalid optimized cover entry');
  ids.add(cover.id);
  const b=await readFile(join(root,'previews',cover.id+'.webp'));
  if(b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WEBP'||b.length>96*1024||b.length!==cover.bytes||createHash('sha256').update(b).digest('hex')!==cover.sha256)throw Error('Invalid optimized cover: '+cover.id);
 }
 for(const id of hubCoverIds)if(!ids.has(id))throw Error('Required Hub preview missing: '+id);
}
console.log('Verified '+files.length+' reusable assets');
