import {analytics} from './analytics.js?v=4.4.0';
export function photoName(date=new Date()){const pad=n=>String(n).padStart(2,'0');return 'AR-photo-'+date.getFullYear()+pad(date.getMonth()+1)+pad(date.getDate())+'-'+pad(date.getHours())+pad(date.getMinutes())+pad(date.getSeconds())+'.jpg'}
export function createPhotoActions({get,nav=navigator,urls=URL}){
 let blob,url,filename;
 function setPhoto(value){if(value?.size>0)analytics.track('photo');blob=value;if(url)urls.revokeObjectURL(url);url=urls.createObjectURL(blob);filename=photoName();get('photo-image').src=url;get('download-photo').href=url;get('download-photo').download=filename;get('open-photo').href=url;get('photo-preview').hidden=false;get('save-status').textContent='';get('share-photo').hidden=typeof nav.share!=='function'}
 get('retake').onclick=()=>{get('photo-preview').hidden=true};
 get('save-photo').onclick=()=>{if(!blob)return;get('download-photo').click();get('save-status').textContent='已送出下載：'+filename+'。請到 Chrome「下載」或手機「檔案／Downloads」查看；不會直接寫入相機相簿。'};
 get('share-photo').onclick=async()=>{if(!blob)return;const file=new File([blob],filename,{type:'image/jpeg'});if(!nav.canShare?.({files:[file]})){get('save-status').textContent='此瀏覽器不支援分享照片，請使用「下載照片」。';return}try{await nav.share({files:[file],title:'我的合照'});get('save-status').textContent='已交給系統分享選單；分享不代表已儲存。若有「儲存影像」可選擇，否則請使用下載。'}catch(e){get('save-status').textContent=e.name==='AbortError'?'已取消分享，照片仍保留在預覽中。':'無法開啟分享，請改用「下載照片」。'}};
 return {setPhoto,dispose(){if(url)urls.revokeObjectURL(url);blob=null;url=null}};
}
