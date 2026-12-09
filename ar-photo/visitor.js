import {waitForForeground,foregroundTimeout} from './visibility.js';
import {downloadAssets} from './startup-loader.js';
const $=id=>document.getElementById(id),start=$('start'),note=$('visitor-status'),fallback=$('fallback');
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
const modelOptions=window.ARPhotoModel||{};
const checks={version:'3.7.0',interfaceReady:Math.round(performance.now())};let blob,url;
function say(t){note.textContent=t}function check(k,v){checks[k]=v;console.info('[AR]',k,v)}
function onPhoto(value){blob=value;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(blob);$('photo-image').src=url;$('download-photo').href=url;$('photo-preview').hidden=false;$('save-status').textContent='';check('photoBytes',blob.size)}
$('retake').onclick=()=>{$('photo-preview').hidden=true};$('save-photo').onclick=async()=>{if(!blob)return;const file=new File([blob],'AR-photo.jpg',{type:'image/jpeg'});try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:'我的 AR 合照'});$('save-status').textContent='請在系統選單選擇儲存或分享。'}else{$('download-photo').click();$('save-status').textContent='已送出下載，請查看下載項目。'}}catch(e){if(e.name!=='AbortError'){$('download-photo').hidden=false;$('save-status').textContent='請點「下載照片」。'}}};
const ios=window.__arDevice==='ios',mobile=window.__arDevice==='android'||ios;
let mode='3d',experience=null,engine=null,preparing=null,media=null,customMedia=false,xrUnavailable=false,mediaController=null,selection=0,mediaBusy=false,iosGeneratedURL=null;
let cameraOnly=new URLSearchParams(location.search).get('capture')==='camera',changingCapture=false,lastMediaInput=null;
const demo=modelOptions.standee||'assets/robot-poster.png';
function syncModes(){
 $('mode-3d').setAttribute('aria-pressed',String(mode==='3d'));$('mode-standee').setAttribute('aria-pressed',String(mode==='standee'));$('standee-tools').hidden=mode!=='standee';$('xr-pick-media').hidden=mode!=='standee';$('xr-play-media').hidden=mode!=='standee';$('xr-mode-toggle').textContent=mode==='standee'?'切換 3D':'切換立牌';
 $('capture-ar').setAttribute('aria-pressed',String(!cameraOnly));$('capture-camera').setAttribute('aria-pressed',String(cameraOnly));$('xr-capture-toggle').textContent=cameraOnly?'改用地面 AR':'改用一般相機';
 const native=ios&&!cameraOnly&&(mode==='3d'||(customMedia?!!iosGeneratedURL:!!modelOptions.standeeUsdz));$('ios-start').hidden=!native;start.hidden=!!native;
 if(native){$('ios-start').href=(mode==='standee'&&customMedia?iosGeneratedURL:new URL(mode==='3d'?modelOptions.usdz||'assets/robot-dance.usdz':modelOptions.standeeUsdz,location.href).href)+'#allowsContentScaling=1';if(mode==='standee'&&customMedia)$('ios-start').setAttribute('download','standee.usdz');else $('ios-start').removeAttribute('download')}if(ios&&!cameraOnly&&mode==='standee'&&customMedia&&!iosGeneratedURL)start.disabled=true;
 experience?.setMode(mode);
}
async function prepare(forceWebcam=false){
 if(experience)return experience;if(preparing)return preparing;
 preparing=(async()=>{
  const began=performance.now(),controller=new AbortController();let moduleURL,timer;const ui=$('loading-ui'),progress=$('load-progress'),label=$('load-label');start.disabled=true;start.onclick=null;start.textContent='準備中…';ui.hidden=false;progress.value=0;label.textContent='連線並檢查裝置…';fallback.hidden=true;

  try{
   const supported=forceWebcam?Promise.resolve(true):(!isSecureContext||!navigator.xr?Promise.reject(Error('此裝置請使用一般相機合照。')):navigator.xr.isSessionSupported('immersive-ar').then(ok=>{if(!ok){xrUnavailable=true;throw Error('此裝置請使用一般相機合照。')}return ok}));
   const task=(async()=>{const files=downloadAssets([{url:'./ground-ar-3.7.0.min.js',bytes:704177},{url:modelOptions.glb||'./assets/robot-dance.glb',bytes:modelOptions.glbBytes??null}],{signal:controller.signal,onProgress:({loaded,total})=>{if(total){const pct=Math.min(100,Math.floor(loaded/total*100));progress.value=pct;label.textContent='下載拍照功能 '+pct+'%'}else{progress.removeAttribute('value');label.textContent='已收到 '+Math.round(loaded/1024)+' KB'}}});const [,buffers]=await Promise.all([supported,files]);controller.signal.throwIfAborted();progress.removeAttribute('value');label.textContent='下載完成，正在準備角色…';moduleURL=URL.createObjectURL(new Blob([buffers[0]],{type:'text/javascript'}));engine=await import(moduleURL);controller.signal.throwIfAborted();experience=await engine.createGroundAR({button:start,check,say,onPhoto,modelData:buffers[1],signal:controller.signal,modelOptions,webcam:forceWebcam});controller.signal.throwIfAborted();experience.setMode(mode);if(media)experience.setMedia(media);return experience})();
   await foregroundTimeout(task,25000,controller);start.disabled=false;start.textContent='開始拍照';ui.hidden=true;check('readyMs',Math.round(performance.now()-began));syncModes();return experience;
  }catch(e){controller.abort();start.disabled=false;start.textContent='重新準備';start.onclick=()=>prepare(forceWebcam).catch(()=>{});label.textContent='準備未完成';say(e.message);fallback.hidden=false;check('startupError',e.message);throw e}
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
  await waitForForeground(controller.signal);await prepare(cameraOnly||ios||!mobile||xrUnavailable);controller.signal.throwIfAborted();start.disabled=true;
  next=await foregroundTimeout(engine.loadStandee(input,{signal:controller.signal,onProgress:progress,onPlaybackRequired:play=>{if(id!==selection)return;for(const prefix of ['','xr-']){const button=$(prefix+'media-unlock');button.hidden=false;button.onclick=event=>{event.stopPropagation();play()}}}}),45000,controller);if(id!==selection){next.dispose();return}media=next;experience.setMedia(media);$('ios-animation-note').hidden=!ios||cameraOnly||media.kind==='image';
  let iosResult;if(ios&&!cameraOnly&&isCustom){iosResult=await foregroundTimeout(engine.buildIOSStandee(media,{heightCm:Number(modelOptions.heightCm)||55,onProgress:progress,signal:controller.signal}),120000,controller);if(id!==selection)return;iosGeneratedURL=URL.createObjectURL(iosResult.blob)}
  lastMediaInput=input;customMedia=isCustom;syncModes();$('media-name').textContent=(input instanceof File?input.name:String(input).split('/').pop())+' · 已準備好';say(cameraOnly?'素材已準備好，使用一般相機合照，不偵測地面。':ios?'已產生 Apple AR '+(iosResult?.animated?'動畫':'圖片')+'立牌，按開始拍照放到地面。':!mobile?'立牌已準備好，可使用一般相機合照（無地面定位）。':'立牌已準備好，開始後可放置在地面。');
 }catch(e){if(id===selection&&e.name!=='AbortError'){$('media-name').textContent='素材讀取失敗：'+e.message;say(ios?'Apple AR 立牌準備失敗，請換素材或使用示範立牌。':media?'素材未更換，請重試或換檔案。':'尚無可用的立牌素材，請重新選取或使用示範立牌。')}}
 finally{clearInterval(clock);if(id===selection){mediaBusy=false;experience?.finishMaterialChange();start.disabled=!experience||(mode==='standee'&&!media)||(ios&&!cameraOnly&&mode==='standee'&&customMedia&&!iosGeneratedURL);for(const prefix of ['','xr-']){$(prefix+'media-loading').hidden=true;$(prefix+'media-unlock').hidden=true;$(prefix+'media-unlock').onclick=null}}}
}
async function selectMode(next){
 mode=next;if(mode==='standee'&&!mobile&&!ios)cameraOnly=true;syncModes();
 if(mode==='3d'){if(!cameraOnly&&!mobile&&!ios&&!experience){start.disabled=false;start.textContent='開始拍照';start.onclick=()=>location.assign('kiosk/?mode=auto')}say('和小夥伴拍張合照。');return}
 if(ios&&!cameraOnly&&!customMedia&&modelOptions.standeeUsdz){say('示範立牌會使用 Apple AR；自選圖片會在本機轉成 Apple AR 立牌，動畫最多 12 秒。');return}
 if(!media)await loadMedia(demo,{isCustom:false});else if(experience){start.onclick=null;syncModes()}
}
$('mode-3d').onclick=()=>selectMode('3d');$('mode-standee').onclick=()=>selectMode('standee');$('xr-mode-toggle').onclick=()=>selectMode(mode==='3d'?'standee':'3d');
function pickMedia(event){event?.preventDefault();event?.stopPropagation();experience?.beginMaterialChange();say('選好素材後，回到此頁面等待載入。');$('media-file').click()}
$('pick-media').onclick=$('xr-pick-media').onclick=pickMedia;$('media-file').onchange=()=>{const file=$('media-file').files[0];if(!file)experience?.finishMaterialChange();if(file){mode='standee';customMedia=true;syncModes();loadMedia(file)}$('media-file').value=''};
$('media-file').addEventListener('cancel',()=>experience?.finishMaterialChange());
$('load-media-url').onclick=()=>{try{const url=new URL($('media-url').value);if(!['http:','https:'].includes(url.protocol))throw Error();mode='standee';customMedia=true;syncModes();loadMedia(url.href)}catch{$('media-name').textContent='請輸入完整的 HTTPS 素材網址。'}};
$('demo-media').onclick=()=>{customMedia=false;mode='standee';syncModes();if(ios&&!cameraOnly){$('media-name').textContent='透明角色示範';say('使用 Apple AR 開啟示範立牌。')}else loadMedia(demo,{isCustom:false})};
start.addEventListener('click',event=>{if(mediaBusy||document.visibilityState!=='visible'){event.preventDefault();event.stopImmediatePropagation();say(mediaBusy?'素材仍在準備中，請等候完成。':'請回到此頁面，再按開始拍照。')}},true);
async function selectCapture(next){
 if(changingCapture||mediaBusy){say('請先等素材準備完成，再切換拍攝方式。');return}
 changingCapture=true;cameraOnly=next==='camera';const address=new URL(location.href);address.searchParams.set('capture',cameraOnly?'camera':'ar');history.replaceState(null,'',address);syncModes();
 try{
  if(preparing)await preparing.catch(()=>{});
  if(experience)await experience.setCaptureMode(cameraOnly);
  if(cameraOnly){await prepare(true);await experience.setCaptureMode(true);start.onclick=null;start.disabled=false;start.textContent='開始拍照';say('一般相機模式：不偵測地面、不使用深度遮擋。')}
  else if(ios){if(mode==='standee'&&customMedia&&!iosGeneratedURL&&lastMediaInput)await loadMedia(lastMediaInput,{isCustom:true});say('已選擇 Apple 地面 AR，請按開始拍照。')}
  else if(!mobile){start.disabled=false;start.textContent='開始拍照';start.onclick=()=>location.assign('kiosk/?mode=auto');say('已選擇現場機台模式。')}
  else{await prepare(false);await experience.setCaptureMode(false);start.onclick=null;start.disabled=false;start.textContent='開始拍照';say('地面 AR 模式：放置後角色會留在空間中。')}
 }catch(e){say(e.message||'模式切換失敗，請重試。')}finally{changingCapture=false;syncModes()}
}
$('capture-ar').onclick=()=>selectCapture('ar');$('capture-camera').onclick=()=>selectCapture('camera');$('xr-capture-toggle').onclick=()=>selectCapture(cameraOnly?'ar':'camera');fallback.onclick=event=>{event.preventDefault();selectCapture('camera')};
if(!mobile&&!ios)$('capture-ar').textContent='深度機台';
syncModes();if(cameraOnly)selectCapture('camera');else if(ios){say('讓小夥伴站到你身旁。');try{$('ios-browser-note').hidden=document.createElement('a').relList.supports('ar')}catch{$('ios-browser-note').hidden=false}}else if(!mobile){start.disabled=false;start.textContent='開始拍照';start.onclick=()=>location.assign('kiosk/?mode=auto')}else prepare().catch(()=>{});

window.addEventListener('pagehide',()=>{if(!experience?.isChangingMaterial()){mediaController?.abort();media?.pause()}if(url)URL.revokeObjectURL(url)});
