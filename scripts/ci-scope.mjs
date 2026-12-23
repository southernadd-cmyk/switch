// Decides which checks a pull request needs from the files it changes. A file
// that is not listed here gets every check, so a forgotten rule costs time, not safety.
import {execFileSync} from 'node:child_process';
import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

// Unit tests, which always run, are enough for these.
const LIGHT=/^(favicon\.svg|social-preview\.svg|README\.md|accessibility\.md|LICENSE|docs\/.*|scripts\/build-branding\.sh|tests\/.*|[^/]+\.test\.m?js)$/;
// Looks only: the hub's own screens, and one real game to check the frame it is played in.
const STYLE=/^style\.css$/;
// Hub behaviour and wording: every live game, and a quick check that the published voice can say the words.
const HUB=/^((app|core|catalogue|protocol|offline-worker)\.js|index\.html|scripts\/(audit-(accessibility|hub|integration|mobile-access|offline|switch-safety|switch-keys|gameplay-text-fixture|(taxi|pipes|office|merlin|deadsignal)-keyboard)|catalogue-page|gameplay-visual-probe|verify-gameplay-visual-reports)\.mjs)$/;

// Switch Cab drives in real time, so its two checks run on separate machines.
const LIVE=[
 {name:'Office',integration:'office',keyboard:'office'},
 {name:'Switch Cab',integration:'taxi',keyboard:''},
 {name:'Switch Cab keyboard',integration:'',keyboard:'taxi'},
 {name:'Dead Signal',integration:'deadsignal',keyboard:'deadsignal'},
 {name:'Pipes',integration:'pipes',keyboard:'pipes'},
 {name:'Merlin',integration:'merlin',keyboard:'merlin'}
];

/** files: changed paths, or null to run everything. */
export function scope(files){
 const result=(heavy,games,voice)=>({heavy,games,voice,live:games==='all'?LIVE:games==='one'?LIVE.filter(l=>l.name==='Pipes'):[]});
 const rest=files?.filter(f=>!LIGHT.test(f));
 if(!files?.length||rest.some(f=>!STYLE.test(f)&&!HUB.test(f)))return result(true,'all','full');
 if(!rest.length)return result(false,'none','none');
 return rest.every(f=>STYLE.test(f))?result(true,'one','quick'):result(true,'all','quick');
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
  let files=null;
  // A pull request is checked out merged into main, so its first parent is main.
  if(event==='pull_request')try{files=execFileSync('git',['diff','--name-only','--no-renames','-z','HEAD^1','HEAD'],{encoding:'utf8'}).split('\0').filter(Boolean)}catch(e){console.error('Could not list changes, so running everything:',e.message)}
  console.log('Changed files:',files??'(running everything)');
  decided=scope(files);
 }
 const lines=['heavy='+decided.heavy,'games='+decided.games,'voice='+decided.voice,'live='+JSON.stringify(decided.live)].join('\n')+'\n';
 console.log(lines);
 if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,lines);
}
