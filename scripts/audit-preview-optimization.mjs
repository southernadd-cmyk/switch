// Exercise the real converter and the manifest-driven build without relying on
// network timing. Run in CI's image-tool-equipped build job.
import {mkdtemp,mkdir,copyFile,writeFile,readFile,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {hubCoverIds,withHubPreviews,coverSources} from '../catalogue.js';
import {buildHubPreviews,previewLimits} from './optimize-previews.mjs';
const root=await mkdtemp(join(tmpdir(),'hub-cover-test-'));
try{
 const dir=join(root,'previews');await mkdir(dir);
 for(const id of hubCoverIds)await copyFile('previews/clockwork-nightingale.webp',join(dir,id+'.webp'));
 const large=join(root,'large.png');
 execFileSync('convert',['previews/clockwork-nightingale.webp','-resize','200%',large]);
 const source=await readFile(large),origin='https://southernadd-cmyk.github.io',image=origin+'/preview-fixture/cover.png',manifest=origin+'/preview-fixture/hub.config.json';
 await writeFile(join(root,'catalogue-index.json'),JSON.stringify([{id:'preview-fixture',path:'/preview-fixture/'}]));
 let downloads=0,version='1',optIn=true,unavailable=false;
 const fetcher=async(url)=>{
  if(url===manifest){
   if(unavailable)return new Response('',{status:503});
   return Response.json({schemaVersion:1,id:'preview-fixture',title:'Preview fixture',description:'Fixture',version,launchPath:'./',image:'cover.png',standalone:true,hubs:{switch:optIn,benny:false}});
  }
  if(url===image){downloads++;return new Response(source)}
  return new Response('',{status:404});
 };
 const first=await buildHubPreviews(root,{fetcher});
 assert.equal(first.covers.length,hubCoverIds.size+1);assert.equal(downloads,1);
 const cover=first.covers.find(g=>g.id==='preview-fixture');assert.ok(cover.bytes<=previewLimits.bytes&&cover.bytes<source.length);
 assert.ok(cover.width<=previewLimits.width&&cover.height<=previewLimits.height);
 const [entry]=withHubPreviews([{id:'preview-fixture',path:'/preview-fixture/'}],{schemaVersion:1,covers:first.covers},origin);
 assert.deepEqual(coverSources({...entry,image}),['previews/preview-fixture.webp?asset='+cover.sha256,image]);
 assert.deepEqual(coverSources({...entry,image:origin+'/preview-fixture/changed.png'}),[origin+'/preview-fixture/changed.png']);
 const warm=await buildHubPreviews(root,{fetcher});assert.equal(warm.changed,false);assert.equal(downloads,1);
 // A transient manifest outage preserves the checked copy, not a 404.
 unavailable=true;const stale=await buildHubPreviews(root,{fetcher});assert.equal(stale.changed,false);assert.equal(downloads,1);
 unavailable=false;version='2';const updated=await buildHubPreviews(root,{fetcher});assert.equal(updated.changed,true);assert.equal(downloads,2);
 optIn=false;const removed=await buildHubPreviews(root,{fetcher});assert.equal(removed.covers.length,hubCoverIds.size);
 await assert.rejects(access(join(dir,'preview-fixture.webp')));
 console.log('PASS actual raster optimization, warm cache, outage, manifest revision, opt-out and original fallback');
}finally{await rm(root,{recursive:true,force:true})}
