const $=id=>document.getElementById(id),start=$('start'),note=$('visitor-status'),fallback=$('fallback');
const checks={version:'3.4.0',interfaceReady:Math.round(performance.now())};let blob,url;
function say(t){note.textContent=t}function check(k,v){checks[k]=v;console.info('[AR]',k,v)}
function onPhoto(value){blob=value;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(blob);$('photo-image').src=url;$('download-photo').href=url;$('photo-preview').hidden=false;$('save-status').textContent='';check('photoBytes',blob.size)}
$('retake').onclick=()=>{$('photo-preview').hidden=true};$('save-photo').onclick=async()=>{if(!blob)return;const file=new File([blob],'AR-photo.jpg',{type:'image/jpeg'});try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:'我的 AR 合照'});$('save-status').textContent='請在系統選單選擇儲存或分享。'}else{$('download-photo').click();$('save-status').textContent='已送出下載，請查看下載項目。'}}catch(e){if(e.name!=='AbortError'){$('download-photo').hidden=false;$('save-status').textContent='請點「下載照片」。'}}};
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1),mobile=/Android/.test(navigator.userAgent)||ios;
if(ios){start.hidden=true;$('ios-start').hidden=false;say('讓小夥伴站到你身旁。')}
else if(!mobile){start.disabled=false;start.textContent='開始拍照';start.onclick=()=>location.assign('kiosk/?mode=auto')}
else{try{if(!isSecureContext||!navigator.xr||!await navigator.xr.isSessionSupported('immersive-ar'))throw Error('這個裝置無法使用地面 AR');const {createGroundAR}=await import('./ground-ar.js?v=3.4.0');await createGroundAR({button:start,check,say,onPhoto});start.disabled=false;start.textContent='開始拍照';say('和小夥伴拍張合照。');check('cameraReady',Math.round(performance.now()))}catch(e){start.hidden=true;fallback.hidden=false;fallback.className='primary';say('此裝置請使用一般相機合照。');check('error',e.message)}}
window.addEventListener('pagehide',()=>{if(url)URL.revokeObjectURL(url)});
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
