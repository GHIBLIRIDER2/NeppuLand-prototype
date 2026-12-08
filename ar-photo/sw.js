'use strict';
const PREFIX='ar-photo-',CACHE='ar-photo-v3-3-0-required-hit-test';
const SHELL=['./','./index.html','./style.css','./app.js','./assets/robot-poster.png'];
const PREVIEW=['./vendor/model-viewer-4.4.0.min.js','./assets/robot-dance.glb'];
const ALLOWED=[...SHELL,...PREVIEW,'./assets/robot-dance.usdz','./README.md','./CREDITS.md'].map(path=>new URL(path,self.registration.scope).href);
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if((key.startsWith(PREFIX)||key.startsWith('rider-photo-'))&&key!==CACHE)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('message',event=>{if(!event.ports[0])return;event.waitUntil((async()=>{try{const cache=await caches.open(CACHE);if(event.data?.type==='CACHE_PREVIEW')await cache.addAll(PREVIEW);const hits=await Promise.all(PREVIEW.map(path=>cache.match(path)));event.ports[0].postMessage({ok:true,preview:hits.every(Boolean),version:CACHE})}catch(error){event.ports[0].postMessage({ok:false,error:String(error)})}})())});
self.addEventListener('fetch',event=>{if(event.request.method!=='GET')return;const url=new URL(event.request.url);if(url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;url.search='';url.hash='';if(!ALLOWED.includes(url.href))return;event.respondWith((async()=>{const cache=await caches.open(CACHE),cached=await cache.match(url.href);if(cached)return cached;const response=await fetch(event.request);if(response.ok&&response.status===200&&!event.request.headers.has('range'))await cache.put(url.href,response.clone());return response})())});
