import * as T from 'three';
export const DEFAULT_LIGHT={brightness:100,azimuth:-45,elevation:65};
export function createPhotoLighting(){
 const ambient=new T.HemisphereLight(0xffffff,0x777777,2),sun=new T.DirectionalLight(0xffffff,2.5);
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-1.5,right:1.5,top:1.5,bottom:-1.5});sun.shadow.normalBias=.015;
 const state={...DEFAULT_LIGHT};
 function update(next={}){
  for(const [key,min,max] of [['brightness',0,200],['azimuth',-180,180],['elevation',10,90]]){const value=Number(next[key]??state[key]);if(Number.isFinite(value))state[key]=Math.max(min,Math.min(max,value))}
  ambient.intensity=2*state.brightness/100;sun.intensity=2.5*state.brightness/100;
  const az=state.azimuth*Math.PI/180,el=state.elevation*Math.PI/180,r=3.3;
  sun.position.set(r*Math.cos(el)*Math.sin(az),r*Math.sin(el),r*Math.cos(el)*Math.cos(az));
  return {...state};
 }
 update();return {ambient,sun,state,update};
}
