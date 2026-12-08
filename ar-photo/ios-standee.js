import * as T from 'three';
import {USDZExporter} from './vendor/exporters/USDZExporter.js';
import {waitForForeground} from './visibility.js';
function pause(){return new Promise(r=>setTimeout(r,0))}
async function seek(video,time,signal){await waitForForeground(signal);if(Math.abs(video.currentTime-time)<.001&&video.readyState>=2)return;await new Promise((resolve,reject)=>{let done=false;const timer=setTimeout(()=>finish(Error('影片影格讀取失敗，請換成 H.264 MP4。')),5000);const poll=setInterval(()=>{if(!video.seeking&&video.readyState>=2&&Math.abs(video.currentTime-time)<.1)finish()},80);function finish(error){if(done)return;done=true;clearTimeout(timer);clearInterval(poll);video.removeEventListener('seeked',onSeek);signal?.removeEventListener('abort',abort);error?reject(error):resolve()}function onSeek(){if(video.readyState>=2)finish()}function abort(){finish(new DOMException('Aborted','AbortError'))}video.addEventListener('seeked',onSeek);signal?.addEventListener('abort',abort,{once:true});video.currentTime=time})}
export async function buildIOSStandee(media,{heightCm=55,onProgress=()=>{},signal}={}){
 await waitForForeground(signal);signal?.throwIfAborted();media.pause();const image=media.texture.image,animated=media.kind==='gif'||media.kind==='video',duration=animated?media.duration:0;
 if(animated&&(!Number.isFinite(duration)||duration<=0))throw Error('無法讀取動畫長度。');
 if(duration>12)throw Error('iPhone 動畫立牌目前限 12 秒，請先裁短影片／GIF；不會自行截斷。');
 const count=animated?Math.max(2,Math.min(48,Math.ceil(duration*4))):1,cols=Math.ceil(Math.sqrt(count)),rows=Math.ceil(count/cols),cell=animated?Math.min(512,Math.floor(2048/Math.max(cols,rows))):1024;
 const aspect=media.aspect,tw=aspect>=1?cell:Math.max(1,Math.round(cell*aspect)),th=aspect>=1?Math.max(1,Math.round(cell/aspect)):cell;
 const atlas=document.createElement('canvas');atlas.width=tw*cols;atlas.height=th*rows;const ctx=atlas.getContext('2d');let previous=0;
 for(let i=0;i<count;i++){await waitForForeground(signal);signal?.throwIfAborted();const time=animated?i*duration/count:0;if(media.kind==='video')await seek(image,time,signal);else if(media.kind==='gif'&&i)media.update(time-previous);previous=time;ctx.drawImage(image,(i%cols)*tw,Math.floor(i/cols)*th,tw,th);onProgress({phase:animated?'轉換 iPhone 動畫影格':'轉換 iPhone 立牌',completed:i+1,count});await pause()}
 const texture=new T.CanvasTexture(atlas);texture.colorSpace=T.SRGBColorSpace;const material=new T.MeshStandardMaterial({map:texture,transparent:true,roughness:1,metalness:0,side:T.DoubleSide});const scene=new T.Scene(),height=heightCm/100,tracks=[];
 for(let i=0;i<count;i++){const geometry=new T.PlaneGeometry(height*aspect,height);geometry.translate(0,height/2,0);const uv=geometry.attributes.uv,col=i%cols,row=Math.floor(i/cols);for(let k=0;k<uv.count;k++)uv.setXY(k,(col+uv.getX(k))/cols,1-(row+1-uv.getY(k))/rows);const mesh=new T.Mesh(geometry,material);mesh.name='Frame_'+i;scene.add(mesh);
  if(animated){const start=i*duration/count,end=(i+1)*duration/count,eps=Math.min(.0001,duration/count/10),tiny=.000001,times=[],values=[];function add(t,v){if(times.length&&t<=times.at(-1))return;times.push(t);values.push(v,v,v)}add(0,i===0?1:tiny);if(i>0){add(Math.max(0,start-eps),tiny);add(start,1)}add(end-eps,1);add(end,tiny);add(duration,tiny);tracks.push(new T.VectorKeyframeTrack(mesh.uuid+'.scale',times,values,T.InterpolateDiscrete))}
 }
 scene.updateMatrixWorld(true);onProgress({phase:'打包 Apple AR 立牌…',indeterminate:true});await pause();signal?.throwIfAborted();
 try{const data=await new USDZExporter().parseAsync(scene,{quickLookCompatible:true,maxTextureSize:2048,animations:animated?[new T.AnimationClip('Standee',duration,tracks)]:[],animationFrameRate:24});signal?.throwIfAborted();return {blob:new Blob([data],{type:'model/vnd.usdz+zip'}),animated,frames:count,duration};}
 finally{scene.traverse(o=>o.geometry?.dispose());material.dispose();texture.dispose();atlas.width=atlas.height=1}
}
