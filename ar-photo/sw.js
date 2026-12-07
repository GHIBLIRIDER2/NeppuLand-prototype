'use strict';
const CACHE='rider-photo-v1';
const FILES=['./','./index.html','./style.css','./app.js','./mascot.svg'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)))});
self.addEventListener('activate',event=>{event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('rider-photo-')&&key!==CACHE)await caches.delete(key);await self.clients.claim()})())});
self.addEventListener('message',event=>{if(event.data==='CHECK_CACHE')event.waitUntil((async()=>{const cache=await caches.open(CACHE);const hits=await Promise.all(FILES.map(file=>cache.match(file)));event.ports[0]?.postMessage(hits.every(Boolean))})())});
self.addEventListener('fetch',event=>{const url=new URL(event.request.url);if(event.request.method!=='GET'||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;const allowed=FILES.map(file=>new URL(file,self.registration.scope).pathname);if(!allowed.includes(url.pathname))return;event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(url.pathname))||fetch(event.request)))});
