// One material for every tiling surface. All scans live in a texture array; which layer a triangle uses, its tint,
// roughness and metalness are vertex data, so a whole building (or street) is a single draw call with one shader.
import * as THREE from 'three/webgpu';
import { attribute, int, mix, mx_noise_float, normalMap, positionWorld, texture, uv, vec3, float } from 'three/tsl';
export const LAYERS = ['white', 'asphalt', 'sidewalk', 'brick', 'brick2', 'stucco', 'siding', 'slate', 'wood', 'darkwood', 'grass', 'setts', 'stone', 'clay', 'jtile', 'pavers', 'slab'];
// name: [layer, metres per tile, gain, tint, roughness, metalness, rotate 90 degrees]
const S = (l, tile, gain = 1, tint = 0xffffff, rough = 1, metal = 0, rot = 0) => ({ l: LAYERS.indexOf(l), tile, c: new THREE.Color(tint).multiplyScalar(gain), rough, metal, rot });
const F = (hex, rough, metal = 0) => S('white', 1, 1, hex, rough, metal);
export const SURF = {
  asphalt: S('asphalt', 5.2, .66, 0xffffff, 1.05), concrete: S('stucco', 4, 1.1), sidewalk: S('sidewalk', 3.25, 1.55), pavers: S('pavers', 2.4, 2.1, 0xe6c4b4, .95), setts: S('setts', 2.6, .82, 0xfff4e6), slab: S('slab', 3, 1.05, 0xf2f0ea), softasphalt: S('asphalt', 5.2, .5, 0xe8ecf4, .95),
  grass: S('grass', 3.7, 1.35, 0x9fd07a), stucco: S('stucco', 3, 1.6), siding: S('siding', 1.5, 1.5, 0xffffff, 1, 0, 1), brick: S('brick', 1.9, 1.1), brick2: S('brick2', 1.9, 1.55), roof: S('slate', 3, .85), tile: S('clay', 2.2, 1.35, 0xf0dcd0), jtile: S('jtile', 2, .78, 0xdfe6f0, .75), stone: S('stone', 2.6, 1.25), cutstone: S('stucco', 2, 1.75, 0xf3e6cc),
  wood: S('wood', 1.6, .9), darkwood: S('darkwood', 2.2, 1.2), cedar: S('darkwood', 1.8, 1.9, 0xd8a070), trim: S('stucco', 5, 2, 0xffffff, .8), door: S('siding', 1.1, 1.35, 0xffffff, .7),
  dark: F(0x1c1d20, .8), steel: F(0x9aa0a6, .32, .9), iron: F(0x202326, .5, .7), rail: F(0xb9b6b0, .3, .55), paint1: F(0xffffff, .28, .1), paintRed: F(0x8f1410, .28, .1), paintBlue: F(0x14406e, .28, .1), cream: F(0xe9dcb8, .4), gold: F(0xd9a441, .25, .9), rubber: F(0x141414, .9), truck: F(0xf1efe8, .42), postW: F(0xf2efe8, .5), postO: F(0xf0500f, .4), signY: F(0xf2b410, .5), grip: F(0x17181b, .96), wheel: F(0xf3ead6, .45),
  bridge: F(0xa63f26, .5), vermilion: F(0xc8321c, .5), shutterG: F(0x2f5d4a, .6), shutterB: F(0x4b6f8f, .6), white: F(0xf4f3ef, .5), geranium: F(0xd8243c, .8), leafy: F(0x3f6b2c, .9), roller: F(0x9aa3a8, .45, .5), wire: F(0x15161a, .7), acbox: F(0xe4e5e0, .5),
};
async function array(hi, kind, srgb) {
  const N = hi ? 1024 : 512, data = new Uint8Array(N * N * 4 * LAYERS.length), cv = document.createElement('canvas'); cv.width = cv.height = N; const cx = cv.getContext('2d', { willReadFrequently: true });
  const imgs = await Promise.all(LAYERS.slice(1).map(n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('texture ' + n)); i.src = `assets/surf${N}/${n}_${kind}.webp`; })));
  for (let j = 0; j < N * N * 4; j += 4) { data[j] = kind === 'c' ? 255 : 128; data[j + 1] = kind === 'c' ? 255 : 128; data[j + 2] = 255; data[j + 3] = 255; }
  imgs.forEach((im, i) => { cx.drawImage(im, 0, 0, N, N); data.set(cx.getImageData(0, 0, N, N).data, N * N * 4 * (i + 1)); });
  const t = new THREE.DataArrayTexture(data, N, N, LAYERS.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
export async function makeSurface(hi) {
  const [C, N] = await Promise.all([array(hi, 'c', true), array(hi, 'n', false)]);
  const make = () => { const m = new THREE.MeshStandardNodeMaterial(), pm = attribute('pm', 'vec3'), L = int(pm.x.add(.5)), t = texture(N, uv()).depth(L); let d = texture(C, uv()).depth(L).rgb.mul(attribute('color', 'vec3'));
    if (hi) { const w = positionWorld, g = mx_noise_float(vec3(w.x.add(w.z).mul(.35), w.y.mul(.22), w.z.mul(.31))).mul(.5).add(.5); d = d.mul(mix(float(.76), float(1.1), g)); }
    m.colorNode = d; m.roughnessNode = t.b.mul(pm.y).clamp(.05, 1); m.metalnessNode = pm.z; m.normalNode = normalMap(vec3(t.r, t.g, 1)); return m; };
  return make();
}
// Fold Geo parts whose names are surfaces into one or two geometries (tinted parts apart, since instance colour multiplies everything).
export function fuse(parts, tints = []) {
  const acc = {}; const rest = []; for (const [k, g] of Object.entries(parts)) { const s = SURF[k]; if (!s) { rest.push([k, g]); continue; } const key = tints.includes(k) ? 'tint' : 'surf', A = acc[key] ??= { p: [], n: [], u: [], c: [], m: [], i: [] }, o = A.p.length / 3, a = g.attributes, N = a.position.count;
    for (let i = 0; i < N; i++) { A.p.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i)); A.n.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); const u = a.uv.getX(i) / s.tile, v = a.uv.getY(i) / s.tile; s.rot ? A.u.push(v, u) : A.u.push(u, v); const cr = a.color ? a.color.getX(i) : 1, cg = a.color ? a.color.getY(i) : 1, cb = a.color ? a.color.getZ(i) : 1; A.c.push(cr * s.c.r, cg * s.c.g, cb * s.c.b); A.m.push(s.l, s.rough, s.metal); }
    const ix = g.index; for (let i = 0; i < ix.count; i++) A.i.push(o + ix.getX(i)); g.dispose(); }
  const out = {}; for (const [k, A] of Object.entries(acc)) { const g = new THREE.BufferGeometry(); for (const [n, q, z] of [['position', 'p', 3], ['normal', 'n', 3], ['uv', 'u', 2], ['color', 'c', 3], ['pm', 'm', 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(A[q], z)); g.setIndex(A.i); out[k] = g; }
  return { surf: out.surf, tint: out.tint, rest };
}
