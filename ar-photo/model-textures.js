import {TextureLoader} from 'three';
// Android uses HTML image decoding for PNG and WebP in both WebXR and web-world.
// Serialize decodes to limit peak temporary allocation; pixels remain unchanged.
export function configureModelTextures(loader,{androidNative=false,android=androidNative,report=()=>{}}={}){
 loader.register(parser=>{
 const failures=[];
 if(android){
  const html=new TextureLoader(parser.options.manager);html.setCrossOrigin(parser.options.crossOrigin||'anonymous');
  let queue=Promise.resolve();
  parser.textureLoader={load(url,onLoad,onProgress,onError){
   const run=()=>new Promise(resolve=>{try{html.load(url,texture=>{try{onLoad(texture)}finally{resolve()}},onProgress,error=>{failures.push(error?.message||'圖片解碼失敗');try{onError?.(error)}finally{resolve()}})}catch(error){failures.push(error.message);try{onError?.(error)}finally{resolve()}}});
   queue=queue.then(run,run);
  }};
 }
 return {name:'ARPhotoTextureCompatibility',
  afterRoot(gltf){
   const seen=new Set();let expected=0,loaded=0;
   gltf.scene.traverse(object=>{if(!object.isMesh)return;for(const material of Array.isArray(object.material)?object.material:[object.material]){
    if(!material||seen.has(material))continue;seen.add(material);
    const index=parser.associations.get(material)?.materials,def=parser.json.materials?.[index];if(!def)continue;
    const pbr=def.pbrMetallicRoughness||{};
    for(const [texture,key]of [[pbr.baseColorTexture,'map'],[pbr.metallicRoughnessTexture,'roughnessMap'],[def.normalTexture,'normalMap'],[def.occlusionTexture,'aoMap'],[def.emissiveTexture,'emissiveMap']]){
     if(!texture)continue;expected++;const image=material[key]?.image;if(image&&(image.width||image.naturalWidth)>0&&(image.height||image.naturalHeight)>0)loaded++;
    }
   }});
   report({decoder:android?'Android serial HTMLImage PNG/WebP':'default',expected,loaded,decodeFailures:failures.length,firstFailure:failures[0]||null});
   if(loaded<expected)throw Error('模型貼圖未完整載入（'+loaded+'/'+expected+'；'+(android?'Android 圖片解碼':'預設圖片解碼')+'）。請關閉其他 AR 分頁後重新準備。');
  }
 }});return loader;
}
