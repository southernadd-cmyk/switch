// Lists the repositories whose words the enhanced voice must know: every game the hub can show.
// A newly listed game is included by the next build, with no list to update here.
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {extendRegistry,hiddenGames,publishedGames,registry} from '../../catalogue.js';
const LIVE='https://southernadd-cmyk.github.io/switch/catalogue-index.json';

/** index: the discovered games in catalogue-index.json. The original games keep their order. */
export function gameRepos(index){
 if(!Array.isArray(index))throw Error('Invalid catalogue index');
 const games=[...extendRegistry(index),...publishedGames,...hiddenGames];
 return [...new Set(games.map(g=>g.path.split('/')[1]))];
}
export const originalRepos=registry.map(g=>g.path.split('/')[1]);

// The index built for this deployment when there is one, otherwise the published one.
async function readIndex(file='site/catalogue-index.json'){
 try{return JSON.parse(await readFile(file,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
 for(let attempt=1;;attempt++)try{
  const response=await fetch(LIVE,{cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error('Catalogue index HTTP '+response.status);
  return await response.json();
 }catch(e){if(attempt===3)throw e;await new Promise(r=>setTimeout(r,2000*attempt))}
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href)console.log(JSON.stringify({repos:gameRepos(await readIndex()),original:originalRepos}));
