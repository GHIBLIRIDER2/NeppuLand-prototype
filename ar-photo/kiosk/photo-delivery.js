let epoch=0,latest=null;
const enabled=new URLSearchParams(location.search).get('delivery')==='1';
let panel,note,qr,link,retry,session;
function build(containerId='result'){
 if(panel)return;
 panel=document.createElement('section');panel.hidden=true;panel.style.cssText='padding:20px;background:#20372a;border-radius:16px;text-align:center';
 const heading=document.createElement('h2');heading.textContent='掃碼領取合照';note=document.createElement('p');note.setAttribute('role','status');qr=new Image();qr.alt='照片下載 QR Code';qr.style.cssText='width:280px;max-width:100%;background:white';link=document.createElement('a');link.target='_blank';link.rel='noopener';link.textContent='開啟照片下載頁';retry=document.createElement('button');retry.textContent='重新檢查上傳';retry.onclick=()=>{if(latest)poll(latest,epoch)};
 panel.append(heading,note,qr,document.createElement('br'),link,retry);document.getElementById(containerId).append(panel);
}
export function clearDelivery(){epoch++;latest=null;if(panel){panel.hidden=true;qr.removeAttribute('src');link.removeAttribute('href');qr.hidden=link.hidden=true}}
async function poll(id,ticket){
 if(ticket!==epoch)return;
 try{
  const response=await fetch('/api/photos/'+id,{cache:'no-store'});if(!response.ok)throw Error(response.status===410?'照片已過期':'無法讀取上傳狀態');const record=await response.json();if(ticket!==epoch)return;
  if(record.url){qr.src='/api/photos/'+id+'/qr';qr.hidden=link.hidden=false;link.href=record.url;note.textContent='上傳完成，請用手機掃碼。照片保留至 '+new Date(record.expires*1000).toLocaleString()+'；到期自動清理。';return}
  note.textContent='本機照片已儲存，正在等候雲端上傳。'+(record.error||'');setTimeout(()=>poll(id,ticket),3000);
 }catch(error){if(ticket===epoch)note.textContent=error.message+'；可按重新檢查。'}
}
export async function deliverPhoto(blob,containerId='result'){
 if(!enabled)return;build(containerId);clearDelivery();panel.hidden=false;qr.hidden=link.hidden=true;note.textContent='正在儲存機台照片…';const ticket=epoch;
 try{
  session ||= fetch('/api/photo-session').then(r=>{if(!r.ok)throw Error('請使用本機照片服務啟動，不是直接開 GitHub 網址');return r.json()});
  const info=await session;const response=await fetch('/api/photos',{method:'POST',headers:{'Content-Type':'image/jpeg','X-Kiosk-Token':info.token},body:blob});if(!response.ok)throw Error('本機儲存失敗（'+response.status+'）');const record=await response.json();if(ticket!==epoch)return;latest=record.id;
  if(!info.configured){note.textContent='本機照片已保存七天；尚未設定 Google Drive，上傳設定完成後會自動補傳。';return}
  poll(record.id,ticket);
 }catch(error){session=null;if(ticket===epoch)note.textContent=error.message+'。目前仍可使用原本下載照片按鈕。'}
}
