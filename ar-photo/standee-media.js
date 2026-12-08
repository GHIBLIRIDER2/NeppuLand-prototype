import {waitForForeground} from './visibility.js';
import * as T from 'three';
import {parseGIF,decompressFrame} from 'gifuct-js';
const MAX_BYTES=80*1024*1024;
export async function loadStandee(input,{signal,onProgress=()=>{},onPlaybackRequired=()=>{}}={}){
 await waitForForeground(signal);
 let buffer,name,mime;const local=input instanceof Blob;name=local?input.name||'':new URL(input,location.href).pathname;
 let sourceBlob=null;const localVideo=local&&(/\.(mp4|mov|webm|m4v)$/i.test(name)||input.type.startsWith('video/'));
 if(localVideo){if(input.size>MAX_BYTES)throw Error('素材超過 80 MB，請先縮小檔案。');sourceBlob=input;mime=input.type;onProgress({phase:'準備本機影片，不需上傳或重新下載…',indeterminate:true})}else{
 let reader,total;if(local){if(input.size>MAX_BYTES)throw Error('素材超過 80 MB，請先縮小檔案。');reader=input.stream().getReader();total=input.size;mime=input.type}else{const response=await fetch(input,{signal});if(!response.ok)throw Error('素材下載失敗（'+response.status+'）');reader=response.body?.getReader();if(!reader)throw Error('無法讀取素材');total=new URL(input,location.href).origin!==location.origin||response.headers.get('content-encoding')?null:Number(response.headers.get('content-length'))||null;mime=response.headers.get('content-type')||''}
 const chunks=[];let loaded=0;try{for(;;){signal?.throwIfAborted();const {done,value}=await reader.read();if(done)break;loaded+=value.length;if(loaded>MAX_BYTES)throw Error('素材超過 80 MB，請先縮小檔案。');chunks.push(value);onProgress({phase:local?'讀取素材':'下載素材',loaded,total});}}catch(e){await reader.cancel().catch(()=>{});throw e}finally{reader.releaseLock()}
 const bytes=new Uint8Array(loaded);let pos=0;for(const c of chunks){bytes.set(c,pos);pos+=c.length}buffer=bytes.buffer;
 }
 const ext=name.toLowerCase().split('.').pop();onProgress({phase:'正在處理素材',indeterminate:true});signal?.throwIfAborted();
 if(ext==='gif'||mime.includes('gif'))return gifMedia(buffer,{signal,onProgress});
 const video=['mp4','mov','webm','m4v'].includes(ext)||mime.startsWith('video/');const image=['png','jpg','jpeg','webp'].includes(ext)||mime.startsWith('image/');
 if(!video&&!image)throw Error('請選擇 PNG、JPG、GIF、MP4 或 MOV 素材。');
 const type=video?(mime.startsWith('video/')?mime:ext==='mov'?'video/quicktime':'video/mp4'):(mime.startsWith('image/')?mime:ext==='png'?'image/png':'image/jpeg');const url=URL.createObjectURL(sourceBlob||new Blob([buffer],{type}));let element;
 try{
  element=document.createElement(video?'video':'img');if(video){element.muted=true;element.loop=true;element.playsInline=true;element.preload='auto';element.setAttribute('playsinline','')}
  await waitForForeground(signal);onProgress({phase:video?'正在讀取影片首幀…':'正在解碼圖片…',indeterminate:true});
  await new Promise((resolve,reject)=>{
   let settled=false,elapsed=0,previous=performance.now();
   const timer=setInterval(()=>{const now=performance.now();if(document.visibilityState==='visible')elapsed+=Math.min(1000,now-previous);previous=now;if(video&&element.readyState>=2&&element.videoWidth)finish();if(elapsed>=30000)finish(Error(video?'影片首幀未能載入；可能是手機瀏覽器不支援此編碼，請改用 H.264 MP4。':'圖片解碼逾時，請重試或縮小圖片。'));},150);
   function finish(error){if(settled)return;settled=true;clearInterval(timer);element.onload=element.onloadeddata=element.oncanplay=element.onerror=null;signal?.removeEventListener('abort',abort);document.removeEventListener('visibilitychange',resume);if(video)element.pause();error?reject(error):resolve()}
   function abort(){finish(new DOMException('Aborted','AbortError'))}
   function resume(){if(video&&document.visibilityState==='visible')play()}
   function play(){if(settled)return;element.play().catch(error=>{if(error.name==='NotSupportedError')finish(Error('此裝置無法解碼這支影片。請使用 H.264 MP4；改副檔名不會轉換編碼。'));else if(error.name==='NotAllowedError'){onProgress({phase:'請點「播放影片」以允許讀取首幀。',indeterminate:true});onPlaybackRequired(play)}})}
   if(video){element.style.cssText='position:fixed;width:2px;height:2px;opacity:0.01;pointer-events:none;left:0;top:0;z-index:1';element.setAttribute('aria-hidden','true');document.body.append(element);element.onloadeddata=element.oncanplay=()=>{if(element.readyState>=2&&element.videoWidth)finish()};document.addEventListener('visibilitychange',resume)}else element.onload=()=>finish();
   element.onerror=()=>finish(Error(video?'此裝置無法解碼這支影片（'+(element.error?.code||'未知')+'）。請改用 H.264 MP4。':'圖片無法讀取。'));signal?.addEventListener('abort',abort,{once:true});
   element.src=url;if(video){element.load();play()}
  });signal?.throwIfAborted();
  const width=video?element.videoWidth:element.naturalWidth,height=video?element.videoHeight:element.naturalHeight;if(!width||!height)throw Error('素材沒有有效尺寸');const texture=video?new T.VideoTexture(element):new T.Texture(element);texture.colorSpace=T.SRGBColorSpace;texture.needsUpdate=true;
  return {texture,aspect:width/height,kind:video?'video':'image',duration:video?element.duration:0,update(){},play:()=>video?element.play():Promise.resolve(),pause:()=>{if(video)element.pause()},dispose(){texture.dispose();if(video){element.pause();element.removeAttribute('src');element.load();element.remove()}URL.revokeObjectURL(url)}};
 }catch(e){if(video&&element){element.pause();element.removeAttribute('src');element.load();element.remove()}URL.revokeObjectURL(url);throw e}
}
async function gifMedia(buffer,{signal,onProgress}){
 const parsed=parseGIF(buffer),w=parsed.lsd.width,h=parsed.lsd.height,source=parsed.frames.filter(x=>x.image);if(!w||!h||w>4096||h>4096||w*h>8e6)throw Error('GIF 尺寸過大，請先縮小。');
 if(source.reduce((sum,x)=>sum+x.image.descriptor.width*x.image.descriptor.height,0)>12e6)throw Error('GIF 動畫解碼後過大，請縮小尺寸或減少影格。');
 const frames=[];for(let i=0;i<source.length;i++){signal?.throwIfAborted();frames.push(decompressFrame(source[i],parsed.gct,true));if(i%8===0){onProgress({phase:'處理 GIF 動畫',completed:i+1,count:source.length});await new Promise(r=>setTimeout(r,0))}}if(!frames.length)throw Error('GIF 沒有可播放的影格');
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d'),patch=document.createElement('canvas'),texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;let index=0,elapsed=0,previous=null,restore=null;
 const transparent=frames.some(f=>f.transparentIndex!==undefined),bg=parsed.gct?.[parsed.lsd.backgroundColorIndex]||[0,0,0];function clear(x,y,width,height){ctx.clearRect(x,y,width,height);if(!transparent){ctx.fillStyle='rgb('+bg.join(',')+')';ctx.fillRect(x,y,width,height)}}
 function draw(frame){if(previous?.disposalType===2){const d=previous.dims;clear(d.left,d.top,d.width,d.height)}else if(previous?.disposalType===3&&restore)ctx.putImageData(restore,0,0);restore=frame.disposalType===3?ctx.getImageData(0,0,w,h):null;const d=frame.dims;patch.width=d.width;patch.height=d.height;patch.getContext('2d').putImageData(new ImageData(frame.patch,d.width,d.height),0,0);ctx.drawImage(patch,d.left,d.top);previous=frame;texture.needsUpdate=true}
 clear(0,0,w,h);draw(frames[0]);return {texture,aspect:w/h,kind:'gif',duration:frames.reduce((n,f)=>n+Math.max(20,f.delay||100),0)/1000,play:()=>Promise.resolve(),pause(){},update(dt){elapsed+=dt*1000;let steps=0;while(elapsed>=Math.max(20,frames[index].delay||100)&&steps++<30){elapsed-=Math.max(20,frames[index].delay||100);index=(index+1)%frames.length;if(index===0){clear(0,0,w,h);previous=null;restore=null}draw(frames[index])}},dispose(){texture.dispose();frames.length=0;canvas.width=patch.width=1}};
}
export function standeeMesh(media,height=.55){const mesh=new T.Mesh(new T.PlaneGeometry(height*media.aspect,height),new T.MeshBasicMaterial({map:media.texture,transparent:true,alphaTest:.005,side:T.DoubleSide,depthWrite:false}));mesh.position.y=height/2;mesh.renderOrder=1;return mesh}
