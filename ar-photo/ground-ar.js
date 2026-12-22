import {configureModelTextures} from './model-textures.js';
import {requestCameraFocus,attachFocusTap} from './camera-focus.js';
import {BrowserWorldSession,loadWorldSDK} from './browser-world.js';
import {createPhotoLighting,DEFAULT_LIGHT} from './photo-lighting.js';
import {attachPinch} from './pinch.js';
export {buildIOSStandee} from './ios-standee.js';
import {safely,endSession} from './session-life.js';
import {standeeMesh} from './standee-media.js';
export {loadStandee} from './standee-media.js';
import {readCamera,pixelsCanvas,photoOverlayPixels,photoSize,photoTargetOptions} from './xr-photo.js';
import * as T from 'three';
import {GLTFLoader} from './kiosk/vendor/GLTFLoader.js';
import {GroundLock} from './ground-lock.js';
export async function createGroundAR({button,check,say,onPhoto=()=>{},modelData=null,signal=null,modelOptions={},webcam=false,crossPlatform=false}){
 const trackingInfo={engineVersion:'4.4.0',captureMode:crossPlatform?'web-world':webcam?'camera':'native-webxr',model:modelOptions.glb||'robot-dance.glb'};let lastInfo=0;function paintInfo(){const el=document.getElementById('xr-tracking-info');if(el)el.textContent=JSON.stringify(trackingInfo,null,2)}
 const lock=new GroundLock(),overlay=document.getElementById('xr-overlay'),status=document.getElementById('xr-live-status'),place=document.getElementById('xr-place'),reset=document.getElementById('xr-reset'),exit=document.getElementById('xr-exit');
 let session,space,source,anchor,hit,frameNow,renderer,scene,camera,root,content,character,mixer,reticle,lastTime=0,placing=false,previousTracking,pendingPlace=false,generation=0,pendingPhoto=false,binding=null;
 let changingMaterial=false,interrupted=false,pickerTimer=null,savedYaw=0;
 let opening=null,world=null,motionRequest=null,watchdog=null,lastWorldFrame=0,backupReported=false;
 const lighting=createPhotoLighting();
 let starting=false,closing=null,needsReload=false,epoch=0,scanEpoch=0;
 const retryTracking=document.getElementById('xr-retry-tracking');retryTracking?.addEventListener('click',async()=>{if(!world||lock.locked)return;try{if(!world.recenter())throw Error('引擎未提供重新初始化，請關閉相機後重新開始。');await resetModel();retryTracking.hidden=true;tell('已重新初始化，請對準有紋理的表面左右平移手機。')}catch(e){tell(e.message)}});
 const shutter=document.getElementById("xr-shutter");
 const standeeRoot=new T.Group();let media=null,mode="3d",cameraStream=null,video=null,selectedFacing='environment',switchingCamera=false;
 const log=(k,v)=>check(k,v),tell=t=>{status.textContent=t;say(t)};
 const loader=configureModelTextures(new GLTFLoader(),{android:/Android/i.test(navigator.userAgent),report:info=>{check('modelTextures',info);Object.assign(trackingInfo,{modelTextures:info})}});const gltf=modelData?await loader.parseAsync(modelData,new URL('.',new URL(modelOptions.glb||'assets/robot-dance.glb',location.href)).href):await loader.loadAsync('./assets/robot-dance.glb');signal?.throwIfAborted();
 character=gltf.scene;mixer=new T.AnimationMixer(character);const clip=gltf.animations.find(x=>x.name===(modelOptions.animation??'Dance'))||gltf.animations[0];if(clip)mixer.clipAction(clip).play();mixer.update(0);character.updateMatrixWorld(true);
 // Precise deformed vertices, rather than bind-pose accessor bounds.
 const bounds=new T.Box3().setFromObject(character,true),height=bounds.max.y-bounds.min.y;
 if(!Number.isFinite(height)||height<=0)throw Error('無法計算角色尺寸');
 const baseHeightCm=Math.max(10,Math.min(300,Number(modelOptions.heightCm)||55));const factor=baseHeightCm/100/height;character.scale.multiplyScalar(factor);character.position.add(new T.Vector3(-(bounds.min.x+bounds.max.x)/2,-bounds.min.y,-(bounds.min.z+bounds.max.z)/2).multiplyScalar(factor));
 character.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false}});
 log('動畫模型',`已載入；精確頂點貼地，自訂模型已就緒；${clip?.name||'無動畫'}`);
 function start(){if(crossPlatform&&!webcam){const requests=[];for(const api of [window.DeviceMotionEvent,window.DeviceOrientationEvent])if(typeof api?.requestPermission==='function')requests.push(api.requestPermission());motionRequest=Promise.all(requests).then(values=>{if(values.some(v=>v!=='granted'))throw Error('請允許動作與方向權限，才能進行地面定位。')});motionRequest.catch(()=>{})}if(needsReload){location.reload();return}if(opening){say('相機正在切換，請稍後重試；若持續無法啟動，請重新整理頁面。');return}const task=startImpl();opening=task;task.finally(()=>{if(opening===task)opening=null}).catch(()=>{});return task}
 async function startImpl(){
  if(document.visibilityState!=='visible'){say('請回到此頁面，再按「開始拍照」。');return}
  if(needsReload){location.reload();return}
  if(closing){say('相機正在關閉，請稍後再按重新開始。');return}
  if(starting||renderer||session)return;starting=true;const ticket=++epoch;
  space=null;hit=null;frameNow=null;lastTime=0;previousTracking=undefined;lock.reset();
  interrupted=false;const resume=document.getElementById('xr-resume');if(resume)resume.hidden=true;overlay.classList.remove('xr-interrupted');
  button.disabled=true;tell('正在開啟相機，請允許權限…');const preview=document.getElementById("photo-preview");if(preview)preview.hidden=true;
  try{
   // A hit-test failure must fail explicitly, never show a floating fallback model.
   if(!webcam&&!crossPlatform){const acquired=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['hit-test','dom-overlay'],optionalFeatures:['anchors','camera-access'],domOverlay:{root:overlay}});if(ticket!==epoch||document.visibilityState!=='visible'){await endSession(acquired);return}session=acquired;}
   if(session){const owned=session;session.addEventListener('end',()=>{if(session===owned){epoch++;const preserve=changingMaterial;cleanup();if(preserve)showResume()}},{once:true});session.addEventListener('visibilitychange',()=>{if(session===owned&&owned.visibilityState==='hidden'&&!changingMaterial)stop('相機已暫停，請回到頁面重新開始。')});}
   if(!webcam&&crossPlatform){await startBrowser(ticket);return}
   if(webcam){cameraStream=await openCamera(selectedFacing);video=document.createElement('video');video.autoplay=true;video.muted=true;video.playsInline=true;video.srcObject=cameraStream;video.className='standee-camera';document.body.append(video);await video.play();requestCameraFocus(cameraStream.getVideoTracks()[0]).then(result=>{trackingInfo.focus=result.message;paintInfo()})}if(ticket!==epoch){cleanup();return}overlay.hidden=false;
   renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:false});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.xr.enabled=!webcam;renderer.xr.setReferenceSpaceType('local');renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.domElement.className='xr-canvas';document.body.append(renderer.domElement);
   setupScene();
   if(webcam){log('analyticsStarted','webcam');camera.position.set(0,.3,1.3);camera.lookAt(0,.3,0);camera.near=.01;camera.far=20;root.matrix.identity();root.visible=true;lock.locked={x:0,y:0,z:0};place.hidden=true;setEditing(true);if(shutter)shutter.disabled=false;tell('可調整大小與方向，再按拍照。');let previous=performance.now();renderer.setAnimationLoop(time=>{const dt=Math.min((time-previous)/1000,.1);previous=time;const width=innerWidth,height=innerHeight;if(renderer.domElement.width!==Math.floor(width*renderer.getPixelRatio())||renderer.domElement.height!==Math.floor(height*renderer.getPixelRatio()))renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();mixer.update(dt);media?.update(dt);renderer.render(scene,camera);if(pendingPhoto){pendingPhoto=false;try{captureWebcam()}catch(e){tell('拍照失敗：'+e.message)}}});media?.play().catch(()=>tell('請點選「播放立牌」開始影片。'));return}
   await renderer.xr.setSession(session);if(ticket!==epoch)return;try{binding=new XRWebGLBinding(session,renderer.getContext())}catch{binding=null}if(shutter){shutter.disabled=true;shutter.hidden=false;}setEditing(false);space=renderer.xr.getReferenceSpace();await rebuildHitSource(ticket);if(ticket!==epoch)return;
   if(!source)throw Error('系統未提供地面命中來源');lock.reset();anchor=null;hit=null;lastTime=0;placing=false;previousTracking=undefined;place.disabled=true;reset.disabled=false;syncPlacementUI(false);log('地面偵測','hit-test 必要功能已取得，等待穩定水平面');log('錨點','尚未放置');tell('緩慢移動手機，尋找地面。');
   renderer.setAnimationLoop(render);log('analyticsStarted','native-webxr');if(mode==='standee')media?.play().catch(()=>tell('請點選「播放立牌」開始影片。'));
  }catch(e){if(crossPlatform&&!webcam)log('backupRecommended',e.message);log('網頁 AR 啟動',`${e.name}: ${e.message}`);say(document.visibilityState!=='visible'?'請回到此頁面，再按「開始拍照」。':e.name==='NotAllowedError'?'未取得相機或 AR 權限，請允許後重試。':'相機 AR 未能啟動，請回到本頁重新按「開始拍照」。');await stop('相機未能啟動，請重新開始。')}finally{if(ticket===epoch)starting=false}
 }
 function setupScene(){
   scene=new T.Scene();camera=world?.camera||new T.PerspectiveCamera();root=new T.Group();root.matrixAutoUpdate=false;root.visible=false;content=new T.Group();content.rotation.y=savedYaw;content.add(character,standeeRoot);root.add(content);scene.add(root);applySize();
   scene.add(lighting.ambient);content.add(lighting.sun,lighting.sun.target);applyLighting();
   const ground=new T.Mesh(new T.PlaneGeometry(4,4),new T.ShadowMaterial({opacity:.5,depthWrite:false}));ground.rotation.x=-Math.PI/2;ground.position.y=-.003;ground.receiveShadow=true;content.add(ground);
   reticle=new T.Mesh(new T.RingGeometry(.12,.15,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffcc66,side:T.DoubleSide}));reticle.matrixAutoUpdate=false;reticle.visible=false;scene.add(reticle);
   const badge=document.getElementById('xr-mode-note');if(badge)badge.textContent=webcam?'一般相機 · 無地面定位':'地面 AR';
 }
 async function startBrowser(ticket){
  await motionRequest;const XR8=await loadWorldSDK();if(ticket!==epoch)return;
  const canvas=document.createElement('canvas');canvas.className='xr-canvas';canvas.width=Math.round(innerWidth*Math.min(devicePixelRatio,2));canvas.height=Math.round(innerHeight*Math.min(devicePixelRatio,2));document.body.append(canvas);
  let resolveReady,rejectReady;const ready=new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject});
  const owned=new BrowserWorldSession({XR8,canvas,onReady:async driver=>{try{
   if(ticket!==epoch){await driver.end();return}renderer=driver.renderer;requestCameraFocus(driver.focusTrack).then(result=>{trackingInfo.focus=result.message;paintInfo()});lastWorldFrame=performance.now();backupReported=false;clearInterval(watchdog);watchdog=setInterval(()=>{if(document.visibilityState==='visible'&&!changingMaterial&&!backupReported&&performance.now()-lastWorldFrame>15000){backupReported=true;log('backupRecommended','網頁 AR 暫時沒有追蹤畫面，可改用系統 AR 或一般相機。');tell('追蹤沒有回應，請按「系統 AR 備援」或一般相機。')}},1000);setupScene();overlay.hidden=false;const drawer=document.getElementById('xr-adjustments');if(drawer)drawer.open=false;space={};binding={browserWorld:true};source=await driver.requestHitTestSource();setEditing(false);syncPlacementUI(false);if(shutter)shutter.disabled=true;tell('對準有紋理的地板，緩慢左右移動手機。');log('analyticsStarted','web-world');resolveReady();
  }catch(e){rejectReady(e)}},onFrame:(time,frame)=>{lastWorldFrame=performance.now();if(world===owned&&renderer&&ticket===epoch)render(time,frame)},onStatus:info=>{const retry=document.getElementById('xr-retry-tracking');if(retry)retry.hidden=!!lock.locked||!(info.tracking==='LIMITED'&&info.initSeconds>=8);Object.assign(trackingInfo,info);if(performance.now()-lastInfo>700){lastInfo=performance.now();paintInfo()}},onError:error=>{log('backupRecommended',error.message);rejectReady(error);if(world===owned)stop(error.message)}});
  world=owned;session=owned;owned.addEventListener('end',()=>{if(session===owned){epoch++;const preserve=changingMaterial;cleanup();if(preserve)showResume()}},{once:true});
  try{await owned.start();let timer;try{await Promise.race([ready,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('相機啟動未完成，請重新開始。')),30000)})])}finally{clearTimeout(timer)}}catch(e){await owned.end();canvas.remove();throw e}
 }
 function syncPlacementUI(tracking=previousTracking===true){
  const waiting=!webcam&&!lock.locked&&!interrupted;
  place.hidden=!waiting;
  place.disabled=!waiting||!tracking||!source||!lock.candidate||placing||changingMaterial;
 }
 function render(time,frame){
  if(!frame||!space||!source||closing)return;frameNow=frame;const pose=frame.getViewerPose(space),tracking=!!pose&&!pose.emulatedPosition;
  if(tracking!==previousTracking){log('空間追蹤',tracking?'位置追蹤中':'位置追蹤不足，暫停顯示');previousTracking=tracking;if(tracking&&lock.locked)status.textContent='站到角色旁邊，按下白色快門。'}
  if(!tracking){Object.assign(trackingInfo,{scanStage:world?.scan?.stage||'tracking',scanMessage:world?.scanMessage?.()||'',placementReady:false});if(performance.now()-lastInfo>700){lastInfo=performance.now();paintInfo()}syncPlacementUI(false);root.visible=false;reticle.visible=false;place.disabled=true;lock.observe(null);status.textContent=world?.scanMessage()||'請對準有紋理的桌面或地板，左右平移手機約 20 公分，避免只原地轉動。';if(shutter)shutter.disabled=true;renderer.render(scene,camera);return}
  if(lock.locked){
   root.visible=true;
   if(anchor){const ap=frame.getPose(anchor.anchorSpace,space);root.visible=!!ap;if(ap)root.matrix.fromArray(ap.transform.matrix)}
  }else{
   hit=null;let p=null;
   for(const result of frame.getHitTestResults(source)){const hp=result.getPose(space);if(!hp)continue;const m=hp.transform.matrix;const distance=Math.hypot(m[12]-pose.transform.position.x,m[13]-pose.transform.position.y,m[14]-pose.transform.position.z);if(m[5]>.94&&distance>.25&&distance<5){hit=result;p={x:m[12],y:m[13],z:m[14],up:m[5]};reticle.matrix.fromArray(m);break}}
   lock.observe(p);reticle.visible=!!p;reticle.material.color.set(lock.candidate?0x99ff88:0xffcc66);status.textContent=lock.candidate?'按「放在這裡」放置角色。':p?'找到水平面，請保持穩定…':(world?.scanMessage()||'對準有紋理的桌面或地板，左右平移約 20 公分，再停穩。');
  }
  Object.assign(trackingInfo,{placementSamples:lock.samples.length,placementReady:!!lock.candidate,scanStage:world?.scan?.stage||'native-hit-test',scanMessage:world?.scanMessage?.()||'',candidateVisible:!!reticle?.visible});if(performance.now()-lastInfo>700){lastInfo=performance.now();paintInfo()}syncPlacementUI(true);
  if(shutter){const canShoot=!!binding&&!!pose.views[0]?.camera&&!!lock.locked&&root.visible;shutter.disabled=!canShoot;shutter.title=canShoot?'拍照':!lock.locked?'請先放置角色':'此裝置未提供合照影像';const alt=document.getElementById("xr-fallback");if(alt)alt.hidden=!lock.locked||canShoot;if(lock.locked&&!canShoot)status.textContent="此手機目前無法取得合照影像，可改用一般相機合照。";}
  if(pendingPlace){pendingPlace=false;placeModel().catch(e=>log('放置錯誤',e.message))}
  const dt=lastTime?Math.min((time-lastTime)/1000,.05):0;lastTime=time;mixer.update(dt);if(mode==='standee')media?.update(dt);renderer.render(scene,camera);
  if(lock.locked&&root.visible){const center=content.localToWorld(new T.Vector3(0,baseHeightCm/200,0)),distance=camera.getWorldPosition(new T.Vector3()).distanceTo(center),projected=center.clone().project(camera);Object.assign(trackingInfo,{placed:true,drawCalls:renderer.info?.render?.calls??null,modelDistance:Number(distance.toFixed(2)),modelInFrame:Math.abs(projected.x)<=1&&Math.abs(projected.y)<=1&&projected.z>=-1&&projected.z<=1});}
  if(pendingPhoto){pendingPhoto=false;try{capture(frame,pose.views[0])}catch(e){tell("拍照失敗，請重試或使用一般相機。");log("拍照失敗",e.message)}finally{renderer.resetState()}}
 }
 async function placeModel(){
  const ticket=generation;const p=lock.place();if(!p||!hit||!frameNow)return;placing=true;place.disabled=true;reticle.visible=false;root.matrix.makeTranslation(p.x,p.y,p.z);root.matrixWorldNeedsUpdate=true;root.visible=true;const drawer=document.getElementById('xr-adjustments');if(drawer)drawer.open=false;setEditing(true);place.hidden=true;log('地面放置',`已鎖定 (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})m`);tell('已放置；移動手機確認角色留在原位。請站到角色旁邊，按下白色快門。');
  if(hit.createAnchor){try{const created=await hit.createAnchor();if(ticket!==generation||!session){created.delete();return}anchor=created;log('錨點','已建立原生空間錨點')}catch(e){log('錨點',`未建立（${e.name}）；使用固定本地座標，可能漂移`)}}
  else log('錨點','裝置未提供；使用固定本地座標，可能漂移');placing=false;
 }
 function capture(frame,view){
  if(world){renderer.domElement.toBlob(blob=>{if(blob)onPhoto(blob);else tell("照片處理失敗，請重試。")},"image/jpeg",.97);return}
  if(!binding||!view.camera||!lock.locked||!root.visible)throw Error("相機影像尚未準備好");
  const texture=binding.getCameraImage(view.camera);if(!texture)throw Error("沒有相機影像");const {width:w,height:h}=photoSize(view.camera.width,view.camera.height);
  const background=readCamera(renderer.getContext(),texture,w,h);renderer.resetState();const photoCamera=new T.PerspectiveCamera();photoCamera.matrixAutoUpdate=false;photoCamera.matrix.fromArray(view.transform.matrix);photoCamera.matrixWorld.copy(photoCamera.matrix);photoCamera.matrixWorldInverse.copy(photoCamera.matrixWorld).invert();photoCamera.projectionMatrix.fromArray(view.projectionMatrix);photoCamera.projectionMatrixInverse.copy(photoCamera.projectionMatrix).invert();
  const target=new T.WebGLRenderTarget(w,h,photoTargetOptions(renderer)),pixels=new Uint8Array(w*h*4),wasXR=renderer.xr.enabled,oldTarget=renderer.getRenderTarget();
  try{renderer.xr.enabled=false;renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear();renderer.render(scene,photoCamera);renderer.readRenderTargetPixels(target,0,0,w,h,pixels)}finally{renderer.setRenderTarget(oldTarget);renderer.xr.enabled=wasXR;target.dispose()}
  photoOverlayPixels(pixels);
  const canvas=pixelsCanvas(background,w,h);canvas.getContext("2d").drawImage(pixelsCanvas(pixels,w,h),0,0);canvas.toBlob(blob=>{if(blob)onPhoto(blob);else tell("照片處理失敗，請重試。")},"image/jpeg",.97);
 }
 async function rebuildHitSource(ticket=epoch){
  const owned=session,request=++scanEpoch;const old=source;source=null;hit=null;frameNow=null;safely(()=>old?.cancel());
  if(!owned)return;const viewer=await owned.requestReferenceSpace('viewer');const next=await owned.requestHitTestSource({space:viewer,entityTypes:['plane']});
  if(ticket!==epoch||request!==scanEpoch||session!==owned){safely(()=>next?.cancel());return}source=next;
 }
 async function resetModel(){if(webcam){tell('一般相機沒有地面定位，可調整大小與方向。');return}if(!session||closing)return;setEditing(false);place.hidden=false;generation++;placing=false;pendingPlace=false;safely(()=>anchor?.delete());anchor=null;lock.reset();root.visible=false;reticle.visible=false;place.disabled=true;lastTime=0;previousTracking=undefined;tell('重新尋找地面…');try{await rebuildHitSource()}catch(e){log('重新掃描',e.message);await stop('地面偵測已中斷，請重新開始。')}}
 function cleanup(){
  clearInterval(watchdog);watchdog=null;if(retryTracking)retryTracking.hidden=true;
  pinch?.reset();focusTap?.reset();
  if(content)savedYaw=content.rotation.y;
  generation++;scanEpoch++;pendingPlace=false;pendingPhoto=false;binding=null;starting=false;world=null;
  safely(()=>renderer?.setAnimationLoop(null));safely(()=>source?.cancel());safely(()=>anchor?.delete());anchor=null;source=null;session=null;space=null;hit=null;frameNow=null;lastTime=0;placing=false;previousTracking=undefined;lock.reset();safely(()=>media?.pause());cameraStream?.getTracks().forEach(t=>safely(()=>t.stop()));cameraStream=null;video?.remove();video=null;character?.removeFromParent();standeeRoot.removeFromParent();
  safely(()=>scene?.traverse(o=>{safely(()=>o.geometry?.dispose());if(o.material?.isShadowMaterial||o===reticle)safely(()=>o.material.dispose());safely(()=>o.shadow?.dispose())}));safely(()=>renderer?.dispose());renderer?.domElement.remove();renderer=null;scene=null;root=null;content=null;reticle=null;camera=null;
  overlay.hidden=true;place.hidden=false;place.disabled=true;setEditing(false);if(shutter)shutter.disabled=true;button.disabled=false;button.textContent='重新開始';const preview=document.getElementById('photo-preview');if(preview)preview.hidden=true;log('網頁 AR 狀態','已釋放，等待重新開始');
 }
 function stop(message){if(closing)return closing;const owned=session,preserve=changingMaterial;epoch++;cleanup();if(preserve)showResume();say(message);button.disabled=true;closing=endSession(owned).then(ok=>{if(!ok){needsReload=true;say('相機未能正常釋放，請按重新開啟。');button.textContent='重新開啟'}else button.textContent='重新開始';button.disabled=false;closing=null});return closing}
 function showResume(){interrupted=true;overlay.hidden=false;overlay.classList.add('xr-interrupted');const resume=document.getElementById('xr-resume');if(resume){resume.hidden=false;resume.disabled=changingMaterial}place.hidden=true;setEditing(false);tell('手機系統暫停了 AR；素材已保留，點「繼續拍攝」重新找地面。')}
 function beginMaterialChange(){pinch?.reset();if(!(renderer||session)&&!interrupted)return;changingMaterial=true;const resume=document.getElementById('xr-resume');if(resume)resume.disabled=true;clearTimeout(pickerTimer);media?.pause();pickerTimer=setTimeout(()=>{if(changingMaterial){changingMaterial=false;stop('已暫停相機，請回到頁面繼續。').then(showResume)}},120000)}
 async function finishMaterialChange(){
  if(!changingMaterial&&!interrupted)return;
  if(document.visibilityState!=='visible')await new Promise(resolve=>{const visible=()=>{if(document.visibilityState==='visible'){document.removeEventListener('visibilitychange',visible);resolve()}};document.addEventListener('visibilitychange',visible)});
  clearTimeout(pickerTimer);changingMaterial=false;
  if(interrupted){showResume();return}
  if(mode==='standee')media?.play().catch(()=>tell('請按播放立牌繼續。'));
  syncPlacementUI();tell(lock.locked?'可繼續調整或拍照。':'請對準地面，等綠圈穩定後按「放在這裡」。');
 }
 document.getElementById('xr-resume')?.addEventListener('click',()=>{if(!changingMaterial)start()});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&!changingMaterial&&(session||renderer||starting))stop('相機已暫停，回到頁面後請按重新開始。')});
 window.addEventListener('pagehide',()=>{if(session||renderer||starting)stop('回到頁面後請重新開始。')});
 window.addEventListener('pageshow',event=>{if(event.persisted&&!interrupted){stop('已返回合照頁，請重新開始掃描地面。')}});
 const lightPanel=document.getElementById('xr-lighting');
 function applyLighting(){
  const values={};for(const key of ['brightness','azimuth','elevation']){const input=document.getElementById('xr-light-'+key);if(input)values[key]=input.value}
  const current=lighting.update(values);
  for(const key of ['brightness','azimuth','elevation']){const output=document.getElementById('xr-light-'+key+'-value');if(output)output.textContent=current[key]+(key==='brightness'?'%':'°')}
 }
 for(const key of ['brightness','azimuth','elevation'])document.getElementById('xr-light-'+key)?.addEventListener('input',applyLighting);
 document.getElementById('xr-light-reset')?.addEventListener('click',()=>{for(const key of Object.keys(DEFAULT_LIGHT)){const input=document.getElementById('xr-light-'+key);if(input)input.value=DEFAULT_LIGHT[key]}applyLighting()});
 const size=document.getElementById('xr-size'),sizeText=document.getElementById('xr-size-value');if(size){size.min=String(Math.min(baseHeightCm,Number(modelOptions.minCm)||20));size.max=String(Math.max(baseHeightCm,Number(modelOptions.maxCm)||150));size.value=String(baseHeightCm)}
 function applySize(){const cm=Number(size?.value||baseHeightCm);if(sizeText)sizeText.textContent=Math.round(cm)+(crossPlatform&&world?.scaleMode!=='absolute'?'（相對大小）':' 公分');if(!content)return;content.scale.setScalar(cm/baseHeightCm);if(sizeText)sizeText.textContent=cm+(crossPlatform&&world?.scaleMode!=='absolute'?'（相對大小）':' 公分')}
 function move(dx,dz){
  if(!root||!lock.locked||!root.visible)return;
  const poseCamera=(webcam||world)?camera:renderer.xr.getCamera(),e=poseCamera.matrixWorld.elements,right=new T.Vector3(e[0],0,e[2]).normalize(),forward=new T.Vector3(-e[8],0,-e[10]).normalize(),delta=right.multiplyScalar(dx*.05).add(forward.multiplyScalar(dz*.05));
  generation++;safely(()=>anchor?.delete());anchor=null;const m=root.matrix.elements;m[12]+=delta.x;m[14]+=delta.z;root.matrixWorldNeedsUpdate=true;lock.locked={x:m[12],y:m[13],z:m[14]};tell('位置已微調；可繼續調整大小、方向或拍照。');log('位置微調','固定本地座標，保留原地面高度');
 }
 for(const [id,dx,dz]of [['xr-left',-1,0],['xr-right',1,0],['xr-forward',0,1],['xr-back',0,-1]])document.getElementById(id)?.addEventListener('click',()=>move(dx,dz));
 function setEditing(enabled){const controls=document.getElementById('xr-edit');if(controls)controls.hidden=!enabled}
 document.getElementById('xr-copy-checks')?.addEventListener('click',async()=>{const output=document.getElementById('xr-focus-status');try{await navigator.clipboard.writeText(JSON.stringify(trackingInfo,null,2));if(output)output.textContent='已複製 AR 檢查資訊。'}catch{if(output)output.textContent='請長按檢查資訊，手動選取複製。'}});
 const gestureZone=document.getElementById('xr-gesture-zone');
 async function focusAt(x,y){const rect=gestureZone.getBoundingClientRect(),result=await requestCameraFocus(world?.focusTrack||cameraStream?.getVideoTracks()[0],{x:(x-rect.left)/rect.width,y:(y-rect.top)/rect.height,point:true});trackingInfo.focus=result.message;trackingInfo.focusControl={kind:result.kind,requestedMode:result.requestedMode,reportedMode:result.reportedMode};paintInfo();const feedback=document.getElementById('xr-focus-status');if(feedback)feedback.textContent=result.message}
 const focusTap=attachFocusTap(gestureZone,focusAt);
 const pinch=gestureZone?attachPinch(gestureZone,{enabled:()=>!!root?.visible&&!!lock.locked&&!changingMaterial&&!interrupted&&document.visibilityState==='visible',getSize:()=>Number(size?.value||baseHeightCm),setSize:value=>{if(!size)return;size.value=String(Math.max(Number(size.min),Math.min(Number(size.max),Math.round(value))));applySize()}}):null;
 size?.addEventListener('input',applySize);
 document.getElementById('xr-turn-left')?.addEventListener('click',()=>{if(content)content.rotation.y+=Math.PI/8});
 document.getElementById('xr-turn-right')?.addEventListener('click',()=>{if(content)content.rotation.y-=Math.PI/8});
 shutter?.addEventListener('click',()=>{pendingPhoto=true});
 overlay.addEventListener('beforexrselect',e=>e.preventDefault());place.addEventListener('click',()=>{pendingPlace=true});reset.addEventListener('click',resetModel);exit.addEventListener('click',()=>stop('已結束拍照，可重新開始。'));button.addEventListener('click',start);
 function setMode(next){mode=next==='standee'?'standee':'3d';if(lightPanel)lightPanel.hidden=mode!=='3d';character.visible=mode==='3d';standeeRoot.visible=mode==='standee';if(mode==='standee'&&renderer)media?.play().catch(()=>{});else media?.pause()}
 function setMedia(next){media?.dispose();media=next;for(const mesh of [...standeeRoot.children]){standeeRoot.remove(mesh);mesh.geometry.dispose();mesh.material.dispose()}standeeRoot.add(standeeMesh(media,baseHeightCm/100));setMode(mode)}
 document.getElementById('xr-play-media')?.addEventListener('click',()=>media?.play().catch(()=>tell('影片無法播放，請換一支影片。')));
 async function openCamera(facing){
  const mobile=['ios','android'].includes(window.__arDevice)||/Android|iPhone|iPad|iPod/.test(navigator.userAgent);
  const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:mobile?{exact:facing}:{ideal:facing},width:{ideal:1920},height:{ideal:1080}}});
  const actual=stream.getVideoTracks()[0]?.getSettings?.().facingMode;
  if(actual&&actual!==facing){stream.getTracks().forEach(t=>t.stop());throw Error('未取得指定鏡頭，請確認裝置具有前後鏡頭。')}
  return stream;
 }
 async function switchCamera(){
  if(!webcam)throw Error('地面 AR 需要後鏡頭；請先切換一般相機合照。');
  if(switchingCamera)return false;
  const next=selectedFacing==='environment'?'user':'environment';
  if(!video||!renderer){selectedFacing=next;await start();return !!video}
  switchingCamera=true;const ticket=epoch,previous=selectedFacing;if(shutter)shutter.disabled=true;pendingPhoto=false;
  cameraStream?.getTracks().forEach(t=>t.stop());
  try{
   const stream=await openCamera(next);if(ticket!==epoch){stream.getTracks().forEach(t=>t.stop());return false}
   cameraStream=stream;video.srcObject=stream;await video.play();selectedFacing=next;
   trackingInfo.cameraFacing=next;paintInfo();tell(next==='user'?'已切換前鏡頭，一般相機合照不偵測地面。':'已切換後鏡頭。');return true;
  }catch(error){
   if(ticket!==epoch)return false;
   try{const restored=await openCamera(previous);if(ticket!==epoch){restored.getTracks().forEach(t=>t.stop());return false}cameraStream=restored;video.srcObject=restored;await video.play();tell('切換失敗，已恢復原鏡頭：'+error.message)}catch{await stop('鏡頭無法開啟，請關閉其他相機程式後重新開始。')}
   return false;
  }finally{switchingCamera=false;if(ticket===epoch&&video&&shutter)shutter.disabled=false}
 }
 function captureWebcam(){
  if(!video||video.readyState<2)throw Error('相機尚未準備好');const {width:w,height:h}=photoSize(video.videoWidth,video.videoHeight,innerWidth/innerHeight),canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d'),vw=video.videoWidth,vh=video.videoHeight,scale=Math.max(w/vw,h/vh),sw=w/scale,sh=h/scale;check('photoResolution',{width:w,height:h,cameraWidth:vw,cameraHeight:vh});ctx.drawImage(video,(vw-sw)/2,(vh-sh)/2,sw,sh,0,0,w,h);
  const target=new T.WebGLRenderTarget(w,h,photoTargetOptions(renderer)),pixels=new Uint8Array(w*h*4);try{renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear();renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,w,h,pixels)}finally{renderer.setRenderTarget(null);target.dispose()}ctx.drawImage(pixelsCanvas(photoOverlayPixels(pixels),w,h),0,0);canvas.toBlob(blob=>{if(blob)onPhoto(blob)},'image/jpeg',.97);
 }
 return {start,setMode,setMedia,stop,switchCamera,setCaptureMode:async value=>{const next=!!value;if(next===webcam)return;if(session||renderer||starting)await stop('拍攝方式已切換，請按開始拍照。');webcam=next;selectedFacing='environment';lock.reset();if(shutter)shutter.disabled=true;},beginMaterialChange,finishMaterialChange,isChangingMaterial:()=>changingMaterial};
}
