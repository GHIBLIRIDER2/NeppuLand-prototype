import * as T from 'three';
import {GLTFLoader} from './kiosk/vendor/GLTFLoader.js';
import {GroundLock} from './ground-lock.js';
export async function createGroundAR({button,check,say}){
 const lock=new GroundLock(),overlay=document.getElementById('xr-overlay'),status=document.getElementById('xr-live-status'),place=document.getElementById('xr-place'),reset=document.getElementById('xr-reset'),exit=document.getElementById('xr-exit');
 let session,space,source,anchor,hit,frameNow,renderer,scene,camera,root,character,mixer,reticle,lastTime=0,placing=false,previousTracking,pendingPlace=false,generation=0;
 const log=(k,v)=>check(k,v),tell=t=>{status.textContent=t;say(t)};
 const gltf=await new GLTFLoader().loadAsync('./assets/robot-dance.glb');
 character=gltf.scene;mixer=new T.AnimationMixer(character);const clip=gltf.animations.find(x=>x.name==='Dance')||gltf.animations[0];if(clip)mixer.clipAction(clip).play();mixer.update(0);character.updateMatrixWorld(true);
 // Precise deformed vertices, rather than bind-pose accessor bounds.
 const bounds=new T.Box3().setFromObject(character,true),height=bounds.max.y-bounds.min.y;
 if(!Number.isFinite(height)||height<=0)throw Error('無法計算角色尺寸');
 const factor=1.1/height;character.scale.multiplyScalar(factor);character.position.add(new T.Vector3(-(bounds.min.x+bounds.max.x)/2,-bounds.min.y,-(bounds.min.z+bounds.max.z)/2).multiplyScalar(factor));
 character.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false}});
 log('動畫模型',`已載入；精確頂點貼地，初始高度 1.10m；${clip?.name||'無動畫'}`);
 async function start(){
  button.disabled=true;
  try{
   // A hit-test failure must fail explicitly, never show a floating fallback model.
   session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['hit-test','dom-overlay'],optionalFeatures:['anchors'],domOverlay:{root:overlay}});
   session.addEventListener('end',cleanup,{once:true});overlay.hidden=false;
   renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:false});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local');renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.domElement.className='xr-canvas';document.body.append(renderer.domElement);
   scene=new T.Scene();camera=new T.PerspectiveCamera();root=new T.Group();root.matrixAutoUpdate=false;root.visible=false;root.add(character);scene.add(root);
   scene.add(new T.HemisphereLight(0xffffff,0x777777,2));const sun=new T.DirectionalLight(0xffffff,2.5);sun.position.set(-1,3,1);sun.castShadow=true;sun.shadow.mapSize.set(512,512);sun.shadow.camera.left=-1.5;sun.shadow.camera.right=1.5;sun.shadow.camera.top=1.5;sun.shadow.camera.bottom=-1.5;sun.shadow.normalBias=.015;root.add(sun);root.add(sun.target);
   const ground=new T.Mesh(new T.PlaneGeometry(4,4),new T.ShadowMaterial({opacity:.5,depthWrite:false}));ground.rotation.x=-Math.PI/2;ground.position.y=-.003;ground.receiveShadow=true;root.add(ground);
   reticle=new T.Mesh(new T.RingGeometry(.12,.15,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffcc66,side:T.DoubleSide}));reticle.matrixAutoUpdate=false;reticle.visible=false;scene.add(reticle);
   await renderer.xr.setSession(session);space=renderer.xr.getReferenceSpace();const viewerSpace=await session.requestReferenceSpace('viewer');source=await session.requestHitTestSource({space:viewerSpace,entityTypes:['plane']});
   if(!source)throw Error('系統未提供地面命中來源');lock.reset();anchor=null;hit=null;lastTime=0;placing=false;previousTracking=undefined;place.disabled=true;reset.disabled=false;log('地面偵測','hit-test 必要功能已取得，等待穩定水平面');log('錨點','尚未放置');tell('對準地板緩慢移動；找到連續穩定的水平面後才可放置。');
   renderer.setAnimationLoop(render);
  }catch(e){log('網頁 AR 啟動',`${e.name}: ${e.message}`);say('地面 AR 無法啟動：'+e.message);if(session)await session.end().catch(()=>{});else cleanup()}
 }
 function render(time,frame){
  if(!frame||!space)return;frameNow=frame;const pose=frame.getViewerPose(space),tracking=!!pose&&!pose.emulatedPosition;
  if(tracking!==previousTracking){log('空間追蹤',tracking?'位置追蹤中':'位置追蹤不足，暫停顯示');previousTracking=tracking}
  if(!tracking){root.visible=false;reticle.visible=false;place.disabled=true;lock.observe(null);status.textContent='位置追蹤不足，請對著有紋理的地面慢慢移動。';renderer.render(scene,camera);return}
  if(lock.locked){
   root.visible=true;
   if(anchor){const ap=frame.getPose(anchor.anchorSpace,space);root.visible=!!ap;if(ap)root.matrix.fromArray(ap.transform.matrix)}
  }else{
   hit=null;let p=null;
   for(const result of frame.getHitTestResults(source)){const hp=result.getPose(space);if(!hp)continue;const m=hp.transform.matrix;const distance=Math.hypot(m[12]-pose.transform.position.x,m[13]-pose.transform.position.y,m[14]-pose.transform.position.z);if(m[5]>.94&&distance>.25&&distance<5){hit=result;p={x:m[12],y:m[13],z:m[14],up:m[5]};reticle.matrix.fromArray(m);break}}
   lock.observe(p);reticle.visible=!!p;reticle.material.color.set(lock.candidate?0x99ff88:0xffcc66);place.disabled=!lock.candidate||placing;status.textContent=lock.candidate?'綠圈：水平面已穩定。按「放在這裡」。':p?'找到水平面，請保持穩定…':'尚未找到水平面；角色不會先浮在畫面中。';
  }
  if(pendingPlace){pendingPlace=false;placeModel().catch(e=>log('放置錯誤',e.message))}
  const dt=lastTime?Math.min((time-lastTime)/1000,.05):0;lastTime=time;mixer.update(dt);renderer.render(scene,camera);
 }
 async function placeModel(){
  const ticket=generation;const p=lock.place();if(!p||!hit||!frameNow)return;placing=true;place.disabled=true;reticle.visible=false;root.matrix.makeTranslation(p.x,p.y,p.z);root.visible=true;log('地面放置',`已鎖定 (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})m`);tell('已放置；移動手機確認角色留在原位。合照可使用手機截圖。');
  if(hit.createAnchor){try{const created=await hit.createAnchor();if(ticket!==generation||!session){created.delete();return}anchor=created;log('錨點','已建立原生空間錨點')}catch(e){log('錨點',`未建立（${e.name}）；使用固定本地座標，可能漂移`)}}
  else log('錨點','裝置未提供；使用固定本地座標，可能漂移');placing=false;
 }
 function resetModel(){generation++;pendingPlace=false;anchor?.delete();anchor=null;lock.reset();root.visible=false;hit=null;place.disabled=true;log('地面放置','重新掃描，尚未放置');tell('重新尋找穩定水平面。')}
 function cleanup(){generation++;pendingPlace=false;renderer?.setAnimationLoop(null);source?.cancel();anchor?.delete();anchor=null;source=null;session=null;frameNow=null;lock.reset();root?.remove(character);scene?.traverse(o=>{if(o===character||character?.getObjectById(o.id))return;o.geometry?.dispose();if(o.material?.isShadowMaterial||o===reticle)o.material.dispose();o.shadow?.dispose()});renderer?.dispose();renderer?.domElement.remove();renderer=null;overlay.hidden=true;button.disabled=false;log('網頁 AR 狀態','已離開地面 AR')}
 overlay.addEventListener('beforexrselect',e=>e.preventDefault());place.addEventListener('click',()=>{pendingPlace=true});reset.addEventListener('click',resetModel);exit.addEventListener('click',()=>session?.end());button.addEventListener('click',start);
 return {start};
}
