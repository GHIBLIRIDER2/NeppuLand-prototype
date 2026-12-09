// Read the browser-owned camera texture only inside its active XR frame.
export function readCamera(gl,texture,width,height){
 const shader=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
 const vs=shader(gl.VERTEX_SHADER,'#version 300 es\nin vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}');
 const fs=shader(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;uniform sampler2D image;in vec2 uv;out vec4 color;void main(){color=vec4(texture(image,uv).rgb,1.);}');
 const program=gl.createProgram(),fbo=gl.createFramebuffer(),output=gl.createTexture(),vao=gl.createVertexArray(),buffer=gl.createBuffer();
 try{
 gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('相機影像處理初始化失敗');
 gl.bindTexture(gl.TEXTURE_2D,output);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,output,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('無法讀取相機影像');
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const loc=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);gl.useProgram(program);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(gl.getUniformLocation(program,'image'),0);gl.viewport(0,0,width,height);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.colorMask(true,true,true,true);gl.drawArrays(gl.TRIANGLES,0,3);const pixels=new Uint8Array(width*height*4);gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);if(gl.getError()!==gl.NO_ERROR)throw Error('相機影像讀取失敗');return pixels;
 }finally{gl.bindVertexArray(null);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteBuffer(buffer);gl.deleteVertexArray(vao);gl.deleteFramebuffer(fbo);gl.deleteTexture(output);gl.deleteProgram(program);gl.deleteShader(vs);gl.deleteShader(fs)}
}
export function pixelsCanvas(pixels,w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d'),data=ctx.createImageData(w,h);for(let y=0;y<h;y++)data.data.set(pixels.subarray(y*w*4,(y+1)*w*4),(h-y-1)*w*4);ctx.putImageData(data,0,0);return c}

// Render targets contain linear-light, premultiplied RGBA. Canvas ImageData
// expects straight-alpha sRGB. Camera pixels already contain display colors.
export function photoOverlayPixels(pixels){
 for(let i=0;i<pixels.length;i+=4){
  const alpha=pixels[i+3]/255;
  for(let c=0;c<3;c++){
   const linear=alpha>0?Math.min(1,pixels[i+c]/255/alpha):0;
   const srgb=linear<=.0031308?12.92*linear:1.055*Math.pow(linear,1/2.4)-.055;
   pixels[i+c]=Math.round(255*srgb);
  }
 }
 return pixels;
}

// Preserve the visible camera crop at camera resolution, bounded for mobile memory.
export function photoSize(sourceWidth,sourceHeight,aspect=sourceWidth/sourceHeight){
 let w=Math.min(sourceWidth,sourceHeight*aspect),h=w/aspect;
 const scale=Math.min(1,2560/Math.max(w,h),Math.sqrt(4000000/(w*h)));
 return {width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale))};
}
export function photoTargetOptions(renderer){return {samples:Math.min(4,renderer.capabilities?.maxSamples??0)};}
