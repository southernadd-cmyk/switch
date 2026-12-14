import {readFile,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {games} from '../core.js';
import {extendRegistry} from '../catalogue.js';
const root=process.argv[2]||'site';
const branding=["favicon.png","apple-touch-icon.png","social-preview.png","fonts/Sniglet-Regular.ttf","fonts/Sniglet-ExtraBold.ttf","fonts/Sniglet-OFL.txt","fonts/AtkinsonHyperlegible-Regular.ttf","fonts/AtkinsonHyperlegible-Bold.ttf","fonts/AtkinsonHyperlegible-Italic.ttf","fonts/AtkinsonHyperlegible-BoldItalic.ttf","fonts/Atkinson-OFL.txt"];
const brandingOnly=process.argv.includes('--branding-only');
const files=brandingOnly?branding:[...branding,...games.map(g=>'previews/'+g.id+'.webp'),'catalogue-index.json'];
for(const file of files){const s=await stat(join(root,file));if(!s.isFile()||!s.size)throw Error('Missing or empty asset: '+file)}
if(!brandingOnly){
 const index=JSON.parse(await readFile(join(root,'catalogue-index.json'),'utf8'));
 if(!Array.isArray(index)||extendRegistry(index).length!==games.length+index.length)throw Error('Invalid discovered catalogue');
 for(const g of games){const b=await readFile(join(root,'previews',g.id+'.webp'));if(b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WEBP')throw Error('Invalid preview: '+g.id)}
}
console.log('Verified '+files.length+' reusable assets');
