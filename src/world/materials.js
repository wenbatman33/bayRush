import * as THREE from 'three/webgpu';
import { uniform, color, float, mix, mx_noise_float, normalMap, positionWorld, texture, uv, vec3, vertexColor, time, positionLocal, instanceIndex, sin, smoothstep, attribute } from 'three/tsl';
import { makeSurface } from './surfaces.js';
import { signAtlas } from './signs.js';
const T = new THREE.TextureLoader();
export const loadTex = (url, srgb) => T.loadAsync(url).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });

export function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }

export async function makeMaterials(hi) {
  const M = { surf: await makeSurface(hi) };
  M.glass = new THREE.MeshStandardNodeMaterial({ roughness: .06, metalness: 0, envMapIntensity: 2.2 });
  { // window: dark room, curtains or blinds painted by vertex colour, strong sky reflection
    const u = uv(), room = vertexColor().rgb, fold = sin(u.x.mul(42)).mul(.12).add(.88); M.glass.colorNode = room.mul(fold); M.glass.metalnessNode = float(.35); }
  M.carpaint = hi ? new THREE.MeshPhysicalNodeMaterial({ roughness: .42, metalness: .25, clearcoat: 1, clearcoatRoughness: .04 }) : new THREE.MeshStandardNodeMaterial({ roughness: .2, metalness: .3 }); M.carpaint.envMapIntensity = 1.4;
  M.carglass = new THREE.MeshStandardNodeMaterial({ color: 0x3a444b, roughness: .06, metalness: .85, envMapIntensity: 1.8 }); M.headlamp = new THREE.MeshStandardNodeMaterial({ color: 0xe8eef2, roughness: .08, metalness: .5, emissive: 0x444a50 });
  M.seam = new THREE.MeshStandardNodeMaterial({ transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, roughness: 1, color: 0x1c1c1e });
  const da = canvasTex(128, 512, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ff5a1f'); g.addColorStop(.55, '#ffb52e'); g.addColorStop(1, '#19a6a0'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff6e4'; c.lineWidth = 9; for (let i = 0; i < 5; i++) { c.beginPath(); for (let x = -10; x <= w + 10; x += 6) c.lineTo(x, 330 + i * 26 + Math.sin(x * .07 + i) * 9); c.stroke(); } c.fillStyle = '#fff6e4'; c.beginPath(); c.arc(w / 2, 190, 36, 0, 7); c.fill(); c.fillStyle = '#16181d'; c.save(); c.translate(w / 2, 262); c.font = 'italic 900 40px Arial Black, Arial, sans-serif'; c.textAlign = 'center'; c.fillText('BAY', 0, 0); c.restore(); }); M.deckart = new THREE.MeshStandardNodeMaterial({ map: da, roughness: .38 });
  M.lamp = new THREE.MeshStandardNodeMaterial({ emissive: 0xffe2a8, emissiveIntensity: 3, color: 0xffffff }); M.tail = new THREE.MeshStandardNodeMaterial({ emissive: 0xff1408, emissiveIntensity: .3, color: 0x9a0a08, roughness: .16 });
  M.warn = new THREE.MeshStandardNodeMaterial({ roughness: .5 }); { const s = uv().x.add(uv().y).mul(2.6).fract(); M.warn.colorNode = mix(color(0xf4efe6), color(0xe8490f), smoothstep(.48, .52, s)); }
  M.awning = new THREE.MeshStandardNodeMaterial({ roughness: .85, side: THREE.DoubleSide }); { const s = smoothstep(.46, .54, uv().x.mul(1.6).fract().sub(.5).abs().mul(2)); M.awning.colorNode = mix(color(0xf2ead8), color(0x1f5a4c), s).mul(vertexColor().rgb); }
  const sg = canvasTex(512, 144, (c, w, h) => { c.fillStyle = '#f07a12'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1a1a1a'; c.lineWidth = 10; c.strokeRect(9, 9, w - 18, h - 18); c.fillStyle = '#161616'; c.font = '900 84px Arial Black, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SLOW', w / 2, h / 2 + 5); });
  M.sign = new THREE.MeshStandardNodeMaterial({ roughness: .5 }); M.sign.colorNode = texture(sg, vec3(uv().x.sub(-.725).div(1.5), uv().y.sub(2.08).div(.42), 0).xy).rgb;
  const lg = canvasTex(1024, 512, (c, w, h) => { c.fillStyle = '#f0ede4'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 32) { c.fillStyle = 'rgba(0,0,0,.10)'; c.fillRect(x, 0, 3, h); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x + 3, 0, 3, h); } const g = c.createLinearGradient(0, h * .5, 0, h); g.addColorStop(0, 'rgba(90,75,55,0)'); g.addColorStop(1, 'rgba(90,75,55,.45)'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#14406e'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'italic 900 150px Arial Black, Arial, sans-serif'; c.fillText('HILLSIDE', w / 2, h * .36, w * .86); c.fillStyle = '#d8450f'; c.fillRect(w * .08, h * .56, w * .84, 12); c.font = '700 66px Arial, sans-serif'; c.fillText('BREAD & PRODUCE', w / 2, h * .7, w * .8); });
  M.livery = new THREE.MeshStandardNodeMaterial({ roughness: .5 }); M.livery.colorNode = texture(lg, uv()).rgb.mul(vertexColor().rgb);
  // worn road paint: alpha eaten away by noise
  const paint = (c) => { const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: .75 });
    m.colorNode = c; const w = positionWorld.xz; m.opacityNode = smoothstep(-.75, .05, mx_noise_float(w.mul(3.1)).mul(.7).add(mx_noise_float(w.mul(31)).mul(.75))).mul(.86); return m; };
  M.paint = paint(vertexColor().rgb);
  M.wire = new THREE.MeshStandardNodeMaterial({ color: 0x15161a, roughness: .7 });
  { const t = texture(signAtlas(), uv()).rgb; M.signs = new THREE.MeshStandardNodeMaterial({ roughness: .45 }); M.signs.colorNode = t; M.signs.emissiveNode = t.mul(.28); }
  { // lit interior behind lattice and shop glass: warm falloff with shelves and silhouettes suggested by bands
    const u = uv(), band = smoothstep(.1, .5, sin(u.y.mul(9)).mul(.5).add(.5)).mul(.35).add(.65), box = smoothstep(-.2, .5, sin(u.x.mul(6.1)).add(sin(u.x.mul(14.7).add(u.y.floor())))).mul(.4).add(.6); M.glowwin = new THREE.MeshStandardNodeMaterial({ roughness: .3 }); const c = vec3(1, .66, .32).mul(band).mul(box); M.glowwin.colorNode = c.mul(.5); M.glowwin.emissiveNode = c.mul(.85); }
  { M.lantern = new THREE.MeshStandardNodeMaterial({ roughness: .6 }); const y = uv().y, rib = sin(y.mul(75)).mul(.14).add(.86), k = float(1).sub(y.sub(.5).abs().mul(1.5)); M.lantern.colorNode = vec3(.8, .06, .03).mul(rib); M.lantern.emissiveNode = vec3(1, .1, .035).mul(k).mul(rib).mul(.9); }
  return M;
}
// Foliage: vertex sway in the wind plus fake translucency.
export function foliage(src, { sway = .06, tint = 0xffffff, bright = 1, vc = false, sat = 1 } = {}) {
  const m = new THREE.MeshStandardNodeMaterial({ map: src.map, normalMap: src.normalMap ?? null, alphaTest: src.alphaTest || .5, side: THREE.DoubleSide, roughness: .85 });
  const p = positionLocal, ph = float(instanceIndex).mul(1.7), h = p.y.max(0).mul(.25).min(1.5);
  m.positionNode = p.add(vec3(sin(time.mul(1.6).add(ph).add(p.x)), sin(time.mul(2.3).add(ph).add(p.z.mul(2))).mul(.35), sin(time.mul(1.9).add(ph).add(p.z))).mul(h).mul(uniform(sway)));
  const tn = uniform(new THREE.Color(tint)), t = texture(src.map), base = vc ? t.rgb : mix(vec3(t.rgb.dot(vec3(.3, .59, .11))), t.rgb, uniform(sat)); m.colorNode = vc ? t.rgb.mul(vertexColor().rgb).mul(uniform(bright)) : base.mul(tn).mul(uniform(bright)); m.opacityNode = t.a; m.emissiveNode = base.mul(tn).mul(vec3(.10, .12, .03)); return m;
}
