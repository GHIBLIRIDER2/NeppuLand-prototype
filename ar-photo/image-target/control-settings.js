const KEY='ar-photo-image-controls-v1';
export const normalizeDegrees=value=>((Math.round(value)+180)%360+360)%360-180;
const defaults={degrees:0,size:90,flat:false,faceCamera:true,brightness:100,collisionScale:100};
export function readSettings(storage){
 try{
  const data=JSON.parse((storage??globalThis.localStorage).getItem(KEY)||'null')||{};
  const finite=(key,min,max)=>typeof data[key]==='number'&&Number.isFinite(data[key])?Math.max(min,Math.min(max,data[key])):defaults[key];
  return {degrees:normalizeDegrees(finite('degrees',-180,180)),size:finite('size',30,180),brightness:finite('brightness',0,200),collisionScale:finite('collisionScale',25,250),flat:typeof data.flat==='boolean'?data.flat:false,faceCamera:typeof data.faceCamera==='boolean'?data.faceCamera:true};
 }catch{return {...defaults}}
}
export function saveSettings(settings,storage){try{(storage??globalThis.localStorage).setItem(KEY,JSON.stringify(settings))}catch{}}
