export async function requestCameraFocus(track,{x=.5,y=.5,point=false}={}){
 if(!track||track.readyState==='ended'||typeof track.applyConstraints!=='function')return {ok:false,message:'此瀏覽器未提供對焦控制，仍由相機系統自動對焦。'};
 let capabilities;try{capabilities=track.getCapabilities?.()||{}}catch{return {ok:false,message:'無法取得相機對焦能力，仍由系統自動對焦。'}}
 const modes=capabilities.focusMode||[],mode=point&&modes.includes('single-shot')?'single-shot':modes.includes('continuous')?'continuous':null;
 if(!mode)return {ok:false,message:'此瀏覽器未開放手動對焦，仍由相機系統自動對焦。'};
 const request={focusMode:mode};if(point&&globalThis.navigator?.mediaDevices?.getSupportedConstraints?.().pointsOfInterest)request.pointsOfInterest=[{x:Math.max(0,Math.min(1,x)),y:Math.max(0,Math.min(1,y))}];
 try{await track.applyConstraints({advanced:[request]});const applied=track.getSettings?.().focusMode;return {ok:true,message:applied&&applied!==mode?'已送出對焦要求，相機尚未回報套用。':request.pointsOfInterest?'已送出點選位置的對焦要求。':'已要求相機持續自動對焦。'}}catch{return {ok:false,message:'相機未接受對焦要求，仍由系統控制。'}}
}
export function attachFocusTap(zone,focus){const pointers=new Map();let multi=false;function down(e){pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,time:performance.now()});if(pointers.size>1)multi=true}function up(e){const p=pointers.get(e.pointerId);pointers.delete(e.pointerId);const tap=p&&!multi&&performance.now()-p.time<600&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<10;if(!pointers.size)multi=false;if(tap)focus(e.clientX,e.clientY)}function cancel(e){pointers.delete(e.pointerId);if(!pointers.size)multi=false}zone?.addEventListener('pointerdown',down);zone?.addEventListener('pointerup',up);zone?.addEventListener('pointercancel',cancel);return {reset(){pointers.clear();multi=false}}}
