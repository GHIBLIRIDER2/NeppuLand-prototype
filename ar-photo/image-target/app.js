import {analytics} from '../analytics.js?v=4.4.0';
import {CollisionOverlay} from './collision-overlay.js?v=4.3.6';
import {InteractionColors} from './interaction-colors.js?v=4.3.3';
import {CardInteractions} from './card-interactions.js?v=4.3.8';
import {deliverPhoto,clearDelivery} from '../kiosk/photo-delivery.js?v=4.3.1';
import {PoseStability,faceCamera} from './pose-stability.js?v=4.2.2';
import {readSettings,saveSettings,normalizeDegrees} from './control-settings.js?v=4.3.7';
if('serviceWorker'in navigator)navigator.serviceWorker.register('../sw.js').catch(()=>{});
import * as T from 'three';
import {GLTFLoader} from '../kiosk/vendor/GLTFLoader.js';
import {configureModelTextures} from '../model-textures.js';
import {downloadAssets} from '../startup-loader.js';
import {createPhotoActions} from '../photo-actions.js?v=4.4.0';
import {createPhotoLighting} from '../photo-lighting.js';
import {photoSize} from '../xr-photo.js';
const $=id=>document.getElementById(id),photos=createPhotoActions({get:$});
const records=await fetch('./cards.json').then(r=>{if(!r.ok)throw Error('圖卡設定載入失敗');return r.json()}).catch(error=>{$('welcome-status').textContent=error.message;$('start').disabled=true;return []});
for(const record of records){const f=document.createElement('figure'),image=new Image(),caption=document.createElement('figcaption');image.src=record.image;image.alt=record.label;caption.textContent=record.label;f.append(image,caption);$('cards').append(f)}
let video,stream,renderer,scene,camera,controller,dimensions,post=[],anchors=[],epoch=0,active=false,busy=false,facing='environment',controllerModule,targets,raf,last=0,pendingPhoto=false,flat=false,yaw=0,current=-1;
let rebuildingGeometry=false;const poseFilters=records.map(()=>new PoseStability());
const modelErrors=new Map(),models=new Map(),loadingModels=new Map(),lights=createPhotoLighting();let taskController,drainTracking=null;
const say=text=>{$('status').textContent=text;$('welcome-status').textContent=text};
const collisionOverlay=new CollisionOverlay();
const interactions=new CardInteractions({untilSeparated:true});
const poseUpdatedAt=records.map(()=>-Infinity);
let interactionVisual=null;
function updateInteraction(time){
 const cards=[];
 if(!rebuildingGeometry&&$('interaction-enabled').checked){
  for(let index=0;index<anchors.length;index++){
   const anchor=anchors[index],model=models.get(index);
   if(!anchor.visible||!model||model.content.parent!==anchor||time-poseUpdatedAt[index]>350)continue;
   anchor.updateWorldMatrix(true,false);
   const position=anchor.getWorldPosition(new T.Vector3()),scale=anchor.getWorldScale(new T.Vector3());
   model.content.updateWorldMatrix(true,false);
   const collisionSphere=model.collider.clone().applyMatrix4(model.content.matrixWorld);
   collisionSphere.radius*=settings.collisionScale/100;
   cards.push({id:index,x:position.x,y:position.y,z:position.z,width:Math.abs(scale.x),sphere:{x:collisionSphere.center.x,y:collisionSphere.center.y,z:collisionSphere.center.z,radius:collisionSphere.radius}});
  }
 }
 collisionOverlay.sync(cards,scene,$('show-colliders').checked);
 const result=interactions.update(cards,time);
 // Several pairs can begin on the same frame; reset each participating model only once.
 const triggeredIds=new Set(result.triggers.flatMap(pair=>pair.ids));
 for(const id of triggeredIds){const model=models.get(id);if(model)for(const action of model.actions)action.reset().play()}

 interactionVisual=result.active;
 const note=$('interaction-status');
 note.textContent=result.active?result.active.groups.map(group=>group.map(id=>records[id].label).join(' ＋ ')).join('；')+'：互動！同步播放現有動畫':'';
 $('interaction-panel').hidden=!result.active;
 note.classList.toggle('interacting',!!result.active);
 for(const [index,model]of models){
  const highlighted=!!result.active?.ids.includes(index);
  model.ring.visible=highlighted;model.colors.update(highlighted,time);
  if(highlighted){const t=(time-result.active.started)/1000;model.content.scale.multiplyScalar(1+.06*Math.sin(t*Math.PI*4));model.ring.material.opacity=.55+.35*Math.sin(t*Math.PI*4)}
 }
}
const downloads=new Map();
function updateCapture(){
 const visible=anchors.map((a,index)=>a.visible&&a.children.length?records[index].label:null).filter(Boolean);
 $('shutter').disabled=!visible.length;
 if(visible.length)say('已辨識 '+visible.join('、')+'，可以一起拍照。');
 return visible.length;
}
function modelProgress(index,loaded,total){
 downloads.set(index,{loaded,total});
 const entries=[...downloads.values()],known=entries.every(x=>x.total>0);
 progress('角色下載（'+entries.length+' 個）',entries.reduce((n,x)=>n+x.loaded,0),known?entries.reduce((n,x)=>n+x.total,0):0);
}
function progress(label,loaded,total){$('loading').hidden=false;$('load-label').textContent=total?label+' '+Math.min(100,Math.floor(loaded/total*100))+'%':label;if(total)$('progress').value=loaded/total*100;else $('progress').removeAttribute('value')}
function layout(){if(!renderer||!video?.videoWidth)return;const w=video.videoWidth,h=video.videoHeight;if(active&&(controller.inputWidth!==w||controller.inputHeight!==h)){rebuildGeometry();return}video.width=w;video.height=h;$('stage').dataset.videoGeometry=w+'x'+h;$('stage').dataset.trackingGeometry=controller.inputWidth+'x'+controller.inputHeight;const scale=Math.max(innerWidth/w,innerHeight/h),width=w*scale,height=h*scale;renderer.setSize(w,h,false);for(const el of [video,renderer.domElement])Object.assign(el.style,{width:width+'px',height:height+'px',left:(innerWidth-width)/2+'px',top:(innerHeight-height)/2+'px'});camera.projectionMatrix.fromArray(controller.getProjectionMatrix());camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()}
const settings=readSettings();
function syncControls(){
 yaw=settings.degrees*Math.PI/180;flat=settings.flat;
 $('rotation').value=settings.degrees;$('rotation-value').textContent=settings.degrees+'°';
 $('size').value=settings.size;$('face-camera').checked=settings.faceCamera;
 $('brightness').value=settings.brightness;$('brightness-value').textContent=settings.brightness+'%';
 $('orientation').textContent=flat?'圖卡：平放':'圖卡：直立';
 $('orientation').disabled=settings.faceCamera;
 $('collider-size').value=settings.collisionScale;$('collider-size-value').textContent=settings.collisionScale+'%';
 lights.update({brightness:settings.brightness});
}
function applyModel(model,index){
 model.content.scale.setScalar(settings.size/100);
 if(settings.faceCamera&&anchors[index])faceCamera(model.content,anchors[index],{offset:yaw});
 else model.content.rotation.set(flat?Math.PI/2:0,yaw,0);
}
function adjust(){for(const [index,model]of models)applyModel(model,index)}
function changeSettings(next){Object.assign(settings,next);syncControls();adjust();saveSettings(settings)}
syncControls();
async function modelFor(index){
 if(models.has(index))return models.get(index);if(loadingModels.has(index))return loadingModels.get(index);
 const record=records[index],signal=taskController.signal;
 const task=(async()=>{const [data]=await downloadAssets([{url:record.glb,bytes:record.bytes}],{signal,onProgress:({loaded,total})=>modelProgress(index,loaded,total)});const loader=configureModelTextures(new GLTFLoader(),{android:/Android/i.test(navigator.userAgent)});const gltf=await loader.parseAsync(data,new URL(record.glb,location.href).href.replace(/[^/]*$/,''));signal.throwIfAborted();const character=gltf.scene,mixer=new T.AnimationMixer(character);const actions=gltf.animations.map(clip=>mixer.clipAction(clip));for(const action of actions)action.play();mixer.update(0);character.updateMatrixWorld(true);const box=new T.Box3().setFromObject(character,true),height=box.max.y-box.min.y;if(!Number.isFinite(height)||height<=0)throw Error('角色尺寸無效');const factor=1/height;character.scale.multiplyScalar(factor);character.position.set(-(box.min.x+box.max.x)/2*factor,-box.min.y*factor,-(box.min.z+box.max.z)/2*factor);const content=new T.Group();content.add(character);const ring=new T.Mesh(new T.RingGeometry(.35,.43,48),new T.MeshBasicMaterial({color:0xd1fa9a,transparent:true,opacity:.8,side:T.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.015;ring.visible=false;content.add(ring);const colors=new InteractionColors(character);// Fixed envelope of the initial animated pose, before visual pulse. Avoid noisy per-frame skinned bounds.
const collider=new T.Sphere(new T.Vector3(0,.5,0),box.getSize(new T.Vector3()).length()*factor*.5);const result={content,mixer,actions,ring,colors,collider};models.set(index,result);adjust();return result})();
 loadingModels.set(index,task);try{return await task}finally{loadingModels.delete(index);if(!loadingModels.size){$('loading').hidden=true;downloads.clear()}}
}
function tracked(data,ticket){
 if(ticket!==epoch||!active||rebuildingGeometry||data.type!=='updateMatrix')return;
 const {targetIndex:index,worldMatrix}=data,anchor=anchors[index];if(!anchor)return;if(!worldMatrix)poseFilters[index].reset();const pose=worldMatrix?poseFilters[index].update(worldMatrix):null;anchor.visible=!!pose;
 if(!pose){if(worldMatrix)say('正在確認圖卡方向，請短暫停穩。');if(current===index)current=-1;updateCapture();if(!worldMatrix&&!anchors.some(a=>a.visible))say('圖卡離開畫面，請重新對準圖卡。');return}
 poseUpdatedAt[index]=performance.now();anchor.matrix.copy(pose).multiply(post[index]);anchor.matrixWorldNeedsUpdate=true;current=index;
 if(models.has(index)){const model=models.get(index);if(model.content.parent!==anchor)anchor.add(model.content);updateCapture()}
 else if(!loadingModels.has(index)&&(modelErrors.get(index)||0)<performance.now())modelFor(index).then(model=>{if(ticket!==epoch||!active)return;anchor.add(model.content);updateCapture()}).catch(error=>{if(ticket!==epoch)return;modelErrors.set(index,performance.now()+5000);if(!updateCapture())say('角色載入失敗：'+error.message)});
}
function connectTracking(ticket,owned){owned.onUpdate=data=>{if(data.type==='processDone'&&drainTracking){const done=drainTracking;drainTracking=null;setTimeout(done,50)}if(owned===controller)tracked(data,ticket)}}
async function drain(){controller?.stopProcessVideo();await new Promise(resolve=>{const timer=setTimeout(()=>{drainTracking=null;resolve()},1200);drainTracking=()=>{clearTimeout(timer);resolve()}})}
async function rebuildGeometry(){
 if(!active||rebuildingGeometry||!video?.videoWidth)return;
 const w=video.videoWidth,h=video.videoHeight;if(controller.inputWidth===w&&controller.inputHeight===h){video.width=w;video.height=h;layout();return}
 rebuildingGeometry=true;interactions.reset();for(const filter of poseFilters)filter.reset();const ticket=epoch;pendingPhoto=false;$('shutter').disabled=true;for(const a of anchors)a.visible=false;current=-1;say('相機方向已改變，正在重新校正圖卡…');
 try{
  await drain();if(ticket!==epoch||!active)return;controller.dispose();controller.worker?.terminate();const {Controller}=await controllerModule;if(ticket!==epoch||!active)return;
  video.width=w;video.height=h;controller=new Controller({inputWidth:w,inputHeight:h,maxTrack:records.length,warmupTolerance:3,missTolerance:4});({dimensions}=controller.addImageTargetsFromBuffer(await targets));
  post=dimensions.map(([mw,mh])=>new T.Matrix4().compose(new T.Vector3(mw/2,mh/2,0),new T.Quaternion(),new T.Vector3(mw,mw,mw)));
  layout();await controller.dummyRun(video);if(ticket!==epoch||!active)return;connectTracking(ticket,controller);rebuildingGeometry=false;controller.processVideo(video);say('已重新校正，請重新對準完整圖卡。');
 }catch(error){await stop();say('相機方向校正失敗，請重新開啟相機：'+error.message)}finally{rebuildingGeometry=false}
}
async function start(){
 if(busy||active)return;if(!isSecureContext){say('請使用 HTTPS 開啟相機。');return}busy=true;$('start').disabled=true;const ticket=++epoch;for(const filter of poseFilters)filter.reset();taskController=new AbortController();
 try{
  stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:/Android|iPhone|iPad/.test(navigator.userAgent)?{exact:facing}:{ideal:facing},width:{ideal:1280},height:{ideal:720}}});if(ticket!==epoch){stream.getTracks().forEach(t=>t.stop());return}
  video=document.createElement('video');video.muted=true;video.autoplay=true;video.playsInline=true;video.srcObject=stream;video.addEventListener('resize',()=>{if(active)rebuildGeometry()});$('stage').append(video);await video.play();if(!video.videoWidth)await new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=reject});video.width=video.videoWidth;video.height=video.videoHeight;
  $('welcome').hidden=true;$('stage').hidden=false;$('controls').hidden=false;say('相機已開啟，正在準備圖片辨識…');
  controllerModule ||= import('../vendor/mindar/mindar-image.prod.js');targets ||= fetch('./assets/cards.mind').then(r=>{if(!r.ok)throw Error('圖卡辨識檔案載入失敗');return r.arrayBuffer()});const [{Controller},bytes]=await Promise.all([controllerModule,targets]);if(ticket!==epoch)return;
  if(!controller||controller.inputWidth!==video.videoWidth||controller.inputHeight!==video.videoHeight){controller?.dispose();controller?.worker?.terminate();controller=new Controller({inputWidth:video.videoWidth,inputHeight:video.videoHeight,maxTrack:records.length,warmupTolerance:3,missTolerance:4});({dimensions}=controller.addImageTargetsFromBuffer(bytes))}
  scene=new T.Scene();camera=new T.PerspectiveCamera();scene.add(lights.ambient,lights.sun);anchors=records.map(()=>{const a=new T.Group();a.visible=false;a.matrixAutoUpdate=false;scene.add(a);return a});post=dimensions.map(([w,h])=>new T.Matrix4().compose(new T.Vector3(w/2,h/2,0),new T.Quaternion(),new T.Vector3(w,w,w)));
  renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(1);$('stage').append(renderer.domElement);layout();say('正在準備辨識運算…');await controller.dummyRun(video);if(ticket!==epoch)return;active=true;analytics.setMode('image-target');analytics.track('ar_start');connectTracking(ticket,controller);controller.processVideo(video);say('對準任一角色圖卡，不需要掃地板。');last=performance.now();
  const render=time=>{if(ticket!==epoch||!active)return;if(video.videoWidth!==controller.inputWidth||video.videoHeight!==controller.inputHeight)rebuildGeometry();const dt=Math.min((time-last)/1000,.05);last=time;for(const [index,model] of models){model.mixer.update(dt);applyModel(model,index)}updateInteraction(time);renderer.render(scene,camera);if(pendingPhoto){pendingPhoto=false;collisionOverlay.setEnabled(false);renderer.render(scene,camera);try{capture()}finally{collisionOverlay.setEnabled($('show-colliders').checked);renderer.render(scene,camera)}}raf=requestAnimationFrame(render)};raf=requestAnimationFrame(render);
 }catch(error){await stop();say('無法啟動：'+(error.message||error));}finally{busy=false;$('start').disabled=false}
}
async function stop(){collisionOverlay.clear();for(const model of models.values())model.colors.restore();$('interaction-panel').hidden=true;interactions.reset();interactionVisual=null;clearDelivery();const wasActive=active;epoch++;active=false;pendingPhoto=false;taskController?.abort();if(wasActive)await drain();else controller?.stopProcessVideo();cancelAnimationFrame(raf);stream?.getTracks().forEach(t=>t.stop());stream=null;video?.remove();video=null;renderer?.dispose();renderer?.domElement.remove();renderer=null;anchors=[];current=-1;$('stage').hidden=true;$('controls').hidden=true;$('welcome').hidden=false;$('photo-preview').hidden=true;$('shutter').disabled=true}
function capture(){if(rebuildingGeometry||!video||!renderer||!anchors.some(a=>a.visible&&a.children.length))return;const vw=video.videoWidth,vh=video.videoHeight,{width:w,height:h}=photoSize(vw,vh,innerWidth/innerHeight),scale=Math.max(w/vw,h/vh),sw=w/scale,sh=h/scale,canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d');ctx.drawImage(video,(vw-sw)/2,(vh-sh)/2,sw,sh,0,0,w,h);ctx.drawImage(renderer.domElement,(vw-sw)/2,(vh-sh)/2,sw,sh,0,0,w,h);canvas.toBlob(blob=>{if(blob){photos.setPhoto(blob);deliverPhoto(blob,'photo-delivery')}},'image/jpeg',.97)}
$('start').onclick=start;$('close').onclick=()=>stop();$('switch').onclick=async()=>{if(busy)return;$('switch').disabled=true;try{await stop();facing=facing==='environment'?'user':'environment';await start()}finally{$('switch').disabled=false}};
$('shutter').onclick=()=>pendingPhoto=true;
$('interaction-enabled').onchange=()=>{interactions.reset();interactionVisual=null};
$('size').oninput=()=>changeSettings({size:Number($('size').value)});
$('collider-size').oninput=()=>changeSettings({collisionScale:Number($('collider-size').value)});
$('rotation').oninput=()=>changeSettings({degrees:normalizeDegrees(Number($('rotation').value))});
$('turn').onclick=()=>changeSettings({degrees:normalizeDegrees(settings.degrees+45)});
$('turn-left').onclick=()=>changeSettings({degrees:normalizeDegrees(settings.degrees-45)});
$('face-camera').onchange=()=>changeSettings({faceCamera:$('face-camera').checked});
$('orientation').onclick=()=>changeSettings({flat:!settings.flat});
$('brightness').oninput=()=>changeSettings({brightness:Number($('brightness').value)});
window.addEventListener('resize',layout);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){stop().then(()=>say('相機已暫停，請按開啟相機重新開始。'))}});window.addEventListener('pagehide',()=>stop());

function fitControlViewport(){
 const viewport=window.visualViewport;
 document.documentElement.style.setProperty('--controls-height',(viewport?.height??window.innerHeight)+'px');
 document.documentElement.style.setProperty('--controls-top',(viewport?.offsetTop??0)+'px');
}
fitControlViewport();
window.visualViewport?.addEventListener('resize',fitControlViewport);
window.visualViewport?.addEventListener('scroll',fitControlViewport);
window.addEventListener('resize',fitControlViewport);

$('retake').addEventListener('click',clearDelivery);
if(new URLSearchParams(location.search).get('delivery')==='1'){
 $('photo-preview').classList.add('kiosk-delivery');
 $('welcome-status').textContent='機台領照片模式：合照會保存於本機並上傳 Google Drive，保留七天。';
}
