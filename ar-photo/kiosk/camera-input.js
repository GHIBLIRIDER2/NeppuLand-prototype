export function isMobileCamera(nav){return /Android|iPhone|iPad|iPod/i.test((nav.userAgent||'')+' '+(nav.platform||'')+' '+(nav.userAgentData?.platform||''))||(/Mac/i.test(nav.platform||'')&&nav.maxTouchPoints>1)||nav.userAgentData?.mobile===true}
export function cameraConstraints({facing='environment',deviceId='',strictFacing=false}={}){return {audio:false,video:{width:{ideal:1280},height:{ideal:720},...(deviceId?{deviceId:{exact:deviceId}}:{facingMode:strictFacing?{exact:facing}:{ideal:facing}})}}}
export async function requestWebcam(mediaDevices,{facing='environment',deviceId='',strictFacing=false,timeout=30000}={}){
    const acquire=async()=>{const stream=await mediaDevices.getUserMedia(cameraConstraints({facing,deviceId,strictFacing}));const actual=stream.getVideoTracks?.()[0]?.getSettings?.().facingMode;if(!deviceId&&strictFacing&&actual&&actual!==facing){stream.getTracks().forEach(track=>track.stop());throw Object.assign(new Error('未取得指定的後置鏡頭，請檢查相機權限並重試。'),{name:'OverconstrainedError'})}return stream};
    let expired=false,timer;const request=acquire();request.then(stream=>{if(expired)stream.getTracks().forEach(track=>track.stop())},()=>{});
    try{return await Promise.race([request,new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;reject(new Error('等待相機權限超過 30 秒，請確認權限後重試。'))},timeout)})])}finally{clearTimeout(timer)}
}
