import * as T from 'three';
const palette=[0x00e5ff,0xffbf46,0xff70d9,0x9cff57,0xab99ff];
export class CollisionOverlay{
 constructor(){this.meshes=new Map();this.enabled=false;this.valid=new Set()}
 sync(cards,scene,enabled){
  this.enabled=enabled;this.valid.clear();
  if(enabled)for(const card of cards){
   const sphere=card.sphere;if(!sphere||!Number.isFinite(sphere.radius)||sphere.radius<=0)continue;
   let mesh=this.meshes.get(card.id);
   if(!mesh){mesh=new T.Mesh(new T.SphereGeometry(1,20,12),new T.MeshBasicMaterial({color:palette[card.id%palette.length],wireframe:true,transparent:true,opacity:.5,depthTest:false,depthWrite:false}));mesh.renderOrder=20;this.meshes.set(card.id,mesh)}
   if(mesh.parent!==scene)scene.add(mesh);
   mesh.position.set(sphere.x,sphere.y,sphere.z);mesh.scale.setScalar(sphere.radius);this.valid.add(card.id);
  }
  this.setEnabled(enabled);
 }
 setEnabled(enabled){for(const [id,mesh]of this.meshes)mesh.visible=enabled&&this.valid.has(id)}
 clear(){for(const mesh of this.meshes.values()){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose()}this.meshes.clear();this.valid.clear()}
}
