import {games,gameDescriptionSpeech,narrationChunks} from '../core.js';
import {pathToFileURL} from 'node:url';
// Enumerate every possible integer character limit used by narrationChunks,
// including arbitrary persisted speech rates, and both save-policy variants.
export function descriptionUtterances(entries=games){
 const result=new Set();
 for(const game of entries)for(const profileSaves of [undefined,1])for(const keyboardNavigation of [undefined,1]){
  const text=gameDescriptionSpeech({...game,profileSaves,keyboardNavigation});
  for(let limit=90;limit<=180;limit++){
   const rate=(limit+.01)/180;
   for(const chunk of narrationChunks(text,rate))result.add(chunk);
  }
 }
 return [...result].sort();
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(descriptionUtterances()));
