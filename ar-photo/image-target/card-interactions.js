// Relative card-width distances; sphere OR distance. Each pair has independent state.
const keyOf=(a,b)=>[a,b].sort().join(':');
function distance(a,b){const width=(a.width+b.width)/2;return width>0?Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)/width:Infinity}
export function sphereOverlap(a,b,padding=1){
 if(!a||!b||![a.x,a.y,a.z,a.radius,b.x,b.y,b.z,b.radius].every(Number.isFinite)||a.radius<=0||b.radius<=0)return false;
 return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<=(a.radius+b.radius)*padding;
}
function summarize(pairs){
 if(!pairs.length)return null;
 const graph=new Map();for(const pair of pairs)for(const id of pair.ids){if(!graph.has(id))graph.set(id,new Set());for(const other of pair.ids)if(other!==id)graph.get(id).add(other)}
 const groups=[],visited=new Set();
 for(const id of graph.keys())if(!visited.has(id)){const group=[],queue=[id];visited.add(id);while(queue.length){const next=queue.pop();group.push(next);for(const neighbor of graph.get(next))if(!visited.has(neighbor)){visited.add(neighbor);queue.push(neighbor)}}groups.push(group.sort((a,b)=>a-b))}
 return {ids:[...graph.keys()].sort((a,b)=>a-b),groups,pairs,started:Math.min(...pairs.map(p=>p.started))};
}
export class CardInteractions {
 constructor({enter=1.35,exit=1.55,hold=500,separate=200,missing=650,duration=3000,untilSeparated=false}={}){Object.assign(this,{enter,exit,hold,separate,missing,duration,untilSeparated});this.reset()}
 reset(){this.pairs=new Map();this.activePairs=new Map();this.active=null;this.lastTime=null}
 update(cards,now){
  if(!Number.isFinite(now))return {active:null,trigger:null,triggers:[]};
  const gap=this.lastTime!==null&&(now<this.lastTime||now-this.lastTime>1500);this.lastTime=now;
  if(gap){this.pairs.clear();this.activePairs.clear()}
  if(!this.untilSeparated)for(const [key,pair]of this.activePairs)if(now>=pair.until)this.activePairs.delete(key);
  const seen=new Set(),triggers=[];
  for(let i=0;i<cards.length;i++)for(let j=i+1;j<cards.length;j++){
   const a=cards[i],b=cards[j];if(a.id===b.id)continue;
   const d=distance(a,b),collision=sphereOverlap(a.sphere,b.sphere),collisionHeld=sphereOverlap(a.sphere,b.sphere,1.08);if(!Number.isFinite(d)&&!collisionHeld)continue;
   const key=keyOf(a.id,b.id);seen.add(key);
   let state=this.pairs.get(key);if(!state){state={armed:true,near:null,far:null,missingAt:null};this.pairs.set(key,state)}state.missingAt=null;
   if(!state.armed){
    if(d>this.exit&&!collisionHeld){state.far??=now;if(now-state.far>=this.separate){state.armed=true;state.near=null;this.activePairs.delete(key)}}else state.far=null;
   }
   if(state.armed){
    if(d<=this.enter||collision){state.near??=now;if(now-state.near>=this.hold){
     const trigger={key,ids:[a.id,b.id],distance:d,reason:collision?(d<=this.enter?'both':'sphere'):'distance',started:now,until:now+this.duration};
     triggers.push(trigger);this.activePairs.set(key,trigger);state.armed=false;state.near=state.far=null;
    }}else state.near=null;
   }
  }
  for(const [key,state]of this.pairs)if(!seen.has(key)){state.near=state.far=null;state.missingAt??=now;if(now-state.missingAt>=this.missing){state.armed=true;this.activePairs.delete(key)}}
  this.active=summarize([...this.activePairs.values()]);
  return {active:this.active,trigger:triggers[0]??null,triggers};
 }
}
