import {ANALYTICS_CONFIG} from './analytics-config.js?v=4.4.0';
import {createAnalytics} from './analytics-core.js?v=4.4.0';
import {sendEvents} from './analytics-transport.js?v=4.4.0';

let analytics;
try{analytics=createAnalytics({config:ANALYTICS_CONFIG,send:sendEvents})}catch{analytics={enabled:false,track(){},setMode(){},flush(){},pending(){return []}}}
export {analytics};
analytics.setMode(location.pathname.includes('/image-target/')?'image-target':'unknown');
analytics.track('page_open',{onceKey:'page'});
window.addEventListener('online',()=>analytics.flush());
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')analytics.flush()});
