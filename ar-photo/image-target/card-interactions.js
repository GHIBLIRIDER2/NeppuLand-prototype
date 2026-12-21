// Relative card-width distances; no physical depth sensor or metre calibration.
const keyOf=(a,b)=>[a,b].sort().join(':');
function distance(a,b){const width=(a.width+b.width)/2;return width>0?Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)/width:Infinity}
export function sphereOverlap(a,b,padding=1){
 if(!a||!b||![a.x,a.y,a.z,a.radius,b.x,b.y,b.z,b.radius].every(Number.isFinite)||a.radius<=0||b.radius<=0)return false;
 return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<=(a.radius+b.radius)*padding;
}
export class CardInteractions {
 constructor({enter=1.35,exit=1.55,hold=500,separate=200,missing=650,duration=3000,untilSeparated=false}={}){
  Object.assign(this,{enter,exit,hold,separate,missing,duration,untilSeparated});this.reset();
 }
 reset(){this.pairs=new Map();this.active=null;this.lastTime=null}
 update(cards,now){
  if(!Number.isFinite(now))return {active:null,trigger:null};
  const gap=this.lastTime!==null&&(now<this.lastTime||now-this.lastTime>1500);this.lastTime=now;
  const seen=new Set(),candidates=[];
  if(gap){for(const state of this.pairs.values()){state.near=state.far=state.missingAt=null}this.active=null}
  if(this.active&&!this.untilSeparated&&now>=this.active.until)this.active=null;
  for(let i=0;i<cards.length;i++)for(let j=i+1;j<cards.length;j++){
   const a=cards[i],b=cards[j];if(a.id===b.id)continue;
   const d=distance(a,b),collision=sphereOverlap(a.sphere,b.sphere),collisionHeld=sphereOverlap(a.sphere,b.sphere,1.08);if(!Number.isFinite(d)&&!collisionHeld)continue;
   const key=keyOf(a.id,b.id);seen.add(key);
   let state=this.pairs.get(key);
   if(!state){state={armed:true,near:null,far:null,missingAt:null};this.pairs.set(key,state)}
   state.missingAt=null;
   if(!state.armed){
    if(d>this.exit&&!collisionHeld){state.far??=now;if(now-state.far>=this.separate){state.armed=true;state.near=null;if(this.active?.key===key)this.active=null}}
    else state.far=null;
   }
   if(state.armed){
    if(d<=this.enter||collision){state.near??=now;if(now-state.near>=this.hold)candidates.push({key,ids:[a.id,b.id],distance:d,reason:collision?(d<=this.enter?'both':'sphere'):'distance'})}
    else state.near=null;
   }
  }
  for(const [key,state]of this.pairs)if(!seen.has(key)){
   state.near=state.far=null;state.missingAt??=now;
   if(now-state.missingAt>=this.missing){state.armed=true;if(this.active?.key===key)this.active=null}
  }
  let trigger=null;
  if(!this.active&&candidates.length){
   trigger=candidates.sort((a,b)=>a.distance-b.distance||a.key.localeCompare(b.key))[0];
   const state=this.pairs.get(trigger.key);state.armed=false;state.near=state.far=null;
   this.active={...trigger,started:now,until:now+this.duration};
  }
  return {active:this.active,trigger};
 }
}
