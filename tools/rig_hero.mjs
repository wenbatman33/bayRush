// 把 build_hero.py 的輸出掛上 skater3.glb 的骨架與動捕片段，產生 hero_hi.glb（電腦）與 hero_mid.glb（手機）。
// 用法：node tools/rig_hero.mjs <暫存夾>
// 骨頭的靜止旋轉沿用 skater3（動作才能直接套用），只換關節位置；綁定姿勢另外記在 inverse bind matrix，讓骨頭對齊新模型的 A 字站姿。
import fs from 'fs'; import { execFileSync } from 'child_process'; import { NodeIO, Accessor } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions'; import { meshopt, prune, resample } from '@gltf-transform/functions'; import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'; import * as THREE from 'three';
const T = process.argv[2], I = JSON.parse(fs.readFileSync(`${T}/info.json`)), M = 'public/assets/models/', V = THREE.Vector3, Q = THREE.Quaternion; await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), P = Object.fromEntries(Object.entries(I.joints).map(([k, [x, y, z]]) => [k, new V(x, z, -y).multiplyScalar(I.scale)]));
execFileSync('python3', ['-c', `from PIL import Image\nfor l in ('hi','mid'):\n for n,q in (('base',90),('normal',88),('rm',80)): Image.open('${T}/%s_%s.png'%(l,n)).convert('RGB').save('${T}/%s_%s.webp'%(l,n),quality=q,method=4)`]);
const NEXT = { UpperArm: 'Forearm', Forearm: 'Hand', Hand: 'Finger2', Thigh: 'Calf', Calf: 'Foot', Foot: 'Toe0' }; for (let i = 0; i < 5; i++) { NEXT[`Finger${i}`] = `Finger${i}1`; NEXT[`Finger${i}1`] = `Finger${i}2`; }
for (const lod of ['hi', 'mid']) {
  const doc = await io.read('design/hero/skater3.glb'), R = doc.getRoot(), buf = R.listBuffers()[0], node = {}; for (const n of R.listNodes()) node[n.getName().replace('Bip01 ', '')] = n;
  // ---- 靜止姿勢（世界座標）
  const rq = {}, rp = {}, wm = n => new THREE.Matrix4().fromArray(n.getWorldMatrix()); for (const k in P) { const p = new V(), q = new Q(); wm(node[k]).decompose(p, q, new V()); rq[k] = q; rp[k] = p; }
  // ---- 對齊新模型：每根骨頭以最小旋轉轉到新方向
  const D = {}, par = k => node[k].getParentNode().getName().replace('Bip01 ', ''), fit = k => { if (D[k]) return D[k]; const m = k.match(/^([LR]) (.+)$/); if (!m || m[2] === 'Clavicle') return D[k] = new Q(); const [, s, b] = m, up = fit(par(k)).clone();
    if (b === 'Foot' || b === 'Toe0') { const a = rp[s + ' Toe0'].clone().sub(rp[s + ' Foot']).setY(0).normalize(), c = P[s + ' Toe0'].clone().sub(P[s + ' Foot']).setY(0).normalize(); return D[k] = new Q().setFromUnitVectors(a, c); }
    const nx = NEXT[b] && `${s} ${NEXT[b]}`, a = nx ? rp[nx].clone().sub(rp[k]).normalize() : rp[k].clone().sub(rp[par(k)]).normalize(), t = I.tips[k], c = nx ? P[nx].clone().sub(P[k]) : new V(t[0], t[2], -t[1]).multiplyScalar(I.scale).sub(P[k]); c.normalize(); const q = new Q().setFromUnitVectors(a.applyQuaternion(up), c).multiply(up);
    if (b === 'Hand') { const g = (O, r) => { const v = O[s + ' Finger1'].clone().sub(O[s + ' Finger4']); if (r) v.applyQuaternion(r); return v.addScaledVector(c, -v.dot(c)).normalize(); }; q.premultiply(new Q().setFromUnitVectors(g(rp, q), g(P))); }      // 掌面朝向也要對齊
    return D[k] = q; };
  const fq = {}; for (const k in P) fq[k] = fit(k).clone().multiply(rq[k]);
  // ---- 骨頭長度：只改位移，旋轉不動
  const body = node.Bip01 ?? node['Bip01']; for (const k in P) { if (k === 'Pelvis') continue; const p = par(k), t = P[k].clone().sub(P[p]).applyQuaternion(fq[p].clone().invert()).multiplyScalar(100); node[k].setTranslation(t.toArray()); }
  for (const n of [...node.Head.listChildren()]) if (!/Clavicle/.test(n.getName())) { const kill = q => { q.listChildren().forEach(kill); q.dispose(); }; kill(n); }      // 臉部骨頭用不到
  { const w = node['L Foot'].getWorldTranslation()[1], t = body.getTranslation(); body.setTranslation([t[0], t[1] + P['L Foot'].y - w, t[2]]); }
  for (const a of R.listAnimations()) for (const c of a.listChannels()) { const n = c.getTargetNode(), nm = n?.getName(); if (!n || c.getTargetPath() === 'scale' || (c.getTargetPath() === 'translation' && !/^Bip01( Pelvis)?$/.test(nm))) { const s = c.getSampler(); c.dispose(); s.dispose(); } }
  // ---- 網格與蒙皮
  for (const s of R.listSkins()) s.dispose(); for (const n of R.listNodes()) if (n.getMesh()) n.dispose(); for (const m of R.listMeshes()) m.dispose(); for (const m of R.listMaterials()) m.dispose(); for (const t of R.listTextures()) t.dispose();
  const bin = (n, A) => { const b = fs.readFileSync(`${T}/${lod}_${n}.bin`); return new A(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }, acc = (type, a) => doc.createAccessor().setType(type).setArray(a).setBuffer(buf), tex = n => doc.createTexture(n).setImage(fs.readFileSync(`${T}/${lod}_${n}.webp`)).setMimeType('image/webp');
  doc.createExtension(EXTTextureWebP).setRequired(true); const mat = doc.createMaterial('hero').setBaseColorTexture(tex('base')).setNormalTexture(tex('normal')).setMetallicRoughnessTexture(tex('rm')).setMetallicFactor(0);
  const prim = doc.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR', bin('idx', Uint32Array))).setAttribute('POSITION', acc('VEC3', bin('pos', Float32Array))).setAttribute('NORMAL', acc('VEC3', bin('nor', Float32Array))).setAttribute('TEXCOORD_0', acc('VEC2', bin('uv', Float32Array))).setAttribute('JOINTS_0', acc('VEC4', bin('joi', Uint8Array))).setAttribute('WEIGHTS_0', acc('VEC4', bin('wei', Float32Array))).setAttribute('_SWAY', acc('VEC2', Float32Array.from(bin('sway', Float32Array), v => Math.min(1, Math.max(0, v)))));
  const ibm = new Float32Array(I.names.length * 16), skin = doc.createSkin('hero'); I.names.forEach((k, i) => { skin.addJoint(node[k]); new THREE.Matrix4().compose(P[k], fq[k], new V(.01, .01, .01)).invert().toArray(ibm, i * 16); }); skin.setInverseBindMatrices(acc('MAT4', ibm)).setSkeleton(body);
  R.listScenes()[0].addChild(doc.createNode('hero_mesh').setMesh(doc.createMesh('hero').addPrimitive(prim)).setSkin(skin));
  await doc.transform(resample(), prune({ keepAttributes: true, keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizeWeight: 10, quantizeGeneric: 12 })); await io.write(`${M}hero_${lod}.glb`, doc); console.log(lod, I.lod[lod], fs.statSync(`${M}hero_${lod}.glb`).size >> 10, 'KB');
}
