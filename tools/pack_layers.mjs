// Pack every tiling surface into texture-array layers: <n>_c.webp (colour with AO baked in) and <n>_n.webp (normal XY + roughness).
// usage: node tools/pack_layers.mjs <raw/ph dir>. Order must match LAYERS in src/world/surfaces.js.
import sharp from 'sharp'; import fs from 'fs';
const D=process.argv[2]+'/t', O='public/assets/surf'; const L={asphalt:['asphalt_04',.5],sidewalk:['concrete_pavement',.6],brick:['red_brick',1],brick2:['brick_wall_10',1],stucco:['painted_plaster_wall',.3],siding:['white_planks_clean',.2],slate:['roof_slates_02',.5],wood:['oak_wood_planks',1],darkwood:['dark_wooden_planks',1],grass:['leafy_grass',.85],setts:['cobblestone_floor_08',.55],stone:['medieval_blocks_05',.7],clay:['clay_roof_tiles_02',1],jtile:['grey_roof_tiles_02',.5],pavers:['herringbone_brick',.9],slab:['stone_tiles_02',.5]};
let tot={512:0,1024:0}; for(const S of [512,1024]){fs.mkdirSync(`${O}${S}`,{recursive:true});
 for(const [k,[f,sat]] of Object.entries(L)){ const raw=async(n,c)=>fs.existsSync(`${D}/${f}_${n}.jpg`)?(await sharp(`${D}/${f}_${n}.jpg`).resize(S,S).removeAlpha().toColourspace(c?'srgb':'srgb').raw().toBuffer()):null; const d=await raw('diff'),n=await raw('nor'),a=await raw('arm'); if(!d||!n){console.log('missing',k);continue} const C=Buffer.alloc(S*S*3),N=Buffer.alloc(S*S*3);
  // normalise exposure so every layer averages mid-grey-ish: gains in code stay comparable
  for(let i=0;i<S*S;i++){const j=i*3,l=d[j]*.3+d[j+1]*.59+d[j+2]*.11,ao=a?.55+.45*a[j]/255:1;for(let q=0;q<3;q++)C[j+q]=Math.min(255,(l+(d[j+q]-l)*sat)*ao);N[j]=n[j];N[j+1]=n[j+1];N[j+2]=a?a[j+1]:200}
  for(const [b,t,q] of [[C,'c',80],[N,'n',88]]){const p=`${O}${S}/${k}_${t}.webp`;await sharp(b,{raw:{width:S,height:S,channels:3}}).webp({quality:q}).toFile(p);tot[S]+=fs.statSync(p).size}
  if(S===512){let m=0;for(const v of C)m+=v;console.log(k,(m/C.length/255).toFixed(2))} } } console.log('KB',tot[512]>>10,tot[1024]>>10);
