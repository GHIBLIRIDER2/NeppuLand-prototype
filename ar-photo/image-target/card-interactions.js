// Distances are relative to the average tracked card width, not real-world metres.
export class CardInteractions {
 constructor({enter=1.35,exit=1.7,hold=650,separate=500,duration=3000,untilSeparated=false}={}){Object.assign(this,{enter,exit,hold,separate,duration,untilSeparated});this.reset()}
 reset(){this.pairs=new Map();this.active=null;this.lastTime=null}
 update(cards,now){
  if(!Number.isFinite(now))return {active:null,trigger:null};
  const discontinuity=this.lastTime!==null&&(now<this.lastTime||now-this.lastTime>250);
  this.lastTime=now;
  if(this.active&&!this.untilSeparated&&now>=this.active.until)this.active=null;
  const seen=new Set(),candidates=[];
  for(let i=0;i<cards.length;i++)for(let j=i+1;j<cards.length;j++){
   const a=cards[i],b=cards[j];if(a.id===b.id)continue;
   const key=[a.id,b.id].sort().join(':');seen.add(key);
   let state=this.pairs.get(key);if(!state){state={armed:true,near:null,far:null};this.pairs.set(key,state)}
   const width=(a.width+b.width)/2;
   const distance=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)/width;
   if(!Number.isFinite(distance)||width<=0){state.near=state.far=null;continue}
   if(discontinuity)state.near=state.far=null;
   if(!state.armed){
    if(distance>this.exit){state.far??=now;if(now-state.far>=this.separate){state.armed=true;state.near=null}}else state.far=null;
   }
   if(state.armed){if(distance<=this.enter){state.near??=now;if(now-state.near>=this.hold)candidates.push({key,ids:[a.id,b.id],distance})}else state.near=null}
  }
  for(const [key,state]of this.pairs)if(!seen.has(key))state.near=state.far=null; // Loss never rearms a latched pair.
  if(this.active&&!this.active.ids.every(id=>cards.some(c=>c.id===id)))this.active=null;
  if(this.active&&this.untilSeparated){
   const [a,b]=this.active.ids.map(id=>cards.find(c=>c.id===id));
   const width=(a.width+b.width)/2,distance=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)/width;
   if(!Number.isFinite(distance)||width<=0||distance>this.exit)this.active=null;
  }
  let trigger=null;
  if(!this.active&&candidates.length){trigger=candidates.sort((a,b)=>a.distance-b.distance||a.key.localeCompare(b.key))[0];this.pairs.get(trigger.key).armed=false;this.active={...trigger,started:now,until:now+this.duration}}
  return {active:this.active,trigger};
 }
}
