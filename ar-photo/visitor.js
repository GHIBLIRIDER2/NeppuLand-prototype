import {analytics} from './analytics.js?v=4.4.0';
import {wireMediaPickers} from './media-picker.js';
import {backupLinks} from './ar-backup.js';
import {resolveDemo,demoURL} from './demo-options.js';
import {createPhotoActions} from './photo-actions.js?v=4.4.0';
import {waitForForeground,foregroundTimeout} from './visibility.js';
import {downloadAssets} from './startup-loader.js';
const $=id=>document.getElementById(id),start=$('start'),note=$('visitor-status'),fallback=$('fallback');
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
const demoChoice=resolveDemo(window.ARPhotoModel||{},location.search),modelOptions=demoChoice.options,legacy=demoChoice.legacy;
const checks={version:'4.4.0',interfaceReady:Math.round(performance.now())};
function say(t){note.textContent=t}function check(k,v){if(k==='analyticsStarted'){analytics.setMode(v);analytics.track(v==='webcam'?'camera_start':'ar_start')}checks[k]=v;console.info('[AR]',k,v);if(k==='backupRecommended')showBackup(String(v))}
const photoActions=createPhotoActions({get:$});
function onPhoto(value){photoActions.setPhoto(value);check('photoBytes',value.size)}
const ios=window.__arDevice==='ios',mobile=window.__arDevice==='android'||ios;
let mediaPicker=null;
let mode='3d',experience=null,engine=null,preparing=null,media=null,customMedia=false,xrUnavailable=false,mediaController=null,selection=0,mediaBusy=false,iosGeneratedURL=null;
let cameraOnly=new URLSearchParams(location.search).get('capture')==='camera',changingCapture=false,lastMediaInput=null;
const demo=modelOptions.standee||'assets/robot-poster.png';
function syncModes(){
 $('mode-3d').setAttribute('aria-pressed',String(mode==='3d'));$('mode-standee').setAttribute('aria-pressed',String(mode==='standee'));$('standee-tools').hidden=mode!=='standee';$('xr-pick-media').hidden=mode!=='standee';$('xr-play-media').hidden=mode!=='standee';$('xr-mode-toggle').textContent=mode==='standee'?'切換 3D':'切換立牌';
 $('capture-ar').setAttribute('aria-pressed',String(!cameraOnly));$('capture-camera').setAttribute('aria-pressed',String(cameraOnly));$('xr-capture-toggle').textContent=cameraOnly?'改用地面 AR':'改用一般相機';$('xr-switch-camera').textContent=cameraOnly?'切換前後鏡頭':'前鏡頭合照（無 AR）';
 const native=legacy&&ios&&!cameraOnly&&(mode==='3d'||(customMedia?!!iosGeneratedURL:!!modelOptions.standeeUsdz));$('ios-start').hidden=!native;$('ios-selfie').hidden=!(legacy&&ios&&!cameraOnly);start.hidden=!!native;
 if(native){$('ios-start').href=(mode==='standee'&&customMedia?iosGeneratedURL:new URL(mode==='3d'?modelOptions.usdz||'assets/robot-dance.usdz':modelOptions.standeeUsdz,location.href).href)+'#allowsContentScaling=1';if(mode==='standee'&&customMedia)$('ios-start').setAttribute('download','standee.usdz');else $('ios-start').removeAttribute('download')}
 if(legacy&&ios&&!cameraOnly&&mode==='standee'&&customMedia&&!iosGeneratedURL)start.disabled=true;
 experience?.setMode(mode);
}
function showBackup(reason){$('ar-backup').hidden=false;$('backup-reason').textContent=reason;$('backup-native').hidden=legacy&&!ios;}
const backups=backupLinks(location.href,ios,modelOptions.usdz);
for(const id of ['backup-native','xr-backup-native']){const a=$(id);a.href=backups.native;if(ios){a.setAttribute('rel','ar');const image=document.createElement('img');image.src='assets/system-ar.svg';image.alt='改用 Apple 原生 AR';image.style.cssText='height:36px;width:180px;object-fit:contain';a.replaceChildren(image)}}
$('backup-camera').href=backups.camera;$('xr-backup-camera').href=backups.camera;
async function prepare(forceWebcam=false){
 if(experience)return experience;if(preparing)return preparing;
 preparing=(async()=>{
  const began=performance.now(),controller=new AbortController();let moduleURL,timer;const ui=$('loading-ui'),progress=$('load-progress'),label=$('load-label');start.disabled=true;start.onclick=null;start.textContent='準備中…';ui.hidden=false;progress.value=0;label.textContent='連線並檢查裝置…';fallback.hidden=true;

  try{
   if(!legacy&&!forceWebcam&&new URLSearchParams(location.search).get('testFault')==='engine')throw Error('測試：模擬網頁 AR 引擎失效。');
   const supported=!isSecureContext?Promise.reject(Error('請使用 HTTPS 開啟相機。')):legacy&&!forceWebcam?(!navigator.xr?Promise.reject(Error('舊版需要支援 WebXR 的 Android，請改選新版或一般相機。')):navigator.xr.isSessionSupported('immersive-ar').then(ok=>{if(!ok)throw Error('此裝置不支援舊版地面 AR，請改選新版。');return true})):Promise.resolve(true);
   const task=(async()=>{const files=downloadAssets([{url:'./ground-ar-4.4.0.min.js',bytes:727083},{url:modelOptions.glb||'./assets/robot-dance.glb',bytes:modelOptions.glbBytes??null},...(!forceWebcam&&!legacy?[{url:'./vendor/xr8/xr.js',bytes:1036695},{url:'./vendor/xr8/xr-slam.js',bytes:5538007}]:[])],{signal:controller.signal,onProgress:({loaded,total})=>{if(total){const pct=Math.min(100,Math.floor(loaded/total*100));progress.value=pct;label.textContent='下載拍照功能 '+pct+'%'}else{progress.removeAttribute('value');label.textContent='已收到 '+Math.round(loaded/1024)+' KB'}}});const [,buffers]=await Promise.all([supported,files]);if(!forceWebcam&&!legacy&&'caches'in window){try{const cache=await caches.open('ar-photo-world-sdk-v1');for(const [i,name]of [[2,'xr.js'],[3,'xr-slam.js']])await cache.put(new URL('./vendor/xr8/'+name,location.href).href,new Response(buffers[i],{headers:{'Content-Type':'application/javascript'}}))}catch(e){check('sdkCache',e.message)}}controller.signal.throwIfAborted();progress.removeAttribute('value');label.textContent='下載完成，正在準備角色…';check('engineModuleURL',new URL('./ground-ar-4.4.0.min.js',location.href).href);engine=await import(new URL('./ground-ar-4.4.0.min.js',location.href).href);controller.signal.throwIfAborted();experience=await engine.createGroundAR({button:start,check,say,onPhoto,modelData:buffers[1],signal:controller.signal,modelOptions,webcam:forceWebcam,crossPlatform:!legacy});controller.signal.throwIfAborted();experience.setMode(mode);if(media)experience.setMedia(media);return experience})();
   await foregroundTimeout(task,120000,controller);start.disabled=false;start.textContent='開始拍照';ui.hidden=true;check('readyMs',Math.round(performance.now()-began));syncModes();return experience;
  }catch(e){controller.abort();start.disabled=false;start.textContent='重新準備';start.onclick=()=>prepare(forceWebcam).catch(()=>{});label.textContent='準備未完成';say(e.message);fallback.hidden=false;showBackup(e.message);check('startupError',e.message);throw e}
  finally{clearInterval(timer);if(moduleURL)URL.revokeObjectURL(moduleURL);preparing=null}
 })();return preparing;
}
async function loadMedia(input,{isCustom=true}={}){
 mediaBusy=true;if(ios&&isCustom){if(iosGeneratedURL)URL.revokeObjectURL(iosGeneratedURL);iosGeneratedURL=null}start.disabled=true;$('media-name').textContent='';say('正在準備素材，完成後再開始拍照。');$('xr-live-status').textContent='正在準備素材…';
 const id=++selection;mediaController?.abort();const controller=new AbortController();mediaController=controller;const began=performance.now();let next;
 for(const prefix of ['','xr-']){$(prefix+'media-loading').hidden=false;$(prefix+'media-label').textContent='正在準備素材…';$(prefix+'media-progress').removeAttribute('value')} 
 function progress({phase,loaded,total,completed,count,indeterminate}){if(id!==selection)return;for(const prefix of ['','xr-']){const bar=$(prefix+'media-progress'),label=$(prefix+'media-label');if(count){const percent=Math.floor(completed/count*100);bar.value=percent;label.textContent=phase+' · '+percent+'%'}else if(indeterminate){bar.removeAttribute('value');label.textContent=phase}else if(total){const percent=Math.min(100,Math.floor(loaded/total*100));bar.value=percent;label.textContent=phase+' · '+percent+'%'}else{bar.removeAttribute('value');label.textContent=phase+' · 已讀取 '+Math.round((loaded||0)/1024)+' KB'}}}

 const clock=null;
 try{
  await waitForForeground(controller.signal);await prepare(cameraOnly||!mobile||(legacy&&ios));controller.signal.throwIfAborted();start.disabled=true;
  next=await foregroundTimeout(engine.loadStandee(input,{signal:controller.signal,onProgress:progress,onPlaybackRequired:play=>{if(id!==selection)return;for(const prefix of ['','xr-']){const button=$(prefix+'media-unlock');button.hidden=false;button.onclick=event=>{event.stopPropagation();play()}}}}),45000,controller);if(id!==selection){next.dispose();return}media=next;experience.setMedia(media);$('ios-animation-note').hidden=true;
  if(legacy&&ios&&!cameraOnly&&isCustom){const result=await foregroundTimeout(engine.buildIOSStandee(media,{heightCm:Number(modelOptions.heightCm)||55,onProgress:progress,signal:controller.signal}),120000,controller);if(id!==selection)return;iosGeneratedURL=URL.createObjectURL(result.blob)}
  lastMediaInput=input;customMedia=isCustom;syncModes();$('media-name').textContent=(input instanceof File?input.name:String(input).split('/').pop())+' · 已準備好';say(cameraOnly?'素材已準備好，使用一般相機合照，不偵測地面。':legacy&&ios?'素材已準備好，按開始使用 Apple 原生 AR。':'素材已準備好，開始後可選擇地面放置位置。');
 }catch(e){if(id===selection&&e.name!=='AbortError'){$('media-name').textContent='素材讀取失敗：'+e.message;say(media?'素材未更換，請重試或換檔案。':'尚無可用的立牌素材，請重新選取或使用示範立牌。')}}
 finally{clearInterval(clock);if(id===selection){mediaBusy=false;if(!mediaPicker?.isOpen())experience?.finishMaterialChange();start.disabled=!experience||(mode==='standee'&&!media)||(legacy&&ios&&!cameraOnly&&mode==='standee'&&customMedia&&!iosGeneratedURL);for(const prefix of ['','xr-']){$(prefix+'media-loading').hidden=true;$(prefix+'media-unlock').hidden=true;$(prefix+'media-unlock').onclick=null}}}
}
async function selectMode(next){
 mode=next;if(mode==='standee'&&!mobile&&!ios)cameraOnly=true;syncModes();
 if(mode==='3d'){if(!cameraOnly&&!mobile&&!ios&&!experience){start.disabled=false;start.textContent='開始拍照';start.onclick=()=>location.assign('kiosk/?mode=auto')}say('和小夥伴拍張合照。');return}
 if(legacy&&ios&&!cameraOnly&&!customMedia&&modelOptions.standeeUsdz){say('舊版示範立牌使用 Apple 原生 AR。');return}
 if(!media)await loadMedia(demo,{isCustom:false});else if(experience){start.onclick=null;syncModes()}
}
$('mode-3d').onclick=()=>selectMode('3d');$('mode-standee').onclick=()=>selectMode('standee');$('xr-mode-toggle').onclick=()=>selectMode(mode==='3d'?'standee':'3d');
mediaPicker=wireMediaPickers([$('media-file'),$('xr-media-file')],{
 onOpen(){experience?.beginMaterialChange();say('請從手機選擇圖片或影片。')},
 onFile(file){mode='standee';customMedia=true;syncModes();loadMedia(file)},
 onCancel(){experience?.finishMaterialChange();say(media?'已取消選檔，保留目前素材。':'已取消選檔，可重新選擇圖片或影片。')}
});
$('load-media-url').onclick=()=>{try{const url=new URL($('media-url').value);if(!['http:','https:'].includes(url.protocol))throw Error();mode='standee';customMedia=true;syncModes();loadMedia(url.href)}catch{$('media-name').textContent='請輸入完整的 HTTPS 素材網址。'}};
$('demo-media').onclick=()=>{customMedia=false;mode='standee';syncModes();loadMedia(demo,{isCustom:false})};
start.addEventListener('click',event=>{if(mediaBusy||document.visibilityState!=='visible'){event.preventDefault();event.stopImmediatePropagation();say(mediaBusy?'素材仍在準備中，請等候完成。':'請回到此頁面，再按開始拍照。')}},true);
async function selectCapture(next){
 if(changingCapture||mediaBusy){say('請先等素材準備完成，再切換拍攝方式。');return}
 changingCapture=true;cameraOnly=next==='camera';const address=new URL(location.href);address.searchParams.set('capture',cameraOnly?'camera':'ar');history.replaceState(null,'',address);syncModes();
 try{
  if(preparing)await preparing.catch(()=>{});
  if(experience)await experience.setCaptureMode(cameraOnly);
  if(cameraOnly){await prepare(true);await experience.setCaptureMode(true);start.onclick=null;start.disabled=false;start.textContent='開始拍照';say('一般相機模式：不偵測地面、不使用深度遮擋。')}
  else if(legacy&&ios){if(mode==='standee'&&customMedia&&!iosGeneratedURL&&lastMediaInput)await loadMedia(lastMediaInput);say('已選舊版 Apple 原生 AR；燈光與放置操作由 Apple 提供。')}
  else if(!mobile){start.disabled=false;start.textContent='開始拍照';start.onclick=()=>location.assign('kiosk/?mode=auto');say('已選擇現場機台模式。')}
  else{await prepare(false);await experience.setCaptureMode(false);start.onclick=null;start.disabled=false;start.textContent='開始拍照';say('地面 AR 模式：放置後角色會留在空間中。')}
 }catch(e){say(e.message||'模式切換失敗，請重試。')}finally{changingCapture=false;syncModes()}
}
$('capture-ar').onclick=()=>selectCapture('ar');$('capture-camera').onclick=()=>selectCapture('camera');$('xr-capture-toggle').onclick=()=>selectCapture(cameraOnly?'ar':'camera');fallback.onclick=event=>{event.preventDefault();selectCapture('camera')};
if(!mobile&&!ios)$('capture-ar').textContent='深度機台';
for(const [id,key,value]of [['ar-legacy','ar','native'],['ar-web','ar','web'],['model-original','model','original'],['model-compact','model','compact']]){
 const chosen=key==='ar'?(legacy?'native':'web'):demoChoice.model;$(id).setAttribute('aria-pressed',String(chosen===value));$(id).onclick=()=>{if(chosen!==value)location.assign(demoURL(location.href,key,value))};
}
$('demo-description').textContent=(legacy?(ios?'舊版：Apple 原生 AR，使用系統手勢；無網頁燈光與放置選單。':'舊版：Android WebXR／ARCore，依裝置支援。'):'新版：兩平台共用網頁控制；特徵點估計水平面，實機穩定度測試中。')+' '+(demoChoice.model==='original'?'原始模型：GLB 70.2 MB／USDZ 69.6 MB。':'壓縮模型：GLB 32.5 MB／USDZ 47.2 MB；保留 2K 貼圖與動畫。');
syncModes();if(cameraOnly)selectCapture('camera');else if(legacy&&ios){say('舊版：使用 Apple 原生 AR，無網頁燈光滑桿與放置按鈕。')}else if(!mobile){start.disabled=false;start.textContent='開始拍照';start.onclick=()=>location.assign('kiosk/?mode=auto')}else prepare().catch(()=>{});

window.addEventListener('pagehide',()=>{if(!experience?.isChangingMaterial()){mediaController?.abort();media?.pause()}});

$('xr-switch-camera').onclick=async()=>{const control=$('xr-switch-camera');if(control.disabled||changingCapture||mediaBusy)return;control.disabled=true;try{if(!cameraOnly)await selectCapture('camera');if(cameraOnly&&experience)await experience.switchCamera()}catch(error){say('鏡頭切換失敗：'+error.message)}finally{control.disabled=false;syncModes()}};

$('ios-selfie').onclick=async()=>{const b=$('ios-selfie');if(b.disabled||mediaBusy)return;b.disabled=true;try{await selectCapture('camera');if(cameraOnly&&experience)await experience.switchCamera()}catch(e){say(e.message||'前鏡頭無法開啟，請重試。')}finally{b.disabled=false}};
