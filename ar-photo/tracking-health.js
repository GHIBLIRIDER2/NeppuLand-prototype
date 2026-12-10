export function observeMotion(target=window){
 const data={motionEvents:0,rotationEvents:0,accelerationEvents:0,orientationEvents:0};
 const finite=value=>value&&Object.values(value).some(Number.isFinite);
 const motion=e=>{data.motionEvents++;if(finite(e.rotationRate))data.rotationEvents++;if(finite(e.accelerationIncludingGravity)||finite(e.acceleration))data.accelerationEvents++};
 const orientation=e=>{if([e.alpha,e.beta,e.gamma].some(Number.isFinite))data.orientationEvents++};
 target.addEventListener('devicemotion',motion);target.addEventListener('deviceorientation',orientation);
 return {data,dispose(){target.removeEventListener('devicemotion',motion);target.removeEventListener('deviceorientation',orientation)}};
}
export function trackingScale(search=''){return new URLSearchParams(search).get('trackingScale')==='absolute'?'absolute':'responsive'}
