// Only base/emissive colours are animated. Textures and all other material settings stay intact.
export class InteractionColors {
 constructor(root,{random=Math.random,interval=380}={}){
  this.random=random;this.interval=interval;this.active=false;this.next=0;this.last=null;
  const materials=new Set();root.traverse(object=>{for(const material of (Array.isArray(object.material)?object.material:[object.material]))if(material?.color)materials.add(material)});
  this.entries=[...materials].map(material=>({material,color:material.color.clone(),emissive:material.emissive?.clone(),intensity:material.emissiveIntensity,target:material.color.clone()}));
 }
 update(enabled,now){
  if(!enabled){this.restore();return}
  const first=!this.active;this.active=true;
  if(first||now>=this.next){
   for(const entry of this.entries)entry.target.setHSL(this.random(),.88,.55);
   this.next=now+this.interval;
  }
  const blend=first?1:1-Math.exp(-Math.max(0,now-this.last)/85);this.last=now;
  for(const {material,target}of this.entries){
   material.color.lerp(target,blend);
   if(material.emissive){material.emissive.lerp(target,blend);material.emissiveIntensity=.55}
  }
 }
 restore(){
  if(!this.active)return;
  for(const entry of this.entries){entry.material.color.copy(entry.color);if(entry.emissive){entry.material.emissive.copy(entry.emissive);entry.material.emissiveIntensity=entry.intensity}}
  this.active=false;this.last=null;this.next=0;
 }
}
