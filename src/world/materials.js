import * as THREE from 'three/webgpu';
import { materialColor, uniform, color, float, mix, mx_noise_float, normalMap, positionWorld, texture, uv, vec3, vertexColor, time, positionLocal, instanceIndex, sin, smoothstep, attribute } from 'three/tsl';
const T = new THREE.TextureLoader();
export const loadTex = (url, srgb) => T.loadAsync(url).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });

export function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }

export async function makeMaterials(hi) {
  const names = ['asphalt', 'sidewalk', 'brick', 'brick2', 'stucco', 'siding', 'roof', 'wood', 'darkwood', 'pavers', 'linen', 'grass'];
  const tx = {}; await Promise.all(names.flatMap(n => ['diff', 'nor', 'arm'].map(async k => { tx[n + '_' + k] = await loadTex(`assets/tex/${n}_${k}.webp`, k === 'diff'); })));
  // PBR surface whose UVs are in metres. gain lifts dark scans so a tint can colour them.
  const pbr = (n, tile, { gain = 1, sat = 1, rough = 1, bump = 1, grime = .22, rot = false, tint } = {}) => {
    const m = new THREE.MeshStandardNodeMaterial({ vertexColors: false });
    // every knob is a uniform, so all PBR surfaces compile to one shared shader
    const c = (rot ? uv().yx : uv()).mul(uniform(1 / tile)), arm = texture(tx[n + '_arm'], c);
    let d = texture(tx[n + '_diff'], c).rgb; d = mix(vec3(d.dot(vec3(.3, .59, .11))), d, uniform(sat));
    d = d.mul(uniform(new THREE.Color(tint ?? 0xffffff).multiplyScalar(gain))).mul(vertexColor().rgb);
    if (hi) { const w = positionWorld, g = mx_noise_float(vec3(w.x.add(w.z).mul(.35), w.y.mul(.22), w.z.mul(.31))).mul(.5).add(.5); d = d.mul(mix(uniform(1 - grime), uniform(1 + grime * .45), g)); }
    m.colorNode = d; m.roughnessNode = arm.g.mul(uniform(rough)).clamp(.05, 1); m.metalnessNode = float(0); m.aoNode = arm.r;
    m.normalNode = normalMap(texture(tx[n + '_nor'], c), uniform(new THREE.Vector2(bump, bump))); return m;
  };
  const flat = (c, rough, metal = 0, o = {}) => { const m = new THREE.MeshStandardNodeMaterial({ roughness: rough, metalness: metal, color: c, ...o }); m.colorNode = materialColor.mul(vertexColor().rgb); return m; };
  const M = { tx };
  M.asphalt = pbr('asphalt', 5.2, { gain: .62, sat: .5, grime: .38, rough: 1.05, bump: 1.3 });
  M.concrete = pbr('stucco', 4, { gain: 1.05, sat: .2, grime: .3 });
  M.sidewalk = pbr('sidewalk', 3.25, { gain: 1.5, sat: .6, grime: .3 });
  M.pavers = pbr('brick', 1.7, { gain: .8, grime: .3, tint: 0xd98a78 });
  M.stucco = pbr('stucco', 3, { gain: 1.55, sat: .3, grime: .2, bump: .9 });
  M.siding = pbr('siding', 1.5, { gain: 1.45, sat: .2, rot: true, grime: .14 });
  M.brick = pbr('brick', 1.9, { gain: 1.05, grime: .25 });
  M.brick2 = pbr('brick2', 1.9, { gain: 1.5, grime: .25 });
  M.roof = pbr('roof', 3, { gain: .75, sat: .5 });
  M.wood = pbr('wood', 1.6, { gain: .85, grime: .1 });
  M.darkwood = pbr('darkwood', 2.2, { gain: 1.1, grime: .1 });
  M.grass = pbr('grass', 3.7, { gain: 1.25, sat: .85, tint: 0x9fd07a, grime: .35 });
  M.trim = pbr('stucco', 5, { gain: 1.9, sat: .1, grime: .1, bump: .4, rough: .8 });
  M.door = pbr('siding', 1.1, { gain: 1.3, sat: .2, grime: .1, rough: .7 });
  M.glass = new THREE.MeshStandardNodeMaterial({ roughness: .06, metalness: 0, envMapIntensity: 2.2 });
  { // window: dark room, curtains or blinds painted by vertex colour, strong sky reflection
    const u = uv(), room = vertexColor().rgb, fold = sin(u.x.mul(42)).mul(.12).add(.88); M.glass.colorNode = room.mul(fold); M.glass.metalnessNode = float(.35); }
  M.dark = flat(0x1c1d20, .8); M.steel = flat(0x9aa0a6, .32, .9); M.iron = flat(0x202326, .5, .7); M.rail = new THREE.MeshStandardNodeMaterial({ roughness: .3, metalness: .55, color: 0xb9b6b0 }); M.rail.colorNode = materialColor.mul(vertexColor().rgb);
  M.carpaint = hi ? new THREE.MeshPhysicalNodeMaterial({ roughness: .42, metalness: .25, clearcoat: 1, clearcoatRoughness: .04 }) : new THREE.MeshStandardNodeMaterial({ roughness: .24, metalness: .2 }); M.carpaint.envMapIntensity = 1.4;
  M.carglass = new THREE.MeshStandardNodeMaterial({ color: 0x0b0e11, roughness: .05, metalness: .4, envMapIntensity: 1.8 }); M.headlamp = new THREE.MeshStandardNodeMaterial({ color: 0xe8eef2, roughness: .08, metalness: .5, emissive: 0x444a50 });
  M.paintRed = flat(0x8f1410, .28, .1); M.paintBlue = flat(0x14406e, .28, .1); M.cream = flat(0xe9dcb8, .4); M.gold = flat(0xd9a441, .25, .9); M.rubber = flat(0x141414, .9);
  M.postW = flat(0xf2efe8, .5); M.postO = flat(0xf0500f, .4); M.seam = new THREE.MeshStandardNodeMaterial({ transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, roughness: 1, color: 0x1c1c1e });
  M.grip = flat(0x17181b, .96); M.wheel = flat(0xf3ead6, .45); M.signY = flat(0xf2b410, .5);
  const da = canvasTex(128, 512, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ff5a1f'); g.addColorStop(.55, '#ffb52e'); g.addColorStop(1, '#19a6a0'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff6e4'; c.lineWidth = 9; for (let i = 0; i < 5; i++) { c.beginPath(); for (let x = -10; x <= w + 10; x += 6) c.lineTo(x, 330 + i * 26 + Math.sin(x * .07 + i) * 9); c.stroke(); } c.fillStyle = '#fff6e4'; c.beginPath(); c.arc(w / 2, 190, 36, 0, 7); c.fill(); c.fillStyle = '#16181d'; c.save(); c.translate(w / 2, 262); c.font = 'italic 900 40px Arial Black, Arial, sans-serif'; c.textAlign = 'center'; c.fillText('BAY', 0, 0); c.restore(); }); M.deckart = new THREE.MeshStandardNodeMaterial({ map: da, roughness: .38 });
  M.truck = flat(0xf1efe8, .42); M.lamp = new THREE.MeshStandardNodeMaterial({ emissive: 0xffe2a8, emissiveIntensity: 3, color: 0xffffff }); M.tail = new THREE.MeshStandardNodeMaterial({ emissive: 0xff2a14, emissiveIntensity: 2, color: 0x500000 });
  M.warn = new THREE.MeshStandardNodeMaterial({ roughness: .5 }); { const s = uv().x.add(uv().y).mul(2.6).fract(); M.warn.colorNode = mix(color(0xf4efe6), color(0xe8490f), smoothstep(.48, .52, s)); }
  M.tile = pbr('roof', 2.4, { gain: 1.3, sat: .3, tint: 0xd06a48 });
  M.awning = new THREE.MeshStandardNodeMaterial({ roughness: .85, side: THREE.DoubleSide }); { const s = smoothstep(.46, .54, uv().x.mul(1.6).fract().sub(.5).abs().mul(2)); M.awning.colorNode = mix(color(0xf2ead8), color(0x1f5a4c), s).mul(vertexColor().rgb); }
  const sg = canvasTex(512, 144, (c, w, h) => { c.fillStyle = '#f07a12'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1a1a1a'; c.lineWidth = 10; c.strokeRect(9, 9, w - 18, h - 18); c.fillStyle = '#161616'; c.font = '900 84px Arial Black, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SLOW', w / 2, h / 2 + 5); });
  M.sign = new THREE.MeshStandardNodeMaterial({ roughness: .5 }); M.sign.colorNode = texture(sg, vec3(uv().x.sub(-.725).div(1.5), uv().y.sub(2.08).div(.42), 0).xy).rgb;
  const lg = canvasTex(1024, 512, (c, w, h) => { c.fillStyle = '#f0ede4'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 32) { c.fillStyle = 'rgba(0,0,0,.10)'; c.fillRect(x, 0, 3, h); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x + 3, 0, 3, h); } const g = c.createLinearGradient(0, h * .5, 0, h); g.addColorStop(0, 'rgba(90,75,55,0)'); g.addColorStop(1, 'rgba(90,75,55,.45)'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#14406e'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'italic 900 150px Arial Black, Arial, sans-serif'; c.fillText('HILLSIDE', w / 2, h * .36, w * .86); c.fillStyle = '#d8450f'; c.fillRect(w * .08, h * .56, w * .84, 12); c.font = '700 66px Arial, sans-serif'; c.fillText('BREAD & PRODUCE', w / 2, h * .7, w * .8); });
  M.livery = new THREE.MeshStandardNodeMaterial({ roughness: .5 }); M.livery.colorNode = texture(lg, uv()).rgb.mul(vertexColor().rgb);
  // worn road paint: alpha eaten away by noise
  const paint = (c) => { const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: .75 });
    m.colorNode = c; const w = positionWorld.xz; m.opacityNode = smoothstep(-.75, .05, mx_noise_float(w.mul(3.1)).mul(.7).add(mx_noise_float(w.mul(31)).mul(.75))).mul(.86); return m; };
  M.paint = paint(vertexColor().rgb);
  M.wire = flat(0x15161a, .7);
  return M;
}
// Foliage: vertex sway in the wind plus fake translucency.
export function foliage(src, { sway = .06, tint = 0xffffff, bright = 1, vc = false } = {}) {
  const m = new THREE.MeshStandardNodeMaterial({ map: src.map, normalMap: src.normalMap ?? null, alphaTest: src.alphaTest || .5, side: THREE.DoubleSide, roughness: .85 });
  const p = positionLocal, ph = float(instanceIndex).mul(1.7), h = p.y.max(0).mul(.25).min(1.5);
  m.positionNode = p.add(vec3(sin(time.mul(1.6).add(ph).add(p.x)), sin(time.mul(2.3).add(ph).add(p.z.mul(2))).mul(.35), sin(time.mul(1.9).add(ph).add(p.z))).mul(h).mul(uniform(sway)));
  const tn = uniform(new THREE.Color(tint)), t = texture(src.map); m.colorNode = vc ? t.rgb.mul(vertexColor().rgb).mul(uniform(bright)) : t.rgb.mul(tn).mul(uniform(bright)); m.opacityNode = t.a; m.emissiveNode = t.rgb.mul(tn).mul(vec3(.10, .12, .03)); return m;
}
