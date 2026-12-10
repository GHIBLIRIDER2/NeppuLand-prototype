import {observeMotion,trackingScale} from './tracking-health.js';
import {requestCameraFocus} from './camera-focus.js';
import {projectionConfig,validReality} from './tracking-state.js';
import {SurfacePoints} from './surface-points.js';
import * as T from 'three';
let sdkTask;
export function loadWorldSDK(){
 if(sdkTask)return sdkTask;
 sdkTask=new Promise((resolve,reject)=>{
  if(window.XR8?.XrController){resolve(window.XR8);return}
  let timer;const done=()=>{clearTimeout(timer);window.removeEventListener('xrloaded',done);window.XR8?resolve(window.XR8):reject(Error('AR 引擎未就緒'))};
  window.addEventListener('xrloaded',done,{once:true});const script=document.createElement('script');script.src=new URL('./vendor/xr8/xr.js',location.href).href;script.async=true;script.dataset.preloadChunks='slam';script.onerror=()=>{clearTimeout(timer);window.removeEventListener('xrloaded',done);script.remove();reject(Error('AR 引擎載入失敗，請檢查網路後重試。'))};timer=setTimeout(()=>{script.onerror()},15000);document.head.append(script);
 }).catch(e=>{sdkTask=null;throw e});return sdkTask;
}
export class BrowserWorldSession extends EventTarget{
 constructor({XR8,canvas,onFrame,onReady,onError,onStatus=()=>{}}){super();Object.assign(this,{XR8,canvas,onFrame,onReady,onError,onStatus});this.surfaces=new SurfacePoints();this.visibilityState='visible';this.canvas.style&&(this.canvas.style.objectFit='contain');this.ended=false;this.ready=false;this.scan={stage:'starting',message:'正在啟動空間追蹤…'}}
 async start(){
  const xr=this.XR8;this.camera=new T.PerspectiveCamera();this.camera.near=.01;this.camera.far=30;
  // Official public pipeline API only. The distributed binary remains unmodified.
  xr.XrController.configure({disableWorldTracking:false,enableWorldPoints:true,scale:trackingScale(globalThis.location?.search||'')});
  this.startedAt=performance.now();this.motion=observeMotion(window);this.updates=0;this.resizeCount=0;this.scaleMode=trackingScale(globalThis.location?.search||'');const session=this;
  this.module={name:'neppuland-photo',onStart({GLctx,canvasWidth,canvasHeight,stream}){
   if(session.ended)return;
   session.renderer=new T.WebGLRenderer({canvas:session.canvas,context:GLctx,alpha:false,antialias:true});session.renderer.autoClear=false;session.renderer.setSize(canvasWidth,canvasHeight,false);session.renderer.shadowMap.enabled=true;session.renderer.shadowMap.type=T.PCFSoftShadowMap;
   session.lastCanvasSize=canvasWidth+'x'+canvasHeight;session.focusTrack=stream?.getVideoTracks?.()[0]||null;xr.XrController.updateCameraProjectionMatrix({...projectionConfig(canvasWidth,canvasHeight),origin:{x:0,y:1.5,z:0},facing:{w:1,x:0,y:0,z:0}});session.renderer.xr.getCamera=()=>session.camera;session.ready=true;session.onReady(session);
  },onUpdate({processCpuResult}){session.updates++;session.reality=processCpuResult?.reality},onRender(){
   if(!session.ready||session.ended)return;const r=session.reality;if(!validReality(r)){session.scan={stage:'projection',message:'正在等待相機位置與投影資料…'};session.onStatus({...session.scan,tracking:r?.trackingStatus||'INITIALIZING',reason:r?.trackingReason||'等待有效位置',points:r?.worldPoints?.length||0,projection:false});session.renderer.resetState();session.renderer.clearDepth();session.onFrame(performance.now(),session.frame(false));return;}
   const c=session.camera;c.position.set(r.position.x,r.position.y,r.position.z);c.quaternion.set(r.rotation.x,r.rotation.y,r.rotation.z,r.rotation.w);c.projectionMatrix.fromArray(r.intrinsics);c.projectionMatrixInverse.copy(c.projectionMatrix).invert();c.updateMatrixWorld(true);
   const tracked=r.trackingStatus==='NORMAL';if(tracked)session.surfaces.observe(r.worldPoints,c.position);else if(performance.now()-(session.lastTrackedAt||0)>1500)session.surfaces.reset();if(tracked)session.lastTrackedAt=performance.now();
   session.scan=tracked?{stage:session.surfaces.levels.length?'aim':'surface',message:session.surfaces.reason}:{stage:'tracking',message:performance.now()-session.startedAt>8000?'空間追蹤初始化未完成，可按「重新初始化追蹤」；若仍無效請複製檢查資訊。':'正在建立空間追蹤，請對準有紋理的表面左右平移手機。'};session.onStatus({...session.scan,engineVersion:'4.1.8',scaleMode:session.scaleMode,initSeconds:Math.round((performance.now()-session.startedAt)/1000),engineUpdates:session.updates,canvasResizes:session.resizeCount,sensors:{...session.motion.data},cameraSettings:cameraSettings(session.focusTrack),surfaceLevels:session.surfaces.levels.length,tracking:r.trackingStatus,reason:r.trackingReason||'',points:r.worldPoints?.length||0,cachedPoints:session.surfaces.points.size,planePoints:session.surfaces.level?.count||0,projection:true,bufferSize:session.canvas.width+'×'+session.canvas.height,displaySize:Math.round(session.canvas.getBoundingClientRect?.().width||0)+'×'+Math.round(session.canvas.getBoundingClientRect?.().height||0),projectionAspect:Number((r.intrinsics[5]/r.intrinsics[0]).toFixed(4)),bufferAspect:Number((session.canvas.width/session.canvas.height).toFixed(4))});session.renderer.resetState();session.renderer.clearDepth();session.onFrame(performance.now(),session.frame(tracked));
  },onCanvasSizeChange({canvasWidth,canvasHeight}){const key=canvasWidth+'x'+canvasHeight;if(key===session.lastCanvasSize)return;session.lastCanvasSize=key;session.resizeCount++;session.renderer?.setSize(canvasWidth,canvasHeight,false);xr.XrController.updateCameraProjectionMatrix(projectionConfig(canvasWidth,canvasHeight))},onException(error){session.onError(Error(error?.message||'AR 追蹤引擎發生錯誤'))},onAttach({stream}){const track=stream?.getVideoTracks?.()[0];if(track&&track!==session.focusTrack){session.focusTrack=track;requestCameraFocus(track).then(result=>session.onStatus({focus:result.message}))}},onCameraStatusChange({status,stream}){session.focusTrack=stream?.getVideoTracks?.()[0]||session.focusTrack;if(status==='failed')session.onError(Error('相機開啟失敗，請確認後鏡頭與權限。'))}};
  this.modules=[xr.GlTextureRenderer.pipelineModule(),xr.XrController.pipelineModule(),this.module];xr.addCameraPipelineModules(this.modules);
  xr.run({canvas:this.canvas,webgl2:true,allowedDevices:xr.XrConfig.device().MOBILE,cameraConfig:{direction:xr.XrConfig.camera().BACK},sessionConfiguration:{defaultEnvironment:{disabled:true}},glContextConfig:{antialias:true,alpha:false,preserveDrawingBuffer:false}});
 }
 frame(tracked){const c=this.camera,session=this;return {getViewerPose(){return tracked?{emulatedPosition:false,transform:{position:c.position},views:[{camera:{width:session.canvas.width,height:session.canvas.height}}]}:null},getHitTestResults(source){if(source?.cancelled||!tracked)return [];const dir=c.getWorldDirection(new T.Vector3()),p=session.surfaces.intersect(c.position,dir);session.scan={stage:p?'stabilizing':'aim',message:session.surfaces.reason};if(!p)return [];const matrix=new T.Matrix4().makeTranslation(p.x,p.y,p.z).toArray();return [{getPose:()=>({transform:{matrix}})}]}}}
 recenter(){if(typeof this.XR8.XrController.recenter!=='function')return false;this.surfaces.reset();this.lastTrackedAt=0;this.startedAt=performance.now();this.XR8.XrController.recenter();return true}
 scanMessage(){return this.scan?.message||'等待空間追蹤資料…'}
 async requestReferenceSpace(){return {}}
 async requestHitTestSource(){this.surfaces.reset();return {cancelled:false,cancel(){this.cancelled=true}}}
 async end(){if(this.ended)return;this.ended=true;this.ready=false;this.motion?.dispose();this.XR8.stop();this.XR8.removeCameraPipelineModules(this.modules);this.dispatchEvent(new Event('end'))}
}

function cameraSettings(track){const s=track?.getSettings?.()||{};return {width:s.width,height:s.height,frameRate:s.frameRate,facingMode:s.facingMode,focusMode:s.focusMode}}
