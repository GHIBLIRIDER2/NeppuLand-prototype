export function sendEvents(endpoint,events){return new Promise((resolve,reject)=>{
 const callback='arMetric_'+crypto.randomUUID().replaceAll('-',''),script=document.createElement('script');let timer;
 function clean(){clearTimeout(timer);script.remove();delete window[callback]}
 window[callback]=result=>{clean();resolve(result)};
 script.onerror=()=>{clean();reject(Error('Statistics unavailable'))};
 const url=new URL(endpoint);url.searchParams.set('callback',callback);url.searchParams.set('payload',JSON.stringify({events}));script.src=url.href;script.referrerPolicy='no-referrer';
 timer=setTimeout(()=>{clean();reject(Error('Statistics timeout'))},20000);document.head.append(script);
})}
