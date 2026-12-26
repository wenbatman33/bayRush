// Pack Poly Haven sources into web-sized assets. usage: node tools/pack_assets.mjs <raw/ph dir>
import sharp from 'sharp'; import fs from 'fs';
import { NodeIO, Document } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, textureCompress, dedup, prune, join, flatten, meshopt, mergeDocuments, unpartition, dequantize } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
const D = process.argv[2], O = 'public/assets'; await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const TEX = { asphalt:'asphalt_04', sidewalk:'concrete_pavement', brick:'red_brick', brick2:'brick_wall_10', stucco:'painted_plaster_wall', siding:'white_planks_clean', roof:'roof_slates_02', wood:'oak_wood_planks', darkwood:'dark_wooden_planks', pavers:'brick_pavement_02', linen:'rough_linen', grass:'leafy_grass' };
let tot=0;
for (const [k,s] of Object.entries(TEX)) for (const [n,sz,q] of [['diff',1024,80],['nor',1024,84],['arm',512,80]]) {
  const f=`${D}/t/${s}_${n}.jpg`; if(!fs.existsSync(f)){console.log('missing',f);continue}
  const o=`${O}/tex/${k}_${n}.webp`; await sharp(f).resize(sz).webp({quality:q}).toFile(o); tot+=fs.statSync(o).size;
}
console.log('textures KB',tot>>10);
const P = { concrete_road_barrier:1800, fire_hydrant:1600, street_lamp_01:1800, metal_trash_can:1500, trashbag:900, planter_box_01:900, planter_box_03:900, shrub_02:9000, shrub_03:7000, water_manhole_cover:400, painted_wooden_bench:630, wooden_crate_02:900, cardboard_box_01:700, covered_car:5000, utility_box_02:900, CoffeeCart_01:4000, periwinkle_plant:7000, potted_plant_02:6000, outdoor_table_chair_set_01:2500 };
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const out=new Document(); out.createScene('props');
for (const [k,t] of Object.entries(P)) {
  const d=await io.read(`${D}/m/${k}/${k}.gltf`); let n=0; d.getRoot().listMeshes().forEach(m=>m.listPrimitives().forEach(p=>n+=p.getIndices().getCount()/3));
  if(k==='fire_hydrant') d.getRoot().listNodes().forEach(x=>{if(/aged/.test(x.getName())) x.dispose(); else {const t=x.getTranslation(); x.setTranslation([t[0]+.3,t[1],t[2]])}});
  if(k==='metal_trash_can') d.getRoot().listNodes().forEach(x=>{if(/rust|lid/.test(x.getName())&&!/^metal_trash_can$/.test(x.getName())) x.dispose(); else {const t=x.getTranslation(); x.setTranslation([t[0]-.5,t[1],t[2]])}});
  const leafy=/shrub|periw|potted/.test(k);
  await d.transform(flatten(),join(),weld(),...(n>t?[simplify({simplifier:MeshoptSimplifier,ratio:t/n,error:leafy?.2:.02,lockBorder:false})]:[]),textureCompress({encoder:sharp,targetFormat:'webp',resize:[/car|barrier|Coffee/.test(k)?1024:512,/car|barrier|Coffee/.test(k)?1024:512],quality:80}),prune(),dedup());
  let a=0; d.getRoot().listMeshes().forEach(m=>m.listPrimitives().forEach(p=>a+=p.getIndices().getCount()/3));
  const sc=d.getRoot().listScenes()[0]; const h=d.createNode(k); sc.listChildren().forEach(c=>{sc.removeChild(c);h.addChild(c)}); sc.addChild(h);
  console.log(k,n,'->',a, d.getRoot().listNodes().length); mergeDocuments(out,d);
}
const [main,...rest]=out.getRoot().listScenes(); for(const s of rest){s.listChildren().forEach(c=>{s.removeChild(c);main.addChild(c)});s.dispose()}
await out.transform(unpartition(),prune(),dedup(),meshopt({encoder:MeshoptEncoder,level:'medium'}));
await io.write(`${O}/models/props.glb`,out); console.log('props KB',fs.statSync(`${O}/models/props.glb`).size>>10);
if (process.argv[3]!=='props') for (const n of fs.readdirSync(`${O}/models`).filter(f=>/^(hero|ped)/.test(f))) { const f=`${O}/models/${n}`,d=await io.read(f); await d.transform(dedup(),meshopt({encoder:MeshoptEncoder,level:'medium',quantizePosition:16,quantizeWeight:10})); await io.write(f,d); console.log(n,fs.statSync(f).size>>10,'KB'); }
