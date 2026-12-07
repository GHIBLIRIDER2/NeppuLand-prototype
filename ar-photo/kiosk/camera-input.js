export function isMobileCamera(nav){return /Android|iPhone|iPad|iPod/i.test((nav.userAgent||'')+' '+(nav.userAgentData?.platform||''))||(/Mac/i.test(nav.platform||'')&&nav.maxTouchPoints>1)||nav.userAgentData?.mobile===true}
export function cameraConstraints({facing='environment',deviceId='',strictFacing=false}={}){return {audio:false,video:{width:{ideal:1280},height:{ideal:720},...(deviceId?{deviceId:{exact:deviceId}}:{facingMode:strictFacing?{exact:facing}:{ideal:facing}})}}}
export async function requestWebcam(mediaDevices,{facing='environment',deviceId='',strictFacing=false,timeout=30000}={}){
    const acquire=async()=>{try{return await mediaDevices.getUserMedia(cameraConstraints({facing,deviceId,strictFacing}))}catch(error){if(expired||deviceId||!strictFacing||!['OverconstrainedError','NotFoundError'].includes(error.name))throw error;return mediaDevices.getUserMedia(cameraConstraints({facing,strictFacing:false}))}};
    let expired=false,timer;const request=acquire();request.then(stream=>{if(expired)stream.getTracks().forEach(track=>track.stop())},()=>{});
    try{return await Promise.race([request,new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;reject(new Error('等待相機權限超過 30 秒，請確認權限後重試。'))},timeout)})])}finally{clearTimeout(timer)}
}
