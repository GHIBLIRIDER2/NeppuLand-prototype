import {downloadAssets,bounded} from './startup-loader.js';
const $=id=>document.getElementById(id),start=$('start'),note=$('visitor-status'),fallback=$('fallback');
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
const modelOptions=window.ARPhotoModel||{};
const checks={version:'3.4.3',interfaceReady:Math.round(performance.now())};let blob,url;
function say(t){note.textContent=t}function check(k,v){checks[k]=v;console.info('[AR]',k,v)}
function onPhoto(value){blob=value;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(blob);$('photo-image').src=url;$('download-photo').href=url;$('photo-preview').hidden=false;$('save-status').textContent='';check('photoBytes',blob.size)}
$('retake').onclick=()=>{$('photo-preview').hidden=true};$('save-photo').onclick=async()=>{if(!blob)return;const file=new File([blob],'AR-photo.jpg',{type:'image/jpeg'});try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:'我的 AR 合照'});$('save-status').textContent='請在系統選單選擇儲存或分享。'}else{$('download-photo').click();$('save-status').textContent='已送出下載，請查看下載項目。'}}catch(e){if(e.name!=='AbortError'){$('download-photo').hidden=false;$('save-status').textContent='請點「下載照片」。'}}};
const ios=window.__arDevice==='ios',mobile=window.__arDevice==='android'||ios;
if(ios){start.hidden=true;$('ios-start').hidden=false;say('讓小夥伴站到你身旁。')}
else if(!mobile){start.disabled=false;start.textContent='開始拍照';start.onclick=()=>location.assign('kiosk/?mode=auto')}
else{
 let loading=false;
 async function prepare(){
  if(loading)return;loading=true;const began=performance.now(),controller=new AbortController();let moduleURL,timer;const loadingUI=$('loading-ui'),progress=$('load-progress'),label=$('load-label'),elapsed=$('load-elapsed');
  start.hidden=false;start.disabled=true;start.textContent='準備中…';loadingUI.hidden=false;progress.value=0;label.textContent='連線並檢查裝置…';fallback.hidden=true;
  timer=setInterval(()=>{const seconds=Math.floor((performance.now()-began)/1000);elapsed.textContent='已等待 '+seconds+' 秒';if(seconds>=8)elapsed.textContent+=' · 連線較慢，仍在準備中';},500);
  try{
   if(!isSecureContext||!navigator.xr)throw Error('此裝置請使用一般相機合照。');
   const supported=navigator.xr.isSessionSupported('immersive-ar').then(ok=>{if(!ok)throw Error('此裝置請使用一般相機合照。');return ok});
   const files=downloadAssets([{url:'./ground-ar-3.4.3.min.js',bytes:649022},{url:modelOptions.glb||'./assets/robot-dance.glb',bytes:modelOptions.glbBytes??null}],{signal:controller.signal,onProgress:({loaded,total})=>{if(total){const percent=Math.min(100,Math.floor(loaded/total*100));progress.value=percent;label.textContent='下載角色與拍照功能 '+percent+'%';}else{progress.removeAttribute('value');label.textContent='正在下載 · 已收到 '+Math.round(loaded/1024)+' KB';}}});
   const task=(async()=>{const [,buffers]=await Promise.all([supported,files]);controller.signal.throwIfAborted();progress.value=100;label.textContent='下載完成，正在準備角色…';moduleURL=URL.createObjectURL(new Blob([buffers[0]],{type:'text/javascript'}));const {createGroundAR}=await import(moduleURL);controller.signal.throwIfAborted();await createGroundAR({button:start,check,say,onPhoto,modelData:buffers[1],signal:controller.signal,modelOptions});controller.signal.throwIfAborted();})();
   await bounded(task,25000,controller);loadingUI.hidden=true;start.disabled=false;start.textContent='開始拍照';start.onclick=null;say('和小夥伴拍張合照。');check('readyMs',Math.round(performance.now()-began));
  }catch(e){controller.abort();start.disabled=false;start.textContent='重新準備';start.onclick=prepare;label.textContent='準備未完成';say(e.message||'準備未完成，請重試。');fallback.hidden=false;check('startupError',e.message)}
  finally{clearInterval(timer);if(moduleURL)URL.revokeObjectURL(moduleURL);loading=false}
 }
 prepare();
}
window.addEventListener('pagehide',()=>{if(url)URL.revokeObjectURL(url)});
