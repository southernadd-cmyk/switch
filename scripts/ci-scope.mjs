// Decides which checks a pull request needs from the files it changes. A file
// that is not listed here gets every check, so a forgotten rule costs time, not safety.
import {execFileSync} from 'node:child_process';
import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {publishedGameplayGames} from './gameplay-visual-probe.mjs';

// Unit tests, which always run, are enough for these.
const LIGHT=/^(favicon\.svg|social-preview\.svg|README\.md|accessibility\.md|LICENSE|docs\/.*|scripts\/build-branding\.sh|tests\/.*|[^/]+\.test\.m?js)$/;
// Changes in these two groups also get a quick check that the published voice can say the words.
// The hub's own screens and their checks: one real game shows that games still open,
// take switch presses and return. The nightly run plays every built-in game.
const SCREENS=/^(style\.css|app\.js|carers\.js|index\.html|offline-worker\.js|scripts\/(audit-(accessibility|hub|mobile-access|offline|switch-safety|switch-keys)|catalogue-page)\.mjs)$/;
// What games rely on, and the live checks themselves: every built-in game.
const GAMES=/^((core|catalogue|protocol)\.js|scripts\/(audit-(integration|published-gameplay|gameplay-text-fixture|(taxi|pipes|office|merlin|deadsignal)-keyboard)|gameplay-visual-probe|verify-gameplay-visual-reports)\.mjs)$/;

// Switch Cab drives in real time, so its two checks run on separate machines.
const LIVE=[
 {name:'Office',integration:'office',keyboard:'office'},
 {name:'Switch Cab',integration:'taxi',keyboard:''},
 {name:'Switch Cab keyboard',integration:'',keyboard:'taxi'},
 {name:'Dead Signal',integration:'deadsignal',keyboard:'deadsignal'},
 {name:'Pipes',integration:'pipes',keyboard:'pipes'},
 {name:'Merlin',integration:'merlin',keyboard:'merlin'}
].map(job=>({...job,gameplay:''})).concat(Object.keys(publishedGameplayGames).map(id=>({name:id+' gameplay',integration:'',keyboard:'',gameplay:id})));

// Where a game is listed: its details and genres, its entry, and its live check.
export const LISTING=['core.js','catalogue.js','scripts/gameplay-visual-probe.mjs','scripts/audit-published-gameplay.mjs'];
const STRING=`(?:'(?:[^'\\\\\\n]|\\\\.)*'|"(?:[^"\\\\\\n]|\\\\.)*")`;
/** A file's text without one game's listing. Only plain words are taken out, or the game's own case in the live check. */
function withoutListing(file,text,id){
 text=text.replaceAll('\r\n','\n');
 if(file==='scripts/audit-published-gameplay.mjs')return text.replace(new RegExp(`^    case '${id}':[^]*?^     break;\\n(?:^    \\}\\n)?`,'m'),'');
 const key=/^\w+$/.test(id)?`(?:'${id}'|\\b${id})`:`'${id}'`;
 const entry=file==='catalogue.js'?`\\{id:'${id}'(?:,\\w+:(?:${STRING}|true|\\{\\w+:${STRING}\\}))*\\}`:`${key}:(?:${STRING}|\\[(?:\\s|,|${STRING})*\\])`;
 return text.replace(new RegExp(`,\\s*${entry}|${entry}(?:,\\s*)?`,'g'),'');
}
/**
 * The games a change adds, if adding them is all it does; otherwise [].
 * Without the new games' listings, every file must be exactly as it was.
 * before, after: the text of each LISTING file.
 */
export function newGames(before,after,ids=Object.keys(publishedGameplayGames)){
 const listed=id=>new RegExp(`(?:'${id}'|\\b${id}):`).test(before['scripts/gameplay-visual-probe.mjs']);
 const added=ids.filter(id=>/^[\w-]+$/.test(id)&&!listed(id)),strip=(file,text)=>added.reduce((t,id)=>withoutListing(file,t,id),text);
 return LISTING.every(file=>strip(file,before[file])===strip(file,after[file]))?added:[];
}

/** files: changed paths, or null to run everything. added: games from newGames. */
export function scope(files,added=[]){
 const result=(heavy,games,voice)=>({heavy,games,voice,live:games==='all'?LIVE:games==='none'?[]:LIVE.filter(l=>l.name==='Pipes'||games==='new'&&added.includes(l.gameplay))});
 const rest=files?.filter(f=>!LIGHT.test(f));
 if(!files?.length||rest.some(f=>!SCREENS.test(f)&&!GAMES.test(f)))return result(true,'all','full');
 if(!rest.length)return result(false,'none','none');
 // Listing a game cannot change another one: play the new game, and one that was there before.
 if(added.length&&rest.every(f=>LISTING.includes(f)))return result(true,'new','quick');
 return rest.every(f=>SCREENS.test(f))?result(true,'one','quick'):result(true,'all','quick');
}

/** needs: GitHub's results for the jobs before `browser`. Returns why the change may not merge, or ''. */
export function blocked(needs){
 const result=job=>needs[job]?.result,test=needs.test?.outputs??{};
 if(result('test')!=='success')return 'test: '+result('test');
 if(test.heavy==='false')return '';
 if(test.heavy!=='true')return 'test did not say which checks to run';
 for(const job of ['site','screens','hub','live'])if(result(job)!=='success')return job+': '+result(job);
 // The full voice check may be skipped only when both of these say that the quick one was enough.
 const quick=test.voice==='quick'&&needs.screens.outputs?.voice==='quick';
 return result('voice')===(quick?'skipped':'success')?'':'voice: '+result('voice');
}

if(import.meta.url===pathToFileURL(process.argv[1]??'').href&&process.argv[2]==='gate'){
 const needs=JSON.parse(process.env.NEEDS),reason=blocked(needs);
 for(const [job,{result}] of Object.entries(needs))console.log(job+': '+result);
 if(reason){console.error('::error::Not ready to merge. '+reason);process.exitCode=1}
}else if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
 const event=process.env.EVENT;
 let decided;
 // main has already been checked as a pull request; publishing validates it again.
 if(event==='push')decided=scope(['README.md']);
 else{
  let files=null,added=[];
  // A pull request is checked out merged into main, so its first parent is main.
  if(event==='pull_request')try{files=execFileSync('git',['diff','--name-only','--no-renames','-z','HEAD^1','HEAD'],{encoding:'utf8'}).split('\0').filter(Boolean)}catch(e){console.error('Could not list changes, so running everything:',e.message)}
  if(files)try{
   const text=ref=>Object.fromEntries(LISTING.map(f=>[f,execFileSync('git',['show',ref+':'+f],{encoding:'utf8'})]));
   added=newGames(text('HEAD^1'),text('HEAD'));
  }catch(e){console.error('Could not tell whether this only lists a game:',e.message)}
  if(added.length)console.log('Only lists new games:',added);
  console.log('Changed files:',files??'(running everything)');
  decided=scope(files,added);
 }
 const lines=['heavy='+decided.heavy,'games='+decided.games,'voice='+decided.voice,'live='+JSON.stringify(decided.live)].join('\n')+'\n';
 console.log(lines);
 if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,lines);
}
