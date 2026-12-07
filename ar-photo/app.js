'use strict';
const $=id=>document.getElementById(id);
const model=$('character');
const metrics=new Map();
const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const isAndroid=/Android/i.test(navigator.userAgent);
let loaded=false,loading=false,xrSupported=false,registration=null;
function metric(name,value){metrics.set(name,value);$('metrics').replaceChildren(...[...metrics].flatMap(([key,val])=>{const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=key;dd.textContent=val;return[dt,dd]}))}
const elapsed=()=>`${Math.round(performance.now())} ms`;
function status(message){$('status').textContent=message}
metric('版本','v3 · 動畫平面 AR');metric('介面就緒（自導覽）',elapsed());
metric('目前來源',window.isSecureContext?'安全來源':'非安全來源，AR 需要 HTTPS');
const fileURL=new URL('assets/robot-dance.glb',location.href);fileURL.hash='';
const fallbackURL=new URL('./?ar-fallback=1#android-help',location.href);
const params=new URLSearchParams({file:fileURL.href,mode:'ar_preferred',title:'動畫角色合照',resizable:'true',enable_vertical_placement:'false'});
$('android-ar').href=`intent://arvr.google.com/scene-viewer/1.0?${params}#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(fallbackURL.href)};end;`;
if(isIOS){$('android-ar').classList.add('secondary');$('device-note').textContent='偵測到 iPhone／iPad。請用 Safari 開啟 Apple AR，動畫 USDZ 會在系統檢視器播放。'}
else if(isAndroid){$('ios-ar').classList.add('secondary');$('device-note').textContent='偵測到 Android。建議先用系統 AR 檢視器拍合照；也可展開下方的網頁 WebXR 模式。'}
else{for(const id of ['ios-ar','android-ar'])$(id).classList.add('secondary');$('device-note').textContent='目前是桌面或未辨識的裝置。可播放 3D 動畫；地面 AR 與合照請在手機開啟同一個 HTTPS 網址。'}
function nativeClick(event,platform){if(!window.isSecureContext||location.protocol!=='https:'){event.preventDefault();status('系統 AR 請使用可公開下載模型的 HTTPS 網址；本機預覽只驗證 3D 展示。');return}if(platform==='ios'&&!isIOS){event.preventDefault();status('此入口使用 Apple AR Quick Look，請在 iPhone／iPad Safari 開啟本頁。');return}if(platform==='android'&&!isAndroid){event.preventDefault();status('此入口使用 Android Scene Viewer，請在 Android Chrome 開啟本頁。');return}metric('系統 AR 啟動請求（自導覽）',elapsed());status('已請求開啟系統 AR。請掃描地面並放置角色；只有純色背景的模型預覽不代表 AR 已成功。合照用檢視器快門或系統截圖。')}
$('ios-ar').addEventListener('click',e=>nativeClick(e,'ios'));
$('android-ar').addEventListener('click',e=>nativeClick(e,'android'));
if(new URLSearchParams(location.search).has('ar-fallback')){status('系統 AR 未能啟動。請確認 Google app、Google Play Services for AR 與機型支援；可改試下方 WebXR，或先播放 3D 預覽。');$('android-help').open=true}
function updateXRButton(){const button=$('webxr');button.disabled=!loaded||!xrSupported;if(!xrSupported)button.textContent='此裝置未提供網頁 immersive-ar';else if(!loaded)button.textContent='請先播放 3D 預覽';else button.textContent='開始網頁地面 AR'}
async function checkXR(){try{xrSupported=!!(window.isSecureContext&&navigator.xr&&await navigator.xr.isSessionSupported('immersive-ar'));metric('WebXR immersive-ar',xrSupported?'可請求，仍需實機驗證':'不可用')}catch{xrSupported=false;metric('WebXR immersive-ar','檢查失敗')}updateXRButton()}checkXR();
let previewStart=0;
model.addEventListener('load',()=>{loaded=true;loading=false;$('progress').hidden=true;$('load-preview').hidden=true;$('pause').disabled=false;$('reset-view').disabled=false;metric('角色引擎＋模型載入',`${Math.round(performance.now()-previewStart)} ms`);metric('模型動畫',model.availableAnimations.join(', ')||'未找到動畫');$('scene-label').textContent='3D 動畫預覽 · 不是相機畫面';if(matchMedia('(prefers-reduced-motion: reduce)').matches){model.pause();$('pause').textContent='播放動畫'}updateXRButton();status('3D 角色已就緒。真正的地面放置請選擇手機 AR 入口。')});
function previewError(message){loading=false;loaded=false;$('progress').hidden=true;$('load-preview').hidden=false;$('load-preview').disabled=false;status(message);updateXRButton()}
model.addEventListener('error',()=>previewError('3D 模型載入失敗。請保持連網重試，或檢查 assets/robot-dance.glb 是否已部署。'));
$('load-preview').onclick=async()=>{if(loading||loaded)return;loading=true;previewStart=performance.now();$('load-preview').disabled=true;$('load-preview').hidden=true;$('progress').hidden=false;status('載入本地 3D 引擎與動畫角色…');try{await import('./vendor/model-viewer-4.4.0.min.js');await customElements.whenDefined('model-viewer');model.dismissPoster();}catch(error){previewError('3D 引擎載入失敗。請重新整理後重試，並確認 vendor/ 已部署。')}};
$('pause').onclick=()=>{if(!loaded)return;metric('動畫時間／長度',`${model.currentTime.toFixed(2)} / ${model.duration.toFixed(2)} 秒`);if(model.paused){model.play();$('pause').textContent='暫停動畫'}else{model.pause();$('pause').textContent='播放動畫'}};
$('reset-view').onclick=()=>{model.cameraOrbit='0deg 78deg 3m';model.cameraTarget='0m 0.55m 0m';model.jumpCameraToGoal()};
$('webxr').onclick=async()=>{if(!loaded||!xrSupported)return;if(location.protocol!=='https:'){status('手機 WebXR 請使用 HTTPS 網址。');return}try{metric('WebXR 啟動請求（自導覽）',elapsed());status('等待 AR 權限，請緩慢移動手機掃描地面。');await model.activateAR()}catch(error){status('WebXR 無法啟動或權限未取得。請改用系統 AR 入口，或確認手機支援平面定位。')}};
model.addEventListener('ar-status',event=>{const value=event.detail.status;metric('WebXR 階段',value);if(value==='object-placed'){status('已收到 WebXR 角色放置事件。合照請使用手機系統截圖。');metric('WebXR 放置（自導覽）',elapsed())}else if(value==='session-started')status('AR 已開始；緩慢移動手機，讓系統找到地面。');else if(value==='failed')status('AR 啟動失敗，請改試系統 AR 或檢查權限與機型。');else if(value==='not-presenting')status('已離開網頁 AR，返回 3D 預覽。')});
model.addEventListener('ar-tracking',event=>{metric('WebXR 追蹤',event.detail.status);if(event.detail.status==='not-tracking')status('空間追蹤暫時遺失，請增加光線並緩慢移動手機。')});
document.querySelector('.xr-bar').addEventListener('beforexrselect',event=>event.preventDefault());
// The slot's click bubbles to model-viewer's own supported exit handler.
$('exit-xr').addEventListener('click',()=>status('正在離開網頁 AR…'));
const poster=$('poster');function posterMetric(){metric('角色海報就緒（自導覽）',elapsed())}if(poster.complete&&poster.naturalWidth)posterMetric();else poster.addEventListener('load',posterMetric,{once:true});
window.addEventListener('load',()=>{metric('頁面 load（自導覽）',elapsed());setTimeout(()=>{const entries=performance.getEntriesByType('resource').filter(entry=>entry.name.startsWith(location.origin));metric('已知子資源傳輸量',`${Math.round(entries.reduce((sum,entry)=>sum+entry.transferSize,0)/1024)} KB（不含主頁／系統 AR）`)},0)});
function workerRequest(worker,type,timeout=60000){return new Promise((resolve,reject)=>{const channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();reject(new Error('timeout'))},timeout);channel.port1.onmessage=event=>{clearTimeout(timer);channel.port1.close();event.data.ok?resolve(event.data):reject(new Error(event.data.error||'cache failed'))};worker.postMessage({type},[channel.port2])})}
if('serviceWorker'in navigator&&window.isSecureContext){navigator.serviceWorker.register('./sw.js',{scope:'./'}).then(async reg=>{registration=reg;await navigator.serviceWorker.ready;const worker=reg.active||navigator.serviceWorker.controller;if(worker){const state=await workerRequest(worker,'STATUS');$('cache-status').textContent=state.preview?'網頁與 3D 預覽素材已快取。':'網頁已快取；3D 素材可另外準備。'}}).catch(()=>$('cache-status').textContent='網站快取無法啟用，請保持連網。')}else $('cache-status').textContent='此來源／瀏覽器無法啟用離線快取。';
$('offline').onclick=async()=>{const button=$('offline');button.disabled=true;try{const worker=registration?.active||navigator.serviceWorker.controller;if(!worker)throw new Error('no worker');$('cache-status').textContent='下載並快取本地引擎、模型與海報…';await workerRequest(worker,'CACHE_PREVIEW');$('cache-status').textContent='離線 3D 預覽素材已備妥。系統 AR 仍請保持連網。';metric('離線預覽完成（自導覽）',elapsed())}catch{$('cache-status').textContent='離線素材準備未完成，請保持連網重試。'}finally{button.disabled=false}};
