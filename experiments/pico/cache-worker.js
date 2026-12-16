// Register only after explicit opt-in. Same-origin, versioned experimental scope.
const CACHE='pico-experiment-v1';
const ASSETS=['index.html','engine.mjs','frontend.mjs','ort.wasm.min.mjs','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm','model.onnx','lexicon.json','vocab.json','labels.json','eleanor.bin','edith.bin','otis.bin','frank.bin'];
const urls=ASSETS.map(n=>new URL(n,self.registration.scope).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 try{await cache.addAll(urls.map(u=>new Request(u,{cache:'reload'})));await self.skipWaiting()}
 // addAll stores everything or nothing, so a failed update leaves earlier voices usable.
 catch(e){if(!(await cache.keys()).length)await caches.delete(CACHE);throw e}
})()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||!urls.includes(event.request.url))return;
 event.respondWith((async()=>{const cache=await caches.open(CACHE);return await cache.match(event.request)||fetch(event.request)})());
});
