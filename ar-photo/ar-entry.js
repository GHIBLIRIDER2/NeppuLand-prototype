'use strict';
const $=id=>document.getElementById(id),message=$('ar-entry-status'),xrButton=$('webxr-start');
const checks=new Map();let supported=false,ready=false,leftPage=false,timer;
function check(k,v){checks.set(k,v);$('ar-checks').replaceChildren(...[...checks].flatMap(([k,v])=>{const a=document.createElement('dt'),b=document.createElement('dd');a.textContent=k;b.textContent=v;return[a,b]}));$('check-text').value=[...checks].map(([k,v])=>`${k}: ${v}`).join('\n')}
function say(t){message.textContent=t}
check('入口版本','v3.3.0');check('放置流程','必要 hit-test＋穩定水平面＋手動鎖定');check('安全網址',isSecureContext?'是':'否');check('瀏覽器',navigator.userAgent);check('深度圖／人物遮擋','本版未啟用');
const model=new URL('assets/robot-dance.glb',location.href),fallback=new URL('ar.html?ar-launch=failed',location.href);
function intent(pkg,mode){const params=new URLSearchParams({file:model.href,mode,title:'動畫角色地面 AR',resizable:'true',enable_vertical_placement:'false'});return `intent://arvr.google.com/scene-viewer/1.0?${params}#Intent;scheme=https;package=${pkg};action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(fallback.href)};end;`}
$('android-ground-ar').href=intent('com.google.android.googlequicksearchbox','ar_preferred');$('android-service-ar').href=intent('com.google.ar.core','ar_only');
if(new URLSearchParams(location.search).get('ar-launch')==='failed'){check('系統 AR 入口','已返回失敗頁');say('系統 AR 未啟動，請查看下方檢查結果。')}
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){leftPage=true;clearTimeout(timer)}});
for(const id of ['android-ground-ar','android-service-ar','iphone-ground-ar'])$(id).addEventListener('click',event=>{if(location.protocol!=='https:'){event.preventDefault();say('系統 AR 需要正式 HTTPS 模型網址。');return}leftPage=false;check('系統 AR 入口','已點擊，等待外部檢視器；不代表 AR 成功');say('正在請求系統 AR…');clearTimeout(timer);timer=setTimeout(()=>{if(!leftPage&&document.visibilityState==='visible'){check('系統 AR 入口','尚未觀察到離開網頁');say('尚未觀察到系統檢視器開啟。請試「直接使用 AR 系統服務」或下方網頁 AR，並複製檢查結果；不能直接認定手機不支援。')}},3000)});
function update(){xrButton.disabled=!supported||!ready;xrButton.textContent=!supported?'目前無法使用網頁 AR':!ready?'載入角色中…':'開始網頁地面 AR（不跳出 Chrome）'}
async function prepare(){
 check('瀏覽器 AR 介面',navigator.xr?'有提供':'未提供');
 if(!isSecureContext||!navigator.xr){check('網頁 AR 工作階段','無法請求');update();return}
 try{supported=await navigator.xr.isSessionSupported('immersive-ar');check('網頁 AR 工作階段',supported?'可請求；進入時還必須取得地面命中功能':'目前不可用');update();if(!supported)return;check('動畫模型','載入中…');const {createGroundAR}=await import('./ground-ar-3.6.2.min.js');await createGroundAR({button:xrButton,check,say});ready=true;update()}
 catch(e){ready=false;check('載入失敗',e.name+': '+e.message);say('AR 引擎或模型載入失敗，請複製檢查結果。');update()}
}
$('copy-checks').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('check-text').value);$('copy-note').textContent='已複製，請貼到對話中。'}catch{$('check-text').hidden=false;$('check-text').select();$('copy-note').textContent='請長按下方文字並複製。'}});prepare();
