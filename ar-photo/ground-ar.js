import {standeeMesh} from './standee-media.js';
export {loadStandee} from './standee-media.js';
import {readCamera,pixelsCanvas,photoOverlayPixels} from './xr-photo.js';
import * as T from 'three';
import {GLTFLoader} from './kiosk/vendor/GLTFLoader.js';
import {GroundLock} from './ground-lock.js';
export async function createGroundAR({button,check,say,onPhoto=()=>{},modelData=null,signal=null,modelOptions={},webcam=false}){
 const lock=new GroundLock(),overlay=document.getElementById('xr-overlay'),status=document.getElementById('xr-live-status'),place=document.getElementById('xr-place'),reset=document.getElementById('xr-reset'),exit=document.getElementById('xr-exit');
 let session,space,source,anchor,hit,frameNow,renderer,scene,camera,root,content,character,mixer,reticle,lastTime=0,placing=false,previousTracking,pendingPlace=false,generation=0,pendingPhoto=false,binding=null;
 const shutter=document.getElementById("xr-shutter");
 const standeeRoot=new T.Group();let media=null,mode="3d",cameraStream=null,video=null;
 const log=(k,v)=>check(k,v),tell=t=>{status.textContent=t;say(t)};
 const loader=new GLTFLoader();const gltf=modelData?await loader.parseAsync(modelData,new URL('.',new URL(modelOptions.glb||'assets/robot-dance.glb',location.href)).href):await loader.loadAsync('./assets/robot-dance.glb');signal?.throwIfAborted();
 character=gltf.scene;mixer=new T.AnimationMixer(character);const clip=gltf.animations.find(x=>x.name===(modelOptions.animation??'Dance'))||gltf.animations[0];if(clip)mixer.clipAction(clip).play();mixer.update(0);character.updateMatrixWorld(true);
 // Precise deformed vertices, rather than bind-pose accessor bounds.
 const bounds=new T.Box3().setFromObject(character,true),height=bounds.max.y-bounds.min.y;
 if(!Number.isFinite(height)||height<=0)throw Error('無法計算角色尺寸');
 const baseHeightCm=Math.max(10,Math.min(300,Number(modelOptions.heightCm)||55));const factor=baseHeightCm/100/height;character.scale.multiplyScalar(factor);character.position.add(new T.Vector3(-(bounds.min.x+bounds.max.x)/2,-bounds.min.y,-(bounds.min.z+bounds.max.z)/2).multiplyScalar(factor));
 character.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false}});
 log('動畫模型',`已載入；精確頂點貼地，自訂模型已就緒；${clip?.name||'無動畫'}`);
 async function start(){
  if(document.visibilityState!=='visible'){say('請回到此頁面，再按「開始拍照」。');return}
  if(renderer||session)return;
  button.disabled=true;tell('正在開啟相機，請允許權限…');const preview=document.getElementById("photo-preview");if(preview)preview.hidden=true;
  try{
   // A hit-test failure must fail explicitly, never show a floating fallback model.
   if(!webcam)session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['hit-test','dom-overlay'],optionalFeatures:['anchors','camera-access'],domOverlay:{root:overlay}});
   if(session)session.addEventListener('end',cleanup,{once:true});if(webcam){cameraStream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:(['ios','android'].includes(window.__arDevice)||/Android|iPhone|iPad|iPod/.test(navigator.userAgent))?{exact:'environment'}:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}});if(cameraStream.getVideoTracks()[0]?.getSettings?.().facingMode==='user'){cameraStream.getTracks().forEach(t=>t.stop());throw Error('未取得後鏡頭，請檢查相機權限後重試。')}video=document.createElement('video');video.autoplay=true;video.muted=true;video.playsInline=true;video.srcObject=cameraStream;video.className='standee-camera';document.body.append(video);await video.play()}overlay.hidden=false;
   renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:false});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.xr.enabled=!webcam;renderer.xr.setReferenceSpaceType('local');renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.domElement.className='xr-canvas';document.body.append(renderer.domElement);
   scene=new T.Scene();camera=new T.PerspectiveCamera();root=new T.Group();root.matrixAutoUpdate=false;root.visible=false;content=new T.Group();content.add(character,standeeRoot);root.add(content);scene.add(root);applySize();
   scene.add(new T.HemisphereLight(0xffffff,0x777777,2));const sun=new T.DirectionalLight(0xffffff,2.5);sun.position.set(-1,3,1);sun.castShadow=true;sun.shadow.mapSize.set(512,512);sun.shadow.camera.left=-1.5;sun.shadow.camera.right=1.5;sun.shadow.camera.top=1.5;sun.shadow.camera.bottom=-1.5;sun.shadow.normalBias=.015;content.add(sun);content.add(sun.target);
   const ground=new T.Mesh(new T.PlaneGeometry(4,4),new T.ShadowMaterial({opacity:.5,depthWrite:false}));ground.rotation.x=-Math.PI/2;ground.position.y=-.003;ground.receiveShadow=true;content.add(ground);
   reticle=new T.Mesh(new T.RingGeometry(.12,.15,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffcc66,side:T.DoubleSide}));reticle.matrixAutoUpdate=false;reticle.visible=false;scene.add(reticle);
   const badge=document.getElementById('xr-mode-note');if(badge)badge.textContent=webcam?'一般相機 · 無地面定位':'地面 AR';
   if(webcam){camera.position.set(0,.3,1.3);camera.lookAt(0,.3,0);camera.near=.01;camera.far=20;root.matrix.identity();root.visible=true;lock.locked={x:0,y:0,z:0};place.hidden=true;setEditing(true);if(shutter)shutter.disabled=false;tell('可調整大小與方向，再按拍照。');let previous=performance.now();renderer.setAnimationLoop(time=>{const dt=Math.min((time-previous)/1000,.1);previous=time;const width=innerWidth,height=innerHeight;if(renderer.domElement.width!==Math.floor(width*renderer.getPixelRatio())||renderer.domElement.height!==Math.floor(height*renderer.getPixelRatio()))renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();mixer.update(dt);media?.update(dt);renderer.render(scene,camera);if(pendingPhoto){pendingPhoto=false;try{captureWebcam()}catch(e){tell('拍照失敗：'+e.message)}}});media?.play().catch(()=>tell('請點選「播放立牌」開始影片。'));return}
   await renderer.xr.setSession(session);try{binding=new XRWebGLBinding(session,renderer.getContext())}catch{binding=null}if(shutter){shutter.disabled=true;shutter.hidden=false;}setEditing(false);space=renderer.xr.getReferenceSpace();const viewerSpace=await session.requestReferenceSpace('viewer');source=await session.requestHitTestSource({space:viewerSpace,entityTypes:['plane']});
   if(!source)throw Error('系統未提供地面命中來源');lock.reset();anchor=null;hit=null;lastTime=0;placing=false;previousTracking=undefined;place.disabled=true;reset.disabled=false;log('地面偵測','hit-test 必要功能已取得，等待穩定水平面');log('錨點','尚未放置');tell('緩慢移動手機，尋找地面。');
   renderer.setAnimationLoop(render);if(mode==='standee')media?.play().catch(()=>tell('請點選「播放立牌」開始影片。'));
  }catch(e){log('網頁 AR 啟動',`${e.name}: ${e.message}`);say(document.visibilityState!=='visible'?'請回到此頁面，再按「開始拍照」。':e.name==='NotAllowedError'?'未取得相機或 AR 權限，請允許後重試。':'相機 AR 未能啟動，請回到本頁重新按「開始拍照」。');if(session)await session.end().catch(()=>{});else cleanup()}
 }
 function render(time,frame){
  if(!frame||!space)return;frameNow=frame;const pose=frame.getViewerPose(space),tracking=!!pose&&!pose.emulatedPosition;
  if(tracking!==previousTracking){log('空間追蹤',tracking?'位置追蹤中':'位置追蹤不足，暫停顯示');previousTracking=tracking;if(tracking&&lock.locked)status.textContent='站到角色旁邊，按下白色快門。'}
  if(!tracking){root.visible=false;reticle.visible=false;place.disabled=true;lock.observe(null);status.textContent='請緩慢移動手機，重新找到地面。';if(shutter)shutter.disabled=true;renderer.render(scene,camera);return}
  if(lock.locked){
   root.visible=true;
   if(anchor){const ap=frame.getPose(anchor.anchorSpace,space);root.visible=!!ap;if(ap)root.matrix.fromArray(ap.transform.matrix)}
  }else{
   hit=null;let p=null;
   for(const result of frame.getHitTestResults(source)){const hp=result.getPose(space);if(!hp)continue;const m=hp.transform.matrix;const distance=Math.hypot(m[12]-pose.transform.position.x,m[13]-pose.transform.position.y,m[14]-pose.transform.position.z);if(m[5]>.94&&distance>.25&&distance<5){hit=result;p={x:m[12],y:m[13],z:m[14],up:m[5]};reticle.matrix.fromArray(m);break}}
   lock.observe(p);reticle.visible=!!p;reticle.material.color.set(lock.candidate?0x99ff88:0xffcc66);place.disabled=!lock.candidate||placing;status.textContent=lock.candidate?'按「放在這裡」放置角色。':p?'找到水平面，請保持穩定…':'對準地板，緩慢移動手機。';
  }
  if(shutter){const canShoot=!!binding&&!!pose.views[0]?.camera&&!!lock.locked&&root.visible;shutter.disabled=!canShoot;shutter.title=canShoot?'拍照':!lock.locked?'請先放置角色':'此裝置未提供合照影像';const alt=document.getElementById("xr-fallback");if(alt)alt.hidden=!lock.locked||canShoot;if(lock.locked&&!canShoot)status.textContent="此手機目前無法取得合照影像，可改用一般相機合照。";}
  if(pendingPlace){pendingPlace=false;placeModel().catch(e=>log('放置錯誤',e.message))}
  const dt=lastTime?Math.min((time-lastTime)/1000,.05):0;lastTime=time;mixer.update(dt);if(mode==='standee')media?.update(dt);renderer.render(scene,camera);
  if(pendingPhoto){pendingPhoto=false;try{capture(frame,pose.views[0])}catch(e){tell("拍照失敗，請重試或使用一般相機。");log("拍照失敗",e.message)}finally{renderer.resetState()}}
 }
 async function placeModel(){
  const ticket=generation;const p=lock.place();if(!p||!hit||!frameNow)return;placing=true;place.disabled=true;reticle.visible=false;root.matrix.makeTranslation(p.x,p.y,p.z);root.visible=true;setEditing(true);place.hidden=true;log('地面放置',`已鎖定 (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})m`);tell('已放置；移動手機確認角色留在原位。請站到角色旁邊，按下白色快門。');
  if(hit.createAnchor){try{const created=await hit.createAnchor();if(ticket!==generation||!session){created.delete();return}anchor=created;log('錨點','已建立原生空間錨點')}catch(e){log('錨點',`未建立（${e.name}）；使用固定本地座標，可能漂移`)}}
  else log('錨點','裝置未提供；使用固定本地座標，可能漂移');placing=false;
 }
 function capture(frame,view){
  if(!binding||!view.camera||!lock.locked||!root.visible)throw Error("相機影像尚未準備好");
  const texture=binding.getCameraImage(view.camera);if(!texture)throw Error("沒有相機影像");const ratio=Math.min(1,1600/Math.max(view.camera.width,view.camera.height)),w=Math.round(view.camera.width*ratio),h=Math.round(view.camera.height*ratio);
  const background=readCamera(renderer.getContext(),texture,w,h);renderer.resetState();const photoCamera=new T.PerspectiveCamera();photoCamera.matrixAutoUpdate=false;photoCamera.matrix.fromArray(view.transform.matrix);photoCamera.matrixWorld.copy(photoCamera.matrix);photoCamera.matrixWorldInverse.copy(photoCamera.matrixWorld).invert();photoCamera.projectionMatrix.fromArray(view.projectionMatrix);photoCamera.projectionMatrixInverse.copy(photoCamera.projectionMatrix).invert();
  const target=new T.WebGLRenderTarget(w,h),pixels=new Uint8Array(w*h*4),wasXR=renderer.xr.enabled,oldTarget=renderer.getRenderTarget();
  try{renderer.xr.enabled=false;renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear();renderer.render(scene,photoCamera);renderer.readRenderTargetPixels(target,0,0,w,h,pixels)}finally{renderer.setRenderTarget(oldTarget);renderer.xr.enabled=wasXR;target.dispose()}
  photoOverlayPixels(pixels);
  const canvas=pixelsCanvas(background,w,h);canvas.getContext("2d").drawImage(pixelsCanvas(pixels,w,h),0,0);canvas.toBlob(blob=>{if(blob)onPhoto(blob);else tell("照片處理失敗，請重試。")},"image/jpeg",.94);
 }
 function resetModel(){if(webcam){tell('一般相機立牌未作地面定位；可用大小與轉向調整。');return}setEditing(false);place.hidden=false;generation++;pendingPlace=false;anchor?.delete();anchor=null;lock.reset();root.visible=false;hit=null;place.disabled=true;log('地面放置','重新掃描，尚未放置');tell('重新尋找穩定水平面。')}
 function cleanup(){generation++;pendingPlace=false;pendingPhoto=false;binding=null;renderer?.setAnimationLoop(null);source?.cancel();anchor?.delete();anchor=null;source=null;session=null;frameNow=null;lock.reset();media?.pause();cameraStream?.getTracks().forEach(t=>t.stop());cameraStream=null;video?.remove();video=null;character?.removeFromParent();standeeRoot.removeFromParent();scene?.traverse(o=>{if(o===character||character?.getObjectById(o.id))return;o.geometry?.dispose();if(o.material?.isShadowMaterial||o===reticle)o.material.dispose();o.shadow?.dispose()});renderer?.dispose();renderer?.domElement.remove();renderer=null;overlay.hidden=true;place.hidden=false;setEditing(false);button.disabled=false;log('網頁 AR 狀態','已離開地面 AR')}
 const size=document.getElementById('xr-size'),sizeText=document.getElementById('xr-size-value');if(size){size.min=String(Math.min(baseHeightCm,Number(modelOptions.minCm)||20));size.max=String(Math.max(baseHeightCm,Number(modelOptions.maxCm)||150));size.value=String(baseHeightCm)}
 function applySize(){if(!content)return;const cm=Number(size?.value||55);content.scale.setScalar(cm/baseHeightCm);if(sizeText)sizeText.textContent=cm+' 公分'}
 function setEditing(enabled){const controls=document.getElementById('xr-edit');if(controls)controls.hidden=!enabled}
 size?.addEventListener('input',applySize);
 document.getElementById('xr-turn-left')?.addEventListener('click',()=>{if(content)content.rotation.y+=Math.PI/8});
 document.getElementById('xr-turn-right')?.addEventListener('click',()=>{if(content)content.rotation.y-=Math.PI/8});
 shutter?.addEventListener('click',()=>{pendingPhoto=true});
 overlay.addEventListener('beforexrselect',e=>e.preventDefault());place.addEventListener('click',()=>{pendingPlace=true});reset.addEventListener('click',resetModel);exit.addEventListener('click',()=>session?session.end():cleanup());button.addEventListener('click',start);
 function setMode(next){mode=next==='standee'?'standee':'3d';character.visible=mode==='3d';standeeRoot.visible=mode==='standee';if(mode==='standee'&&renderer)media?.play().catch(()=>{});else media?.pause()}
 function setMedia(next){media?.dispose();media=next;for(const mesh of [...standeeRoot.children]){standeeRoot.remove(mesh);mesh.geometry.dispose();mesh.material.dispose()}standeeRoot.add(standeeMesh(media,baseHeightCm/100));setMode(mode)}
 document.getElementById('xr-play-media')?.addEventListener('click',()=>media?.play().catch(()=>tell('影片無法播放，請換一支影片。')));
 function captureWebcam(){
  if(!video||video.readyState<2)throw Error('相機尚未準備好');const ratio=Math.min(1,1600/Math.max(innerWidth,innerHeight)),w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio),canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d'),vw=video.videoWidth,vh=video.videoHeight,scale=Math.max(w/vw,h/vh),sw=w/scale,sh=h/scale;ctx.drawImage(video,(vw-sw)/2,(vh-sh)/2,sw,sh,0,0,w,h);
  const target=new T.WebGLRenderTarget(w,h),pixels=new Uint8Array(w*h*4);try{renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear();renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,w,h,pixels)}finally{renderer.setRenderTarget(null);target.dispose()}ctx.drawImage(pixelsCanvas(photoOverlayPixels(pixels),w,h),0,0);canvas.toBlob(blob=>{if(blob)onPhoto(blob)},'image/jpeg',.94);
 }
 return {start,setMode,setMedia};
}
