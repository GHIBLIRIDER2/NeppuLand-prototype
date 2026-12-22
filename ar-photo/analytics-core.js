const PREFIX='ar-photo-metric-event:',SESSION='ar-photo-metric-session';
export const EVENTS=['page_open','ar_start','camera_start','photo'];
export function deviceInfo(nav,loc){
 const ua=nav.userAgent||'',params=new URLSearchParams(loc.search);
 const os=/android/i.test(ua)?'android':/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/.test(ua)&&nav.maxTouchPoints>1)?'ios':'other';
 const kiosk=params.get('kiosk')==='1'||params.get('delivery')==='1'||(['localhost','127.0.0.1','[::1]'].includes(loc.hostname)&&os==='other')||(loc.pathname.includes('/kiosk/')&&os==='other');
 return {device:kiosk?'kiosk':os==='other'?'desktop':os,os};
}
export function safeStation(value){return String(value||'default').replace(/[^A-Za-z0-9_\-]/g,'').slice(0,40)||'default'}
export function validEndpoint(value){try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='script.google.com'&&/^\/macros\/s\/[-\w]+\/exec$/.test(u.pathname)&&!u.search&&!u.hash}catch{return false}}
function browserStorage(name){
 try{if(globalThis[name])return globalThis[name]}catch{}
 const values=new Map();return {get length(){return values.size},key:index=>[...values.keys()][index],getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
}
export function createAnalytics({config,nav=navigator,loc=location,storage=browserStorage('localStorage'),sessionStorage=browserStorage('sessionStorage'),send,now=()=>Date.now(),id=()=>crypto.randomUUID(),schedule=setTimeout,cancel=clearTimeout}={}){
 const enabled=config.enabled!==false&&validEndpoint(config.endpoint),memory=new Map(),once=new Set();let sending=false,timer,failures=0,currentMode='unknown',session;
 function getSession(){try{let value=JSON.parse(sessionStorage.getItem(SESSION)||'null');if(!value||now()-value.last>30*60*1000)value={id:id(),last:now()};value.last=now();sessionStorage.setItem(SESSION,JSON.stringify(value));return value.id}catch{return session||(session=id())}}
 function pending(){const values=new Map(memory);try{for(let n=0;n<storage.length;n++){const key=storage.key(n);if(!key?.startsWith(PREFIX))continue;try{const event=JSON.parse(storage.getItem(key));if(now()-Date.parse(event.at)>7*86400000){storage.removeItem(key);n--;continue}if(typeof event.id==='string'&&typeof event.at==='string'&&Number.isFinite(Date.parse(event.at))&&EVENTS.includes(event.type))values.set(event.id,event)}catch{}}}catch{}return [...values.values()].sort((a,b)=>a.at.localeCompare(b.at))}
 function persist(event){memory.set(event.id,event);try{storage.setItem(PREFIX+event.id,JSON.stringify(event))}catch{}}
 function plan(delay=5000){if(!enabled||timer)return;timer=schedule(()=>{timer=null;flush()},delay)}
 function track(type,{mode=currentMode,onceKey}={}){
  if(!enabled||!EVENTS.includes(type)||onceKey&&once.has(onceKey))return null;
  if(pending().length>=200)return null;
  const event={id:id(),type,at:new Date(now()).toISOString(),session:getSession(),...deviceInfo(nav,loc),mode,station:safeStation(new URLSearchParams(loc.search).get('station')||config.station),page:loc.pathname.includes('/image-target/')?'image-target':loc.pathname.includes('/kiosk/')?'kiosk':'home',version:'4.4.0'};
  persist(event);if(onceKey)once.add(onceKey);plan();return event.id;
 }
 async function flush(){
  if(!enabled||sending)return;if(timer){cancel(timer);timer=null}
  const batch=pending().slice(0,5);if(!batch.length)return;sending=true;
  try{
   const result=await send(config.endpoint,batch);if(!result?.ok||!Array.isArray(result.accepted))throw Error('No acknowledgement');
   const sent=new Set(batch.map(e=>e.id));let removed=0;
   for(const key of result.accepted)if(sent.has(key)){memory.delete(key);try{storage.removeItem(PREFIX+key)}catch{}removed++}
   if(!removed)throw Error('No accepted events');failures=0;
  }catch{failures=Math.min(failures+1,6)}finally{sending=false;if(pending().length)plan(Math.min(60000,5000*2**failures))}
 }
 return {track,flush,pending,setMode(value){currentMode=value},enabled};
}
