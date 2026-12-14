import test from 'node:test';import assert from 'node:assert/strict';import {registry,validate,loadCatalogue} from '../catalogue.js';
const origin='https://southernadd-cmyk.github.io',entry=registry[0],raw={schemaVersion:1,id:entry.id,title:'Office',description:'Wrestling',version:'1.0',launchPath:'./',image:'cover.png',standalone:true,hubs:{switch:true,benny:true}};
test('valid manifest updates metadata and confines paths',()=>{const g=validate(raw,entry,origin);assert.equal(g.title,'Office');assert.equal(g.path,entry.path);assert.equal(g.image,origin+entry.path+'cover.png')});
test('opt out is respected',()=>assert.equal(validate({...raw,hubs:{switch:false,benny:true}},entry,origin),null));
test('reject invalid identity and external or sibling launch',()=>{for(const patch of [{id:'other'},{launchPath:'https://other.com/'},{launchPath:'/taxi/'},{image:'../cover.png'},{hubs:{switch:'yes',benny:true}}])assert.throws(()=>validate({...raw,...patch},entry,origin))});
test('missing manifests retain legacy entries',async()=>assert.equal((await loadCatalogue(origin,async()=>({status:404}))).filter(g=>g.legacy).length,5));
test('errors fail closed rather than launching stale entries',async()=>assert.ok((await loadCatalogue(origin,async()=>{throw Error('offline')})).every(g=>g.unavailable)));
test('published opt-out hides game',async()=>{const list=await loadCatalogue(origin,async url=>url.pathname===entry.manifest?{ok:true,json:async()=>({...raw,hubs:{switch:false,benny:true}})}:{status:404});assert.equal(list.length,4)});

test('optional achievement declarations are validated',()=>{
 const a={id:'first-fare',title:'First fare',description:'Deliver a passenger.'};
 assert.deepEqual(validate({...raw,achievements:[a]},entry,origin).achievements,[a]);
 assert.deepEqual(validate(raw,entry,origin).achievements,[]);
 for(const achievements of [[a,a],[{...a,id:'bad id'}],[{...a,title:''}],{}])assert.throws(()=>validate({...raw,achievements},entry,origin));
});
