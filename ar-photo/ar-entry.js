'use strict';
const message=document.getElementById('ar-entry-status');
const model=new URL('assets/robot-dance.glb',location.href);
const fallback=new URL('ar.html?ar-launch=failed',location.href);
const params=new URLSearchParams({file:model.href,mode:'ar_preferred',title:'動畫角色地面 AR',resizable:'true',enable_vertical_placement:'false'});
document.getElementById('android-ground-ar').href=`intent://arvr.google.com/scene-viewer/1.0?${params}#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(fallback.href)};end;`;
if(new URLSearchParams(location.search).get('ar-launch')==='failed')message.textContent='系統 AR 未能開啟。請用 Chrome，並確認 Google app 與 Google Play Services for AR 已安裝及更新。這個結果仍需進一步判斷，不能直接認定手機不支援。';
for(const id of ['android-ground-ar','iphone-ground-ar'])document.getElementById(id).addEventListener('click',event=>{if(location.protocol!=='https:'){event.preventDefault();message.textContent='請在手機使用正式 HTTPS 網址；系統檢視器必須能下載到模型。';return}message.textContent='已請求開啟系統 AR。若沒有跳轉，請確認使用 Chrome／Safari，並記下是否出現安裝、權限或錯誤提示。'});
