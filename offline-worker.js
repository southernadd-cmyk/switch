// Only the launcher shell is cached. Games and optional voice assets have independent lifecycles.
const CACHE='switch-hub-shell-v2-__BUILD_ID__';
const base=new URL('./',self.location.href);
const files=['index.html','style.css','app.js','core.js','catalogue.js','protocol.js','favicon.svg','fonts/AtkinsonHyperlegible-Regular.woff2','fonts/AtkinsonHyperlegible-Bold.woff2','fonts/Kablammo.woff2'];
const urls=files.map(p=>new URL(p,base).href);
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 // Bypass the HTTP cache: hosting allows ten minutes of reuse, so two quick
 // deployments could otherwise store the old files under the new version.
 await cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})));
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('switch-hub-shell-')&&key!==CACHE)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const req=e.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==base.origin||!url.pathname.startsWith(base.pathname))return;
 const path=url.pathname.slice(base.pathname.length);
 const shell=urls.includes(url.href);
 const navigation=req.mode==='navigate'&&(path===''||path==='index.html');
 const optional=/^previews\/[a-zA-Z0-9_-]+\.webp$/.test(path);
 if(!shell&&!navigation&&!optional)return;
 // Use one coherent installed shell until the next service-worker activation.
 e.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const key=navigation?new URL('index.html',base).href:url.href;
  const hit=await cache.match(key);
  if(hit)return hit;
  try{
   const response=await fetch(req);
   if(response.ok&&response.type==='basic'&&optional)try{await cache.put(key,response.clone())}catch{}
   return response;
  }catch{return hit||Response.error()}
 })());
});
