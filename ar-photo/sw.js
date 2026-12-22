'use strict';
const PREFIX='ar-photo-',CACHE='ar-photo-v4-4-1-exhibition-theme';
const SHELL=['./exhibit-theme.css','./assets/orchid-wash.svg','./analytics.js','./analytics-core.js','./analytics-transport.js','./analytics-config.js','./image-target/index.html','./image-target/app.js','./image-target/card-interactions.js','./image-target/collision-overlay.js','./image-target/interaction-colors.js','./kiosk/photo-delivery.js','./image-target/pose-stability.js','./image-target/control-settings.js','./image-target/style.css','./image-target/cards.json','./image-target/assets/cards.mind','./vendor/mindar/mindar-image.prod.js','./vendor/mindar/controller-mGt1s8dJ.js','./vendor/mindar/ui-fBadYuor.js','./','./index.html','./visitor.css','./visitor.js','./photo-actions.js','./demo-options.js','./ar-backup.js','./media-format.js','./media-picker.js','./photo-lighting.js','./browser-world.js','./camera-focus.js','./tracking-state.js','./tracking-health.js','./surface-points.js','./pinch.js','./session-life.js','./visibility.js','./model-config.js','./startup-loader.js','./entry-device.js','./assets/start-photo.svg','./assets/system-ar.svg','./model-textures.js','./ground-ar.js','./ground-lock.js','./xr-photo.js','./standee-media.js','./assets/robot-poster.png'];
const FAST=['./ground-ar-4.4.0.min.js','./kiosk/vendor/three.module.js','./kiosk/vendor/three.core.js','./kiosk/vendor/GLTFLoader.js','./kiosk/vendor/utils/BufferGeometryUtils.js','./kiosk/vendor/utils/SkeletonUtils.js'];
const PREVIEW=['./vendor/model-viewer-4.4.0.min.js','./assets/robot-dance.glb'];
const ALLOWED=[...SHELL,...FAST,...PREVIEW,'./assets/standee-demo.usdz','./assets/robot-dance.usdz','./README.md','./CREDITS.md'].map(path=>new URL(path,self.registration.scope).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{try{const cache=await caches.open(CACHE);await Promise.allSettled(SHELL.map(path=>cache.add(path)))}catch{}await self.skipWaiting()})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if((key.startsWith(PREFIX)||key.startsWith('rider-photo-'))&&key!==CACHE&&key!=='ar-photo-world-sdk-v1')await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('message',event=>{if(!event.ports[0])return;event.waitUntil((async()=>{try{const cache=await caches.open(CACHE);if(event.data?.type==='CACHE_PREVIEW')await cache.addAll(PREVIEW);const hits=await Promise.all(PREVIEW.map(path=>cache.match(path)));event.ports[0].postMessage({ok:true,preview:hits.every(Boolean),version:CACHE})}catch(error){event.ports[0].postMessage({ok:false,error:String(error)})}})())});
// Cache failures must never turn a successful network response into a failed download.
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||event.request.headers.has('range'))return;
 const url=new URL(event.request.url);if(url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
 url.search='';url.hash='';
 if(!ALLOWED.includes(url.href)&&!url.pathname.startsWith(new URL('./vendor/xr8/',self.registration.scope).pathname)&&!url.pathname.startsWith(new URL('./assets/',self.registration.scope).pathname)&&!url.pathname.startsWith(new URL('./image-target/',self.registration.scope).pathname))return;
 event.respondWith((async()=>{
  let cache;
  try{cache=await caches.open(CACHE);const hit=await cache.match(url.href);if(hit)return hit}catch{}
  if(url.pathname.includes('/vendor/xr8/'))try{const sdk=await caches.open('ar-photo-world-sdk-v1'),hit=await sdk.match(url.href);if(hit)return hit}catch{}
  const response=await fetch(event.request);
  if(cache&&response.ok&&response.status===200){const copy=response.clone();event.waitUntil(Promise.resolve().then(()=>cache.put(url.href,copy)).catch(()=>{}))}
  return response;
 })());
});
