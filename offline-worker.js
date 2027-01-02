// The launcher shell is cached here. Explicit downloads use independent game-scoped workers and caches.
const SHELL='switch-hub-shell-',VERSIONED=SHELL+'v3-',CACHE=VERSIONED+'__BUILD_ID__';
const base=new URL('./',self.location.href);
const MEDIA='switch-hub-media-v1',FONT='__FONT_HASH__';
const fontPath='fonts/Lexend.woff2',fontUrl=new URL(fontPath+'?asset='+FONT,base).href;
const files=['index.html','style.css','app.js','core.js','carers.js','catalogue.js','protocol.js','offline-games.js','favicon.svg'];
const urls=files.map(p=>new URL(p,base).href);
let previous;
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
async function mediaResponse(request,hash,limit=96*1024){
 const cache=await caches.open(MEDIA),hit=await cache.match(request.url);
 if(hit)return hit;
 const response=await fetch(request);
 if(!response.ok||response.type!=='basic')return response;
 const bytes=await response.clone().arrayBuffer();
 if(bytes.byteLength>limit||await digest(bytes)!==hash)return Response.error();
 try{
  await cache.put(request.url,response.clone());
  // Content-addressed copies survive shell revisions, but never grow without bound.
  const images=(await cache.keys()).filter(key=>new URL(key.url).pathname.includes('/previews/'));
  for(const key of images.slice(0,Math.max(0,images.length-100)))await cache.delete(key);
  const fonts=(await cache.keys()).filter(key=>new URL(key.url).pathname.endsWith('/Lexend.woff2'));
  for(const key of fonts.slice(0,Math.max(0,fonts.length-3)))await cache.delete(key);
 }catch{}
 return response;
}

self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 try{
  // Bypass the HTTP cache: two quick deployments can otherwise share stale files.
  await cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})));
  // The unchanged font lives in a content-addressed cache, shared by releases.
  let face=await mediaResponse(new Request(fontUrl),FONT,256*1024);
  if(!face.ok)face=await mediaResponse(new Request(fontUrl,{cache:'reload'}),FONT,256*1024);
  if(!face.ok)throw Error('Incomplete Hub font deployment');
  // A host can briefly serve files from adjacent deployments even on a cache
  // bypass. Keep the running shell if any of the replacement's code is stale.
  const marker='hub shell '+CACHE.slice(VERSIONED.length);
  for(const url of urls.filter(url=>/\.(?:html|css|js)$/.test(url))){
   const response=await cache.match(url);
   if(!(await response.text()).includes(marker))throw Error('Incomplete Hub shell deployment');
  }
 }catch(error){await caches.delete(CACHE);throw error}
 // The replacement is complete. Do not wait for every Hub tab to close, and
 // do not navigate open tabs: one may contain a game in progress.
 await self.skipWaiting();
})()));
async function previousCache(){
 return (await caches.keys()).filter(key=>key.startsWith(SHELL)&&key!==CACHE).at(-1);
}
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 previous=await previousCache();
 // The new controller can take over while an older document is still loading.
 // Keep the preceding snapshot for its in-flight stylesheet/module/font requests.
 for(const key of await caches.keys())if(key.startsWith(SHELL)&&key!==CACHE&&key!==previous)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const req=e.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==base.origin||!url.pathname.startsWith(base.pathname))return;
 const path=url.pathname.slice(base.pathname.length);
 const legacyFont=/^fonts\/(?:Lexend|Mooli-Regular)\.woff2$/.test(path);
 const asset=(files.includes(path)&&path!=='index.html')||legacyFont;
 const fingerprint=url.searchParams.get('asset');
 const hashedMedia=(path===fontPath||/^previews\/[a-zA-Z0-9_-]+\.webp$/.test(path))&&/^[a-f0-9]{64}$/.test(fingerprint??'');
 if(hashedMedia){e.respondWith(mediaResponse(req,fingerprint,path===fontPath?256*1024:96*1024).catch(()=>Response.error()));return}
 const navigation=req.mode==='navigate'&&(path===''||path==='index.html');
 const optional=/^previews\/[a-zA-Z0-9_-]+\.webp$/.test(path);
 if(!asset&&!navigation&&!optional)return;
 e.respondWith((async()=>{
  if(asset){
   const version=url.searchParams.get('shell');
   const key=new URL(path,base).href;
   if(version){
    // Never substitute bytes from a different build for a versioned shell asset.
    if(!/^[a-f0-9]{16}$/.test(version))return fetch(req);
    const held=await caches.match(key,{cacheName:VERSIONED+version});
    if(held)return held;
    // A navigation can load a newer deployment than this worker holds yet. The
    // URL names its own build, so the host's copy is that build's asset.
    try{return await fetch(req)}catch{return Response.error()}
   }
   // Bridge the rollout: the already-deployed v2 HTML has unversioned links.
   const legacy=previous??await previousCache();
   if(legacy?.startsWith(SHELL+'v2-')){
    const old=await caches.match(key,{cacheName:legacy});
    if(old)return old;
   }
   return await caches.match(key,{cacheName:CACHE})||(path===fontPath?await caches.match(fontUrl,{cacheName:MEDIA}):null)||fetch(req);
  }
  const cache=await caches.open(CACHE);
  if(navigation){
   // The launcher document decides which shell the player runs, so a returning
   // visit must not open a superseded one. Ask the host every time; the cached
   // shell is the answer when the host cannot give one. The cached copy is not
   // replaced here: it belongs to this worker's build and keeps the offline
   // shell matched to the assets stored beside it.
   const key=new URL('index.html',base).href;
   try{
    const response=await fetch(req,{cache:'no-store',signal:AbortSignal.timeout(5000)});
    if(response.ok&&response.type==='basic')return response;
    return await cache.match(key)||response;
   }catch{return await cache.match(key)||Response.error()}
  }
  const key=url.href;
  const hit=await cache.match(key);
  if(hit)return hit;
  try{
   const response=await fetch(req);
   if(response.ok&&response.type==='basic'&&optional)try{await cache.put(key,response.clone())}catch{}
   return response;
  }catch{
   // Offline catalogue records predate content-addressed cover hints. If the
   // exact unversioned request was not cached, use the latest already-verified
   // preview for this same game path. Never substitute another path or a
   // different hash for a content-addressed request.
   if(optional){
    const media=await caches.open(MEDIA);
    const matches=(await media.keys()).filter(key=>{
     const candidate=new URL(key.url);
     return candidate.origin===url.origin&&candidate.pathname===url.pathname&&/^[a-f0-9]{64}$/.test(candidate.searchParams.get('asset')??'');
    });
    if(matches.length){const hit=await media.match(matches.at(-1));if(hit)return hit}
   }
   return Response.error()
  }
 })());
});
