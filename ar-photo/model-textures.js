import {TextureLoader} from 'three';
// Keep original PNG pixels; avoid the ImageBitmap path on Android native WebXR.
export function configureModelTextures(loader,{androidNative=false,report=()=>{}}={}){
 loader.register(parser=>({name:'ARPhotoTextureCompatibility',
  loadTexture(index){
   const def=parser.json.textures?.[index],source=def?.source,image=parser.json.images?.[source];
   if(!androidNative||image?.mimeType!=='image/png')return null;
   const html=new TextureLoader(parser.options.manager);html.setCrossOrigin(parser.options.crossOrigin||'anonymous');
   return parser.loadTextureImage(index,source,html);
  },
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
   report({decoder:androidNative?'Android PNG HTMLImage':'default',expected,loaded});
   if(loaded<expected)throw Error('模型貼圖未完整載入（'+loaded+'/'+expected+'）。請重新準備，或選擇壓縮模型。');
  }
 }));return loader;
}
