export function waitForForeground(signal){
 if(signal?.aborted)return Promise.reject(new DOMException('Aborted','AbortError'));
 if(document.visibilityState==='visible')return Promise.resolve();
 return new Promise((resolve,reject)=>{function clean(){document.removeEventListener('visibilitychange',visible);signal?.removeEventListener('abort',abort)}function visible(){if(document.visibilityState==='visible'){clean();resolve()}}function abort(){clean();reject(new DOMException('Aborted','AbortError'))}document.addEventListener('visibilitychange',visible);signal?.addEventListener('abort',abort,{once:true})});
}
export async function foregroundTimeout(task,ms,controller){let timer;let previous=performance.now(),elapsed=0;try{return await Promise.race([task,new Promise((_,reject)=>{timer=setInterval(()=>{const now=performance.now();if(document.visibilityState==='visible')elapsed+=Math.min(1000,now-previous);previous=now;if(elapsed>=ms){controller.abort();reject(Error('準備逾時，請重試或更換素材。'))}},250)})])}finally{clearInterval(timer)}}
