import * as T from 'three';
const radians=n=>n*Math.PI/180;
export class PoseStability{
 constructor(){this.reset()}
 reset(){this.count=0;this.last=null;this.accepted=null;this.reference=null}
 update(matrix){
  if(!matrix||matrix.length!==16||!Array.from(matrix).every(Number.isFinite)){this.reset();return null}
  const m=new T.Matrix4().fromArray(matrix),position=new T.Vector3(),rotation=new T.Quaternion(),scale=new T.Vector3();m.decompose(position,rotation,scale);
  if(![scale.x,scale.y,scale.z].every(v=>Number.isFinite(v)&&v>0)||rotation.lengthSq()<.9){this.reset();return null}rotation.normalize();
  const jump=this.accepted&&this.accepted.rotation.angleTo(rotation)>radians(40);
  if(jump){this.accepted=null;this.last=null;this.count=0}
  if(!this.accepted){if(this.last&&this.last.angleTo(rotation)<radians(15)&&this.reference.angleTo(rotation)<radians(22))this.count++;else{this.count=1;this.reference=rotation.clone()}this.last=rotation.clone();if(this.count<6)return null;this.accepted={position,rotation,scale};}
  else{this.accepted.position.lerp(position,.6);this.accepted.rotation.slerp(rotation,.35);this.accepted.scale.lerp(scale,.6)}
  const a=this.accepted;return new T.Matrix4().compose(a.position,a.rotation,a.scale);
 }
}
export function faceCamera(content,anchor,{flat=false,offset=0}={}){
 // Camera-space scene: cancel the complete tracked card rotation, including tilt/roll.
 // Position still follows the target; the user yaw is the sole heading offset.
 anchor.updateWorldMatrix(true,false);
 const trackedRotation=anchor.getWorldQuaternion(new T.Quaternion());
 const desired=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),offset);
 content.quaternion.copy(trackedRotation.invert().multiply(desired));
}
