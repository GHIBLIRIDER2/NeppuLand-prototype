export function makePhotoCanvas(source,stage,label){
    const out=document.createElement('canvas');out.width=source.width;out.height=source.height;
    const context=out.getContext('2d');context.drawImage(source,0,0);
    if(stage==='test'){
        context.fillStyle='rgba(0,0,0,.8)';context.fillRect(0,0,out.width,32);
        context.font=`bold ${Math.max(12,out.width/45)}px sans-serif`;context.fillStyle='#fff';context.fillText(label,10,22);
    }
    return out;
}
