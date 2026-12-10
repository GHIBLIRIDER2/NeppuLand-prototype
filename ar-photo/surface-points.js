// Conservative horizontal-surface estimation from tracked SLAM feature points.
// No assumed y=0 floor: a reticle requires spatially spread, nearby observations.
export class SurfacePoints{
 constructor(){this.reset()}
 reset(){this.points=new Map();this.frame=0;this.level=null;this.levels=[];this.reason='等待空間特徵點'}
 observe(points,camera){
  this.frame++;for(const p of points||[]){const v=p.position;if(!v||![v.x,v.y,v.z].every(Number.isFinite))continue;this.points.set(p.id??[v.x.toFixed(3),v.y.toFixed(3),v.z.toFixed(3)].join(','),{...v,t:this.frame})}
  for(const [id,p]of this.points)if(this.frame-p.t>180)this.points.delete(id);
  if(this.points.size>1500)this.points=new Map([...this.points].slice(-1500));
  const ps=[...this.points.values()].filter(p=>p.y<camera.y-.08&&Math.hypot(p.x-camera.x,p.z-camera.z)<5);
  const bins=new Map();for(const p of ps){const k=Math.round(p.y/.04);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(p)}
  const levels=[];let best=null;for(const [k]of bins){const group=ps.filter(p=>Math.abs(p.y-k*.04)<.055);if(group.length<8)continue;
   const xs=group.map(p=>p.x),zs=group.map(p=>p.z),minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
   // Require area, rather than a single edge or vertical wall.
   // Rotation-invariant area check below replaces world-axis width cutoffs.
   const cells=new Set(group.map(p=>Math.round(p.x/.08)+':'+Math.round(p.z/.08)));if(cells.size<6)continue;
   const mx=xs.reduce((a,b)=>a+b,0)/xs.length,mz=zs.reduce((a,b)=>a+b,0)/zs.length;let xx=0,zz=0,xz=0;for(const v of group){xx+=(v.x-mx)**2;zz+=(v.z-mz)**2;xz+=(v.x-mx)*(v.z-mz)}const n=group.length,trace=(xx+zz)/n,disc=Math.sqrt(((xx-zz)/n)**2+4*(xz/n)**2),minor=(trace-disc)/2,major=(trace+disc)/2;if(minor<.0016||major<.0064)continue;
   const y=group.reduce((s,p)=>s+p.y,0)/group.length;
   const level={y,minX,maxX,minZ,maxZ,count:group.length,points:group};levels.push(level);if(!best||group.length>best.count)best=level;
  }
  this.levels=levels.sort((a,b)=>b.count-a.count).filter((p,i,all)=>!all.slice(0,i).some(q=>Math.abs(q.y-p.y)<.06));this.level=best;this.reason=best?'請對準已觀測的水平表面':this.points.size<8?'空間特徵點不足，請對準有紋理的表面':'已有特徵點，尚未形成水平表面';return best;
 }
 intersect(origin,direction){
  if(!this.levels.length)return null;
  if(direction.y>=-.08){this.reason='請將鏡頭稍微朝下對準桌面或地板';return null}
  let hit=null;
  for(const p of this.levels){
   const t=(p.y-origin.y)/direction.y;if(t<.25||t>5)continue;
   const x=origin.x+t*direction.x,z=origin.z+t*direction.z;
   if(x<p.minX-.12||x>p.maxX+.12||z<p.minZ-.12||z>p.maxZ+.12)continue;
   // Do not bridge large unobserved gaps between separate patches at one height.
   if(!p.points.some(q=>Math.hypot(q.x-x,q.z-z)<.25))continue;
   if(!hit||t<hit.t)hit={x,y:p.y,z,up:1,t,level:p};
  }
  if(!hit){this.reason='水平面已找到，請將畫面中央對準該表面';return null}
  this.level=hit.level;this.reason='找到水平面，請短暫停穩';return {x:hit.x,y:hit.y,z:hit.z,up:1};
 }
}
