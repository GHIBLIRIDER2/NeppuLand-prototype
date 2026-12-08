export function safely(action){try{return action()}catch{return undefined}}
export async function endSession(session,timeout=4000){if(!session)return true;let timer;try{return await Promise.race([Promise.resolve().then(()=>session.end()).then(()=>true,()=>true),new Promise(resolve=>{timer=setTimeout(()=>resolve(false),timeout)})])}finally{clearTimeout(timer)}}
