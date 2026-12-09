export function attachPinch(element,{enabled,getSize,setSize}){
 const points=new Map();let distance=0,initial=0;
 function reset(){points.clear();distance=0}
 function rebase(){if(points.size!==2){distance=0;return}const [a,b]=[...points.values()];distance=Math.hypot(a.x-b.x,a.y-b.y);initial=getSize()}
 function down(event){if(event.pointerType!=='touch'||!enabled())return;points.set(event.pointerId,{x:event.clientX,y:event.clientY});try{element.setPointerCapture(event.pointerId)}catch{}rebase();if(points.size===2)event.preventDefault()}
 function move(event){if(!enabled()){reset();return}if(!points.has(event.pointerId))return;points.set(event.pointerId,{x:event.clientX,y:event.clientY});if(points.size===2&&distance>1){const [a,b]=[...points.values()];setSize(initial*Math.hypot(a.x-b.x,a.y-b.y)/distance);event.preventDefault()}}
 function end(event){points.delete(event.pointerId);rebase()}
 element.addEventListener('pointerdown',down);element.addEventListener('pointermove',move,{passive:false});for(const type of ['pointerup','pointercancel','lostpointercapture'])element.addEventListener(type,end);
 return {reset,dispose(){reset();element.removeEventListener('pointerdown',down);element.removeEventListener('pointermove',move);for(const type of ['pointerup','pointercancel','lostpointercapture'])element.removeEventListener(type,end)}};
}
