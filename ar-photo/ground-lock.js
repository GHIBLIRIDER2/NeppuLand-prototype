export class GroundLock {
 constructor(){this.reset()}
 reset(){this.samples=[];this.candidate=null;this.locked=null}
 observe(p){if(this.locked)return;if(!p||p.up<.94){this.samples=[];this.candidate=null;return}const last=this.samples.at(-1);if(last&&(Math.hypot(p.x-last.x,p.y-last.y,p.z-last.z)>.05||Math.hypot(p.x-this.samples[0].x,p.y-this.samples[0].y,p.z-this.samples[0].z)>.05))this.samples=[];this.samples.push({...p});if(this.samples.length>15)this.samples.shift();this.candidate=this.samples.length>=15?{...p}:null}
 place(){if(!this.candidate)return null;this.locked={...this.candidate};return {...this.locked}}
}
