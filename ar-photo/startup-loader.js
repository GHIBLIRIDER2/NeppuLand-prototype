export async function downloadAssets(items,{signal,onProgress}){
 const received=items.map(()=>0),total=items.every(x=>Number.isFinite(x.bytes)&&x.bytes>0)?items.reduce((n,x)=>n+x.bytes,0):null;
 return Promise.all(items.map(async(item,index)=>{
  let response;try{response=await fetch(item.url,{signal})}catch(error){if(signal?.aborted)throw error;try{response=await fetch(item.url,{signal,cache:'reload'})}catch(retryError){if(signal?.aborted)throw retryError;throw Error('無法下載 '+item.url.split('/').pop()+'，請確認網路後按「重新準備」。')}}if(!response.ok)throw Error('下載失敗（'+response.status+'）：'+item.url.split('/').pop());const chunks=[];let size=0;
  if(response.body){const reader=response.body.getReader();for(;;){const {done,value}=await reader.read();if(done)break;chunks.push(value);size+=value.length;received[index]=size;onProgress({loaded:received.reduce((a,b)=>a+b,0),total})}}
  else{const data=new Uint8Array(await response.arrayBuffer());chunks.push(data);size=data.length;received[index]=size;onProgress({loaded:received.reduce((a,b)=>a+b,0),total})}
  const output=new Uint8Array(size);let offset=0;for(const chunk of chunks){output.set(chunk,offset);offset+=chunk.length}return output.buffer;
 }));
}
export async function bounded(task,ms,controller){let timer;try{return await Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('準備逾時，請檢查連線後重試。'))},ms)})])}finally{clearTimeout(timer)}}
