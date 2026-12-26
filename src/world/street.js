// The endless street: chunk streaming, scenery dressing and gameplay entities.
import * as THREE from 'three/webgpu';
import { attribute, color, cos, float, instanceIndex, mix, positionLocal, sin, time, uniform, uv, vec3, normalLocal, texture } from 'three/tsl';
import { CFG, rng, lerp } from '../config.js';
import { Geo } from './geo.js';
import { Pool } from './pool.js';
import { foliage, canvasTex } from './materials.js';
import { makeBuilding, PALETTE } from './buildings.js';
import * as V from './vehicles.js';
import { makeCar, CAR_COLORS } from './cars.js';
import { leafClump, boxShape, domeShape, creeperShape } from './hedges.js';

const M4 = () => new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
export const mat = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => M4().compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), typeof s === 'number' ? S.set(s, s, s) : S.set(...s));
// keep a fraction of the leaf cards, each a little larger, for phones
const thin = (g, f) => { const ix = g.index.array, n = ix.length / 6 | 0, keep = []; for (let i = 0; i < n; i++) if ((i * .6180339) % 1 < f) for (let j = 0; j < 6; j++) keep.push(ix[i * 6 + j]); g.setIndex(keep); };
const pick = (r, a) => a[r() * a.length | 0];

export class Street {
  constructor(scene, M, props, trees, path, hi) {
    this.scene = scene; this.M = M; this.path = path; this.hi = hi; this.chunks = new Map(); this.entities = []; this.pools = {}; this.jobs = [];
    const pool = (k, parts, max, o) => (this.pools[k] = new Pool(scene, parts, max, o));
    const fromGeo = (parts, tints = []) => Object.entries(parts).map(([k, geometry]) => ({ geometry, material: M[k] ?? (console.error('no material', k), M.dark), tinted: tints.includes(k) }));
    this.buildings = Array.from({ length: 14 }, (_, i) => makeBuilding(i));
    this.buildings.forEach((b, i) => pool('b' + i, fromGeo(b.parts, [b.mat, b.mat === 'siding' || b.mat === 'stucco' ? 'door' : '']), 14, { tint: true }));
    pool('cable', fromGeo(V.cableCar(), ['paintRed']), 14, { tint: true }); pool('truck', fromGeo(V.boxTruck(), ['truck']), 10, { tint: true });
    pool('ramp', fromGeo(V.ramp(V.CABLE.H)), 8); pool('gate', fromGeo(V.gate()), 16); pool('barricade', fromGeo(V.barricade()), 20); pool('chevR', fromGeo(V.chevron(1)), 40); pool('chevL', fromGeo(V.chevron(-1)), 40); pool('grind', fromGeo(V.grindRail()), 10);
    this.windA = uniform(0); { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }); m.colorNode = vec3(1, .98, .94); m.opacityNode = this.windA.mul(sin(uv().x.mul(3.14159)).pow(.8)).mul(positionLocal.z.abs().mul(2).oneMinus().clamp(0, 1)); pool('streak', [{ geometry: new THREE.BoxGeometry(.011, .011, 1, 1, 1, 6), material: m }], hi ? 60 : 40, { shadow: false, receive: false }); }
    pool('post', fromGeo(V.delineator()), hi ? 230 : 170, { shadow: hi });
    pool('spark', [{ geometry: new THREE.BoxGeometry(.012, .012, .13), material: new THREE.MeshStandardNodeMaterial({ color: 0xffa030, emissive: 0xffb040, emissiveIntensity: 7 }) }], 26, { shadow: false, receive: false });
    for (const t of ['sedan', 'suv', 'hatch']) pool(t, fromGeo(makeCar(t, hi).parts, ['carpaint']), 52, { tint: true });
    // greenery
    const leaf = canvasTex(256, 256, (c, w) => { c.clearRect(0, 0, w, w); const r = rng(5); for (let i = 0; i < 26; i++) { const x = 40 + r() * 176, y = 40 + r() * 176, l = 30 + r() * 22; c.save(); c.translate(x, y); c.rotate(r() * 6.3); const g = c.createLinearGradient(0, -l, 0, l), h = 84 + r() * 26, k = 22 + r() * 16; g.addColorStop(0, `hsl(${h},46%,${k + 9}%)`); g.addColorStop(1, `hsl(${h},50%,${k - 5}%)`); c.fillStyle = g; c.beginPath(); c.moveTo(0, -l); c.quadraticCurveTo(l * .62, 0, 0, l); c.quadraticCurveTo(-l * .62, 0, 0, -l); c.fill(); c.strokeStyle = `hsla(${h},40%,${k + 22}%,.7)`; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, -l * .9); c.lineTo(0, l * .9); c.stroke(); c.restore(); } });
    const lm = foliage({ map: leaf, alphaTest: .45 }, { sway: .02, bright: 1.35, vc: true }), core = new THREE.MeshStandardNodeMaterial({ color: 0x10190a, roughness: 1 }), q = hi ? 1 : .55, coreBox = (w, h, d) => new THREE.BoxGeometry(w * .9, h * .94, d * .86).translate(0, h * .47, 0);
    pool('hedge', [{ geometry: leafClump({ n: 420 * q, size: .27 / Math.sqrt(q), shape: boxShape(2, .85, .6), seed: 1 }), material: lm }, { geometry: coreBox(2, .85, .6), material: core }], hi ? 330 : 230, { shadow: hi });
    pool('bush', [{ geometry: leafClump({ n: 330 * q, size: .3 / Math.sqrt(q), shape: domeShape(.62, .95), seed: 2 }), material: lm }, { geometry: new THREE.SphereGeometry(1, 10, 6, 0, 6.3, 0, 1.6).scale(.5, .8, .5), material: core }], 150, { shadow: hi });
    pool('ivy', [{ geometry: leafClump({ n: 520 * q, size: .3 / Math.sqrt(q), shape: creeperShape(2.6, 5.5), seed: 3 }), material: lm }], 30, { shadow: false });
    // scanned props
    const fromGltf = (root, conv) => { const out = [], inv = M4(); root.updateWorldMatrix(true, true); root.traverse(o => { if (o.isMesh) { const m = o.material; m.envMapIntensity = 1; out.push({ geometry: o.geometry, material: conv ? conv(o) : m, local: o.matrixWorld.clone() }); } }); return out; };
    const prop = (k, name, max, o = {}, conv) => pool(k, fromGltf(props.getObjectByName(name), conv), max, o);
    const leafy = (tint, bright) => o => { const m = o.material; m.side = THREE.DoubleSide; m.transparent = false; m.alphaTest = .4; m.depthWrite = true; if (tint) m.color.multiply(new THREE.Color(tint)).multiplyScalar(bright ?? 1); return m; };
    prop('barrier', 'concrete_road_barrier', 20); prop('hydrant', 'fire_hydrant', 14); prop('lamp', 'street_lamp_01', 40); prop('trash', 'metal_trash_can', 14); prop('bag', 'trashbag', 24);
    prop('planterA', 'planter_box_01', 30); prop('planterB', 'planter_box_03', 30); prop('shrubA', 'shrub_02', hi ? 26 : 5, { shadow: hi }, leafy(0xffffff, 1.15)); prop('shrubB', 'shrub_03', hi ? 60 : 8, { shadow: false }, leafy(0xffffff, 1.2));
    prop('manhole', 'water_manhole_cover', 14, { shadow: false }); prop('bench', 'painted_wooden_bench', 14); prop('crate', 'wooden_crate_02', 16); prop('box', 'cardboard_box_01', 24); prop('covered', 'covered_car', 8, { tint: true }, o => { const m = o.material; const n = new THREE.MeshStandardNodeMaterial({ map: m.map, normalMap: m.normalMap, roughness: .85 }); n.colorNode = texture(m.map).rgb.dot(vec3(.33)).mul(9).clamp(0, 1).mul(.8); return n; }); prop('utility', 'utility_box_02', 12);
    prop('cart', 'CoffeeCart_01', 6); prop('pot', 'potted_plant_02', hi ? 40 : 18, {}, leafy()); prop('table', 'outdoor_table_chair_set_01', hi ? 14 : 6);
    for (const k of ['tree_a', 'tree_b', 'tree_c']) pool(k, fromGltf(trees.getObjectByName(k), o => o.name.includes('leaf') || o.material.alphaTest > 0 ? (hi || thin(o.geometry, .45), foliage(o.material, { bright: 1.25, tint: k === 'tree_c' ? 0xf2e6a0 : 0xdfeec0 })) : o.material), 100);
    this.makeFlowers(pool); this.makeCoins(pool); this.makeBirds(pool); this.makeVista();
    for (const k in this.pools) this.pools[k].name = k;
  }
  // Hydrangea heads: petals scattered on a dome over a leafy base. Colour is per instance.
  makeFlowers(pool) {
    const petal = canvasTex(128, 128, (c, w) => { c.clearRect(0, 0, w, w); for (let k = 0; k < 4; k++) { c.save(); c.translate(64, 64); c.rotate(k * Math.PI / 2 + .3); const g = c.createRadialGradient(0, 0, 4, 0, -30, 40); g.addColorStop(0, '#e8f0c0'); g.addColorStop(.35, '#ffffff'); g.addColorStop(1, '#d8d8e8'); c.fillStyle = g; c.beginPath(); c.ellipse(0, -30, 25, 31, 0, 0, 7); c.fill(); c.restore(); } });
    const r = rng(9), g = new THREE.PlaneGeometry(1, 1), geos = { p: [], n: [], u: [], i: [], c: [] }, q = new THREE.Quaternion(), n = new THREE.Vector3(), a = new THREE.Vector3(), N = this.hi ? 46 : 26;
    for (let h = 0; h < 5; h++) { const hx = (r() - .5) * .75, hz = (r() - .5) * .5, hy = .42 + r() * .22, R = .13 + r() * .05; for (let k = 0; k < N; k++) { const t = Math.acos(1 - 1.55 * (k + .5) / N), f = k * 2.4; n.set(Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f)); q.setFromUnitVectors(a.set(0, 0, 1), n); const s = .085 + r() * .025, o = geos.p.length / 3, sh = .62 + .38 * Math.max(0, n.y * .8 + .3); for (let j = 0; j < 4; j++) { a.fromBufferAttribute(g.attributes.position, j).multiplyScalar(s).applyQuaternion(q).addScaledVector(n, R); geos.p.push(a.x + hx, a.y + hy, a.z + hz); geos.n.push(n.x, n.y, n.z); geos.u.push(g.attributes.uv.getX(j), g.attributes.uv.getY(j)); geos.c.push(sh, sh, sh); } geos.i.push(o, o + 2, o + 1, o + 2, o + 3, o + 1); } }
    const ge = new THREE.BufferGeometry(); for (const [k, v, z] of [['position', 'p', 3], ['normal', 'n', 3], ['uv', 'u', 2], ['color', 'c', 3]]) ge.setAttribute(k, new THREE.Float32BufferAttribute(geos[v], z)); ge.setIndex(geos.i);
    const m = new THREE.MeshStandardNodeMaterial({ map: petal, alphaTest: .5, side: THREE.DoubleSide, roughness: .8, vertexColors: true });
    pool('flower', [{ geometry: ge, material: m }], this.hi ? 760 : 460, { tint: true, shadow: this.hi });
  }
  makeCoins(pool) {
    const face = canvasTex(256, 256, (c, w) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, w); c.lineWidth = 16; c.strokeStyle = '#d8d8d8'; c.beginPath(); c.arc(128, 128, 104, 0, 7); c.stroke(); c.fillStyle = '#e8e8e8'; c.beginPath(); c.moveTo(66, 172); c.quadraticCurveTo(128, 60, 190, 172); c.lineTo(174, 172); c.quadraticCurveTo(128, 96, 82, 172); c.fill(); c.fillRect(56, 172, 144, 14); }, false);
    const m = new THREE.MeshStandardNodeMaterial({ color: 0xffc23a, metalness: 1, roughness: .22, bumpMap: face, bumpScale: 6, emissive: 0x7a4300, emissiveIntensity: .55, envMapIntensity: 1.8 });
    const a = time.mul(3.4), p = positionLocal, n = normalLocal, c = cos(a), s = sin(a), ro = v => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s)));
    const g = V.wedgeCoin(); pool('coin', [{ geometry: g, material: m }], 260); m.positionNode = p; // spin is applied on the instance matrix so normals stay right
    const glow = (k, hex, geo) => { const mm = new THREE.MeshStandardNodeMaterial({ color: hex, emissive: hex, emissiveIntensity: .9, metalness: .3, roughness: .25 }); pool(k, [{ geometry: geo, material: mm }], 4); };
    const g1 = new THREE.TorusGeometry(.3, .11, 14, 28, Math.PI).translate(0, .05, 0), g2 = new THREE.OctahedronGeometry(.42, 0), g3 = new THREE.CapsuleGeometry(.2, .35, 6, 16), g4 = new THREE.IcosahedronGeometry(.4, 1);
    glow('p_magnet', 0xff3a2a, g1); glow('p_double', 0xffb400, g2); glow('p_boots', 0x25d366, g3); glow('p_shield', 0x2aa8ff, g4);
  }
  makeBirds(pool) {
    const g = new THREE.BufferGeometry(), p = [], w = [], col = [], t = (a, b, c, k, f) => { p.push(...a, ...b, ...c); w.push(...f); col.push(...k, ...k, ...k); }, G = [.42, .45, .5], D = [.2, .21, .25], W = [.85, .85, .88];
    const b = [[0, .03, -.2], [.05, 0, 0], [0, .06, 0], [-.05, 0, 0], [0, -.04, 0], [0, 0, .19]]; for (const [i, j] of [[1, 2], [2, 3], [3, 4], [4, 1]]) { t(b[0], b[j], b[i], D, [0, 0, 0]); t(b[5], b[i], b[j], G, [0, 0, 0]); }
    for (const s of [-1, 1]) { t([0, .03, -.08], [s * .2, .03, -.05], [0, .03, .08], G, [0, .5, 0]); t([s * .2, .03, -.05], [s * .2, .03, .06], [0, .03, .08], W, [.5, .5, 0]); t([s * .2, .03, -.05], [s * .36, .03, .07], [s * .2, .03, .06], D, [.5, 1, .5]); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('flap', new THREE.Float32BufferAttribute(w, 1)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .8 }); this.fly = uniform(0);
    const f = attribute('flap'), an = sin(time.mul(26).add(float(instanceIndex).mul(1.3))).mul(this.fly); m.positionNode = positionLocal.add(vec3(positionLocal.x.mul(this.fly.oneMinus().mul(-.72)).mul(f.min(1)), f.mul(an).mul(.26), 0));
    pool('bird', [{ geometry: g, material: m }], 18); this.flock = null;
  }
  // Bay, far hills, bridge and skyline follow the camera so every crest opens onto the water.
  makeVista() {
    const v = this.vista = new THREE.Group(); this.scene.add(v); const haze = new THREE.Color(0xb9cbdc);
    const water = new THREE.MeshStandardNodeMaterial({ color: 0x2c5a78, roughness: .22, metalness: .1, fog: false }), sea = new THREE.Mesh(new THREE.PlaneGeometry(5200, 1500).rotateX(-Math.PI / 2), water); sea.position.set(0, -62, -1400); v.add(sea);
    water.colorNode = mix(color(0x2f617f), color(0xa9c2d4), uv().y.pow(.6));
    const ridge = (z, h, c, seed, w) => { const r = rng(seed), n = 90, s = new THREE.Shape(); s.moveTo(-w, -80); const ph = [r() * 9, r() * 9, r() * 9]; for (let i = 0; i <= n; i++) { const x = -w + 2 * w * i / n; s.lineTo(x, -58 + h * (.45 + .3 * Math.sin(x * .0021 + ph[0]) + .17 * Math.sin(x * .0063 + ph[1]) + .06 * Math.sin(x * .021 + ph[2]))); } s.lineTo(w, -80); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicNodeMaterial({ color: c, fog: false })); m.position.z = z; v.add(m); };
    ridge(-2050, 260, 0x94adc4, 3, 2600); ridge(-1850, 150, 0x7f9bb2, 8, 2400);
    const g = new Geo(), B = 0xb05a44; for (const x of [-420, 300]) { for (const s of [-9, 9]) g.box('b', x, -62, s, 9, 190, 7); for (const y of [30, 66, 100]) g.box('b', x, y, 0, 8, 7, 18); } g.box('b', -60, 4, 0, 2600, 5, 16);
    const cable = (x0, x1, y0, y1, sag) => { let px, py; for (let i = 0; i <= 28; i++) { const t = i / 28, x = lerp(x0, x1, t), y = lerp(y0, y1, t) - sag * 4 * t * (1 - t); if (i) { const L = Math.hypot(x - px, y - py); g.push(M4().makeRotationZ(Math.atan2(y - py, x - px)).setPosition((x + px) / 2, (y + py) / 2, 0)); g.box('b', 0, -1, 0, L, 2, 2); g.pop(); g.box('b', x, 6, 0, .7, Math.max(0, y - 6), .7); } px = x; py = y; } }; cable(-420, 300, 126, 126, 108); cable(-1100, -420, 8, 126, 20); cable(300, 980, 126, 8, 20);
    const br = new THREE.Mesh(g.build().b, new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(B).lerp(haze, .42), fog: false })); br.position.set(150, 0, -1500); br.rotation.y = .18; v.add(br);
    const r = rng(77), city = new Geo(); for (let i = 0; i < 170; i++) { const x = (r() - .5) * 1700, z = -430 - r() * 520, h = 14 + r() * r() * (Math.abs(x) > 160 ? 95 : 26), w = 12 + r() * 18; city.box('c', x, -90, z, w, 62 + h, w, 'ub', [[.62 + r() * .3, .6 + r() * .26, .56 + r() * .26]]); }
    const cm = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: .9 }); { const w = uv().mul(vec3(.42, .3, 0).xy).fract(), k = w.x.step(.45).mul(w.y.step(.5)); cm.colorNode = attribute('color').mul(mix(float(1), float(.55), k)); } v.add(new THREE.Mesh(city.build().c, cm));
  }

  // ---------- streaming
  update(s) {
    const reach = this.hi ? CFG.view.hi : CFG.view.lo, P0 = this.path, k = P0.index(Math.max(0, s)); for (let i = k - 1; i < k + 6; i++) { if (i >= 0 && P0.block(i).s0 > s + reach) break; if (i >= -1 && !this.chunks.has(i)) { this.build(i); if (this.chunks.size > 3) break; } }
    for (const [i, c] of this.chunks) if (i < k - 1) { c.dispose(); this.chunks.delete(i); }
    this.path.point(0, s, this.vista.position, this.vy = this.vy === undefined ? this.path.h(s) : lerp(this.vy, this.path.h(s), .004)); this.updateBirds(s);
  }
  flush(s) { for (const k in this.pools) this.pools[k].flush(s); }
  reset(path) { if (this.flock) this.killFlock(); for (const c of this.chunks.values()) c.dispose(); this.chunks.clear(); while (this.entities.length) this.drop(this.entities[0]); this.path = path; this.vy = undefined; this.flock = null; for (let i = 0; i < 6; i++) this.update(0); }
  build(k) {
    const { path, M, pools, hi } = this, blk = k < 0 ? { s0: -60, len: 60, type: 'back' } : path.block(k), B = blk.len, s0 = blk.s0, lomb = blk.type === 'lombard', back = k < 0, pt = (x, s, y) => { path.point(x, s, P, y); return [P.x, P.y, P.z]; }, r = rng(path.seed * 31 + k * 7919), used = [], meshes = [], X = CFG.crossing, RH = CFG.roadHalf, WO = CFG.walkOuter, H = s => path.h(s);
    const put = (p, m, c, raw) => { const i = pools[p].add(raw === undefined ? path.bend(m) : (m.s = raw, m), c); used.push([p, i]); return i; };
    const strip = (matl, xs, a, b, step, y, cols, uvx) => { const p = [], n = [], u = [], c = [], ix = [], rows = Math.max(1, Math.round((b - a) / step)); for (let j = 0; j <= rows; j++) { const s = a + (b - a) * j / rows, g = path.slope(s), l = Math.hypot(1, g), th = path.heading(s); xs.forEach((x, i) => { p.push(...pt(x, s, H(s) + (Array.isArray(y) ? y[i] : y))); n.push(-Math.sin(th) * g / l, 1 / l, Math.cos(th) * g / l); u.push(uvx ? uvx[i] : x, s - s0); const q = cols ? cols[i] : 1; c.push(q, q, q); }); } const w = xs.length; for (let j = 0; j < rows; j++) for (let i = 0; i < w - 1; i++) { const o = j * w + i; ix.push(o, o + 1, o + w + 1, o, o + w + 1, o + w); } const g = new THREE.BufferGeometry(); for (const [nm, d, z] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', c, 3]]) g.setAttribute(nm, new THREE.Float32BufferAttribute(d, z)); g.setIndex(ix); const m = new THREE.Mesh(g, matl); m.receiveShadow = true; this.scene.add(m); meshes.push(m); return m; };
    // carriageway (crowned, dirtier at the gutters), kerbs, pavements, cross street
    const C7 = [-RH, -5.6, -3.6, -1.2, 1.2, 3.6, 5.6, RH], C7Y = [-.022, -.002, .008, .028, .028, .008, -.002, -.022]; if (lomb) strip(M.pavers, C7, s0 + X, s0 + B, 1.5, C7Y, [.62, .85, .97, 1.05, 1.05, .97, .85, .62]);
    strip(M.asphalt, [-RH, -5.6, -3.6, -1.2, 1.2, 3.6, 5.6, RH], s0, lomb ? s0 + X : s0 + B, 2, [-.03, -.01, .0, .02, .02, .0, -.01, -.03], [.55, .8, .95, 1.03, 1.03, .95, .8, .55]);
    for (const d of [-1, 1]) {
      const o = d > 0 ? x => x : x => -x, xs = [RH - .02, RH, RH + .16, RH + .17, 8.4, WO + .3], ys = [-.06, .15, .155, .15, .16, .17], cs = [.55, .9, 1.05, .8, .95, .72], uvx = [0, .2, .36, .4, 2.6, 4.8];
      if (lomb) { const kx = [RH - .02, RH, RH + .34, RH + .35], ky = [-.06, .24, .25, -.1], kc = [.6, 1.05, 1.1, .7]; strip(M.concrete, d > 0 ? kx : kx.map(o).reverse(), s0 + X, s0 + B, 1.5, d > 0 ? ky : [...ky].reverse(), d > 0 ? kc : [...kc].reverse()); }
      else strip(M.sidewalk, d > 0 ? xs : xs.map(o).reverse(), s0 + X, s0 + B, 2, d > 0 ? ys : [...ys].reverse(), d > 0 ? cs : [...cs].reverse(), d > 0 ? uvx : [...uvx].reverse());
      strip(M.asphalt, d > 0 ? [RH, 70] : [-70, -RH], s0, s0 + X, 8, -.03, null);
      if (lomb) continue; const cg = new Geo(); { const q = pt(d * (RH + 2.15), s0 + X); cg.box('sidewalk', q[0], H(s0 + X) - .1, q[2] - .05, 4.3, .25, .1); } const cm = new THREE.Mesh(cg.build().sidewalk, M.sidewalk); this.scene.add(cm); meshes.push(cm);
    }
    // brick crossing inlay + paint + cable-car rails, one mesh each
    strip(M.pavers, [-RH, -5.6, -3.6, -1.2, 1.2, 3.6, 5.6, RH], s0 + 4.2, s0 + 11.8, 4, [-.022, -.002, .008, .028, .028, .008, -.002, -.022]);
    const deco = {}; const ribbon = (key, x0, x1, a, b, c, y = .032) => { const D = deco[key] ??= { p: [], n: [], u: [], c: [], i: [] }, n = Math.max(1, Math.ceil((b - a) / 1.5)); for (let j = 0; j <= n; j++) { const s = a + (b - a) * j / n, cr = x => .02 * Math.max(0, 1 - Math.abs(x) / 6); for (const x of [x0, x1]) { D.p.push(...pt(x, s, H(s) + y + cr(x) - .012)); D.n.push(0, 1, 0); D.u.push(x, s); D.c.push(...c); } if (j) { const o = D.p.length / 3 - 4; D.i.push(o, o + 1, o + 3, o, o + 3, o + 2); } } };
    const WH = [.86, .85, .8], YE = [.92, .62, .12]; for (const x of [-1.2, 1.2]) for (let s = s0 + X + 2; s < s0 + B - 6; s += 5) ribbon('paint', x - .06, x + .06, s, s + (lomb ? 1.5 : 2.2), WH);
    for (const x of [-3.75, 3.75]) ribbon('paint', x - .055, x + .055, s0 + X + 1, s0 + B - 3, WH); for (let x = -RH + .4; x < RH - .3; x += .95) { ribbon('paint', x, x + .5, s0 + 1, s0 + 3.4, WH); ribbon('paint', x, x + .5, s0 + 12.6, s0 + 15, WH); } ribbon('paint', -RH + .3, RH - .3, s0 + B - 1.7, s0 + B - 1.25, WH);
    // cross joints: concrete seams on the street, pale stone bands on the brick. They give the ground its rush.
    if (lomb) for (let q = s0 + X + 5; q < s0 + B - 2; q += 5) ribbon('paint', -RH + .05, RH - .05, q, q + .2, [.6, .54, .47], .026); else for (let q = s0 + X + 3; q < s0 + B - 2; q += 5) ribbon('seam', -RH + .1, RH - .1, q, q + .07, [.13, .13, .135], .024);
    if (!lomb) for (const L of [-CFG.lane, 0, CFG.lane]) { for (const x of [-.72, .72]) ribbon('rail', L + x - .026, L + x + .026, s0, s0 + B, [.8, .78, .75], .034); ribbon('rail', L - .02, L + .02, s0, s0 + B, [.3, .3, .3], .034); }
    if (hi || r() < .5) for (const d of [-1, 1]) if (!lomb && r() < .5) { const a = s0 + X + 10 + r() * 50; ribbon('paint', d * 6.02 - .1, d * 6.02 + .02, a, a + 9, [.75, .1, .06], .19); }
    for (const [key, D] of Object.entries(deco)) { const g = new THREE.BufferGeometry(); for (const [nm, q, z] of [['position', 'p', 3], ['normal', 'n', 3], ['uv', 'u', 2], ['color', 'c', 3]]) g.setAttribute(nm, new THREE.Float32BufferAttribute(D[q], z)); g.setIndex(D.i); const m = new THREE.Mesh(g, M[key]); m.receiveShadow = true; m.renderOrder = 1; this.scene.add(m); meshes.push(m); }
    // houses
    const recent = []; const house = (x, y, z, ry, maxW) => { let i = 0; for (let t = 0; t < 14; t++) { i = r() * this.buildings.length | 0; if (!recent.includes(i) && this.buildings[i].width <= maxW) break; if (t === 13) return 0; } recent.push(i); if (recent.length > 5) recent.shift(); const b = this.buildings[i]; return { b, i, put: (xx, yy, zz) => put('b' + i, mat(xx, yy, zz, ry), C.set(pick(r, PALETTE[b.mat] ?? PALETTE.stucco)).clone()) }; };
    for (const d of [-1, 1]) {
      let s = lomb ? 1e9 : s0 + X + .6; while (s < s0 + B - .5) { const h = house(0, 0, 0, d < 0 ? Math.PI / 2 : -Math.PI / 2, s0 + B - .3 - s); if (!h) { // pocket garden in the gap that is left
          const g = s0 + B - s; if (g > 1.2) for (let q = .6; q < g; q += 1) { put('shrubA', mat(d * (11.4 + r()), H(s + q) + .1, -(s + q), r() * 6, .6 + r() * .3)); put('flower', mat(d * 10.6, H(s + q) + .1, -(s + q), r() * 6, 1.2), C.set(pick(r, FL)).clone()); } break; }
        const w0 = h.b.width, f = Math.min(1.7, Math.max(.62, 1 / Math.max(.3, 1 - path.curve(s + w0 / 2) * d * (WO + .5)))), w = w0 * f, m = s + w / 2, sag = f > 1.02 ? w0 * w0 / 8 * Math.abs(path.curve(m)) * f : 0; if (s + w > s0 + B + .5) break; h.put(d * (WO + .15 + sag), H(m) + .16, -m); this.dress(put, r, d, s, w, H, h.b); s += w + .06; }
      for (let j = 0, x = WO + 14.5; !back && !lomb && j < 2; j++) { const h = house(0, 0, 0, 0, 99); if (h) { x += h.b.width / 2; h.put(d * x, H(s0 + 1), -(s0 + X + 1.5)); x += h.b.width / 2 + .1; } }
      for (let j = 0; !lomb && j < 3; j++) put(pick(r, ['tree_a', 'tree_b']), mat(d * (15 + j * 9), H(s0), -(s0 + X - .6), r() * 6, .9 + r() * .3));
      if (lomb) continue;
      // street trees, lamps, parked cars
      for (let q = X + 4 + r() * 4; q < B - 3; q += 8.5 + r() * 4) { const a = s0 + q, t = r() < .12 ? 'tree_c' : r() < .5 ? 'tree_a' : 'tree_b'; put(t, mat(d * 7.35, H(a) + .1, -a, r() * 6, 1.05 + r() * .4)); if (r() < .6) put('flower', mat(d * 7.35, H(a) + .06, -a + .35, r() * 6, .8), C.set(pick(r, FL)).clone()); }
      for (let q = X + 1.5 + (d > 0 ? 17 : 0); q < B; q += 34) put('lamp', mat(d * 6.55, H(s0 + q) + .14, -(s0 + q), d > 0 ? Math.PI : 0, 1.25));
      if (k >= 0) for (let q = X + 7 + r() * 5; q < B - 5; q += 5.6 + (r() < .35 ? 6 + r() * 8 : r() * .9)) { const a = s0 + q; const cv = r() < .06, yaw = (d > 0 ? Math.PI : 0) + (r() - .5) * .04; put(cv ? 'covered' : pick(r, ['sedan', 'sedan', 'suv', 'hatch']), mat(d * 5.0, H(a) - .01, -a, yaw, 1, Math.cos(yaw) * Math.atan(path.slope(a))), C.set(pick(r, cv ? CARS : CAR_COLORS)).clone()); }
      for (let q = X + 3; q < B - 2; q += 5.5) put('post', mat(d * 6.3, H(s0 + q) + .15, -(s0 + q)));
      if (r() < .8) { const a = s0 + X + 1.2; put('hydrant', mat(d * 6.6, H(a) + .15, -a, r() * 6)); }
    }
    if (lomb) this.garden(blk, k, put, r, H);
    this.terrain(blk, k, meshes, lomb);
    for (let j = 0; !lomb && j < 2; j++) { const a = s0 + 20 + r() * (B - 24); put('manhole', mat((r() - .5) * 2 + pick(r, [-1.2, 1.2]), H(a) + .0, -a, r() * 6, 1, Math.atan(path.slope(a)))); }
    // overhead wires on poles
    const wg = new Geo(); const wire = (a, b, sag) => { let p0; for (let i = 0; i <= 8; i++) { const t = i / 8, p = [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]; if (p0) { const w = .013; wg.quad('w', [p0[0], p0[1] - w, p0[2]], [p[0], p[1] - w, p[2]], [p[0], p[1] + w, p[2]], [p0[0], p0[1] + w, p0[2]]); wg.quad('w', [p0[0] - w, p0[1], p0[2]], [p[0] - w, p[1], p[2]], [p[0] + w, p[1], p[2]], [p0[0] + w, p0[1], p0[2]]); } p0 = p; } };
    let last = null, lastR = null; for (let q = lomb ? 1e9 : X + 1; q <= B + X + 1; q += B / 3) { const a = s0 + q, y = H(a); if (q < B) for (const d of [-1, 1]) { const q = pt(d * 6.75, a); wg.cyl('darkwood', q[0], y, q[2], .13, 8.4, 8, 'y', .55, .1); } const L = pt(-6.75, a, y + 7.9), R = pt(6.75, a, y + 7.9); if (q < B) { wire(L, R, .35); wire([L[0], L[1] - .5, L[2]], [R[0], R[1] - .5, R[2]], .45); } if (last) for (const o of [0, .35, .7]) { wire([last[0] + o * .3, last[1] - o, last[2]], [L[0] + o * .3, L[1] - o, L[2]], .5); wire([lastR[0] - o * .3, lastR[1] - o, lastR[2]], [R[0] - o * .3, R[1] - o, R[2]], .5); } last = L; lastR = R; }
    const wb = wg.build(); for (const [key, g] of Object.entries(wb)) { const m = new THREE.Mesh(g, key === 'w' ? this.wireMat ??= (() => { const w = M.wire.clone(); w.side = THREE.DoubleSide; return w; })() : M[key]); m.castShadow = key !== 'w'; this.scene.add(m); meshes.push(m); }
    this.chunks.set(k, { dispose: () => { for (const [p, i] of used) pools[p].remove(i); for (const m of meshes) { this.scene.remove(m); m.geometry.dispose(); } } });
  }
  // Lombard Street garden: clipped hedges and hydrangeas follow the kerb, trees and houses stand on the slope between bends
  garden(b, k, put, r, H) {
    const path = this.path, a = b.s0 + CFG.crossing + 1, e = b.s0 + b.len - 1, hi = this.hi, step = hi ? 2.05 : 2.6; const clear = (x, z, min) => { let best = 1e9, bs = 0; for (let s = b.s0 - 14; s < b.s0 + b.len + 14; s += 2.5) { path.point(0, s, S); const q = (S.x - x) ** 2 + (S.z - z) ** 2; if (q < best) { best = q; bs = s; } } return best > min * min ? bs : null; };
    for (const d of [-1, 1]) { let c = pick(r, FL); for (let s = a; s < e; s += step) { const f = 1 - path.curve(s) * d * 7; if (f < .5 && r() > f * 1.6) continue; if (r() < .1) c = pick(r, FL);
      put('hedge', mat(d * 7.0, H(s) + .02, -s, Math.PI / 2, [step / 2, .62, .85])); if (r() < .86) put('flower', mat(d * (7.75 + r() * .3), H(s) + .12, -s, r() * 6, 1.15 + r() * .35), C.set(c).clone()); if (r() < (hi ? .75 : .3)) put('flower', mat(d * (8.7 + r() * .6), H(s + 1) + .1, -s - 1, r() * 6, 1.3 + r() * .4), C.set(r() < .6 ? c : pick(r, FL)).clone()); }
      for (let s = a + 2; s < e - 1; s += 4.4) put('post', mat(d * 6.28, H(s) + .24, -s, 0, 1));
      for (let s = a + 6 + r() * 10; s < e - 4; s += 24 + r() * 6) put('lamp', mat(d * 6.75, H(s) + .1, -s, d > 0 ? Math.PI : 0, 1.15));
      // chevrons on the outside of every hairpin
      for (let s = a; s < e; s += 5) { const q = path.curve(s); if (Math.abs(q) > .05 && Math.sign(q) === -d) put(q > 0 ? 'chevR' : 'chevL', mat(d * 7.0, H(s) + .45, -s, d > 0 ? -.5 : .5)); } }
    let x0 = 1e9, x1 = -1e9; for (let i = 0; i <= b.len; i += 3) { x0 = Math.min(x0, b.x[i]); x1 = Math.max(x1, b.x[i]); } const z0 = b.z[CFG.crossing], z1 = b.z[b.len];
    // planting on the slopes: trees, then drifts of one flower colour with a bush at the heart
    const tint = () => C.set(pick(r, FL)).clone(), spot = min => { for (let t = 0; t < 7; t++) { const x = lerp(x0 - 11, x1 + 11, r()), z = lerp(z0, z1, r()), s = clear(x, z, min); if (s !== null) return [x, z, s]; } };
    for (let i = 0, n = hi ? 34 : 20; i < n; i++) { const q = spot(9.6); if (q) put(pick(r, ['tree_a', 'tree_b', 'tree_a', 'tree_b', 'tree_c']), mat(q[0], this.landY(b, q[0], q[1]) - .15, q[1], r() * 6, .85 + r() * .6), undefined, q[2]); }
    for (let i = 0, n = hi ? 34 : 17; i < n; i++) { const q = spot(9.2); if (!q) continue; const y = this.landY(b, q[0], q[1]) - .08, c = tint(); put('bush', mat(q[0], y, q[1], r() * 6, 1.1 + r() * .9), undefined, q[2]); for (let j = 0, m = hi ? 6 : 4; j < m; j++) { const t = j / m * 6.28 + r(), R = 1.1 + r() * .8, x = q[0] + Math.cos(t) * R, z = q[1] + Math.sin(t) * R; put('flower', mat(x, this.landY(b, x, z) - .06, z, r() * 6, 1.4 + r() * .7), c, q[2]); } }
    for (const d of [-1, 1]) { let z = z0 - 2; while (z > z1 + 5) { let i = r() * this.buildings.length | 0; if (this.buildings[i].kind === 'tower') i = i ? i - 1 : 1; const h = this.buildings[i], w = h.width; z -= w / 2; const x = (d < 0 ? x0 : x1) + d * (19 + r() * 3), s = clear(x, z, 16); if (s !== null) put('b' + i, mat(x, this.landY(b, x, z) + .3, z, -d * Math.PI / 2), C.set(pick(r, PALETTE[h.mat] ?? PALETTE.stucco)).clone(), s); z -= w / 2 + .3 + (r() < .25 ? 3 : 0); } }
  }
  // hillside height: blend of the nearest stretches of road, so terraces meet every bend
  landY(b, x, z, info) { const path = this.path; let w = 0, y = 0, best = 1e9, bs = 0; for (let s = b.s0 - 24; s <= b.s0 + b.len + 24; s += 3) { path.point(0, s, S); const q = (S.x - x) ** 2 + (S.z - z) ** 2, k = 1 / (q * q + 1); w += k; y += k * path.h(s); if (q < best) { best = q; bs = s; } } if (info) { info.d = Math.sqrt(best); info.s = bs; } return y / w; }
  terrain(b, k, meshes, lomb) {
    if (k < 0) return; let x0 = 1e9, x1 = -1e9; for (let i = 0; i <= b.len; i += 3) { x0 = Math.min(x0, b.x[i]); x1 = Math.max(x1, b.x[i]); } const W = lomb ? 48 : 40, G = this.hi ? 2.6 : 3.4, z0 = b.z[0] + 4, z1 = b.z[b.len] - 4; x0 -= W; x1 += W; const nx = Math.ceil((x1 - x0) / G), nz = Math.ceil((z0 - z1) / G), p = [], u = [], c = [], own = [], ix = [], f = {}, r = rng(k * 7 + 3), sink = lomb ? .55 : .9, d0 = lomb ? 6.8 : 11.5;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * G, z = z0 - j * G, y = this.landY(b, x, z, f), inX = f.s - b.s0 < CFG.crossing + 2; const t = Math.min(1, Math.max(0, (f.d - d0) / 3.2)); p.push(x, y - (inX ? .7 : sink * (1 - t) - (lomb ? .06 : 0)), z); u.push(x, z); const q = .82 + r() * .3; c.push(q, q, q); own.push(f.s >= b.s0 - 1.6 && f.s < b.s0 + b.len + 1.6); }
    const w = nx + 1; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const o = j * w + i; if (own[o] || own[o + 1] || own[o + w] || own[o + w + 1]) ix.push(o, o + 1, o + w + 1, o, o + w + 1, o + w); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, this.M.grass); m.receiveShadow = true; this.scene.add(m); meshes.push(m);
  }
  dress(put, r, d, s, w, H, b) { // things in front of a house
    const x = 9.85, at = u => s + w * u, n = r();
    if (b.kind.includes('shop')) { for (const u of [.2, .75]) { put('table', mat(d * 9.2, H(at(u)) + .16, -at(u), r() * 6, .95)); } if (r() < .5) put('cart', mat(d * 7.9, H(at(.5)) + .16, -at(.5), d * Math.PI / 2)); put('pot', mat(d * 10, H(at(.05)) + .16, -at(.05), r() * 6, 1.2)); return; }
    if (r() < .22 && b.mat !== 'siding') put('ivy', mat(d * (WOX + .02), H(at(.5)) + .1, -at(r() < .5 ? .12 : .88), -d * Math.PI / 2, [1, .8 + r() * .5, 1]));
    if (r() < .5) { const u = at(.16); put('hedge', mat(d * 9.75, H(u) + .1, -u, Math.PI / 2, 1, 0, 0)); if (r() < .7) { const v = at(.16) + 2.05; if (w > 8.5) put('hedge', mat(d * 9.75, H(v) + .1, -v, Math.PI / 2)); } if (r() < .8) for (const k of [0, .9]) put('flower', mat(d * 9.15, H(u + k) + .1, -u - k, r() * 6, .95), C.set(pick(r, FL)).clone()); put('bush', mat(d * 9.95, H(at(.95)) + .1, -at(.95), r() * 6, .8 + r() * .5)); return this.kerb(put, r, d, at, H); }
    if (n < .55) { const c = pick(r, FL), m = 3 + (r() * 3 | 0); for (let i = 0; i < m; i++) { const u = at(.06 + i * .085 + (r() < .5 ? 0 : 0)); put('flower', mat(d * (x + r() * .35), H(u) + .12, -u, r() * 6, 1 + r() * .45), C.set(r() < .75 ? c : pick(r, FL)).clone()); if (i % 2 === 0) put('shrubB', mat(d * (x + .25), H(u) + .1, -u, r() * 6, 1.4 + r() * .6)); } }
    else if (n < .75) for (const u of [.08, .24]) { const p = r() < .5 ? 'planterA' : 'planterB', a = at(u); put(p, mat(d * 9.95, H(a) + .16, -a, Math.PI / 2, 1.15)); put('flower', mat(d * 9.95, H(a) + .42, -a, r() * 6, .85), C.set(pick(r, FL)).clone()); }
    else put('shrubA', mat(d * 10.1, H(at(.12)) + .08, -at(.12), d * Math.PI / 2, .5 + r() * .15));
    this.kerb(put, r, d, at, H);
  }
  kerb(put, r, d, at, H) {
    const q = r(), a = at(.93), y = H(a) + .16; if (q < .22) put('trash', mat(d * 7, y, -a, r() * 6)); else if (q < .4) { put('bag', mat(d * 6.9, y, -a, r() * 6, 1.2)); put('bag', mat(d * 7.2, y, -a - .5, r() * 6, 1)); put('box', mat(d * 7, y, -a + .55, r() * 6, 1.1)); } else if (q < .52) put('bench', mat(d * 7.1, y, -a, -d * Math.PI / 2)); else if (q < .62) put('utility', mat(d * 6.9, y, -a, -d * Math.PI / 2)); else if (q < .72) { put('crate', mat(d * 9.9, y, -a, .3)); put('crate', mat(d * 9.9, y + .47, -a, .1, .9)); }
  }

  // ---------- gameplay entities
  // kind: low (jump), gate (slide), solid (vehicle, can be stood on), ramp, coin, power
  add(kind, model, s, lane, o = {}) {
    const e = { kind, model, s, lane, x: lane * CFG.lane, len: .5, top: 0, v: 0, yaw: 0, y: 0, idx: -1, ...o }; e.pool = this.pools[model]; const y = this.path.h(s); this.matrix(e); e.idx = e.pool.add(e.m, e.color && C.set(e.color).clone()); this.entities.push(e); return e;
  }
  matrix(e) { const h = this.path, l = Math.max(1, e.len), a = h.h(e.s - l / 2), b = h.h(e.s + l / 2); e.m = mat(e.x, (e.len > 2 ? (a + b) / 2 : h.h(e.s)) + e.y, -e.s, e.yaw, e.scale ?? 1, Math.atan2(b - a, l) * Math.cos(e.yaw), 0); h.bend(e.m); }
  move(e) { this.matrix(e); e.pool.set(e.idx, e.m); }
  drop(e) { e.pool.remove(e.idx); const i = this.entities.indexOf(e); if (i >= 0) { this.entities[i] = this.entities[this.entities.length - 1]; this.entities.pop(); } }

  // ---------- pigeons: loiter ahead of the runner, burst into the air on approach
  updateBirds(s) {
    const f = this.flock, r = Math.random; if (!f) { const at = s + 70 + r() * 90; this.flock = { s: at, t: -1, b: Array.from({ length: 14 }, () => { const x = (r() < .5 ? -1 : 1) * (6.6 + r() * 3), z = at + (r() - .5) * 7; return { x, s: z, y: this.path.h(z) + .22, yaw: r() * 6, vx: (r() - .5) * 5 - x * .25, vy: 3.5 + r() * 3, vs: 8 + r() * 9, i: this.pools.bird.add(this.path.bend(mat(x, this.path.h(z) + .22, -z, r() * 6, .95))) }; }) }; this.fly.value = 0; return; }
    if (f.t < 0) { if (f.s - s < 15) { f.t = performance.now(); f.last = f.t; } else if (s - f.s > 20) this.killFlock(); return; }
    const now = performance.now(), dt = Math.min(.05, (now - f.last) / 1000); f.last = now; this.fly.value = Math.min(1, this.fly.value + dt * 6);
    for (const b of f.b) { b.x += b.vx * dt; b.s += b.vs * dt; b.y += b.vy * dt; b.vy += dt * .4; this.pools.bird.set(b.i, this.path.bend(mat(b.x, b.y, -b.s, Math.atan2(b.vx, -b.vs), .95, -.35))); } if (now - f.t > 5000) this.killFlock();
  }
  killFlock() { for (const b of this.flock.b) this.pools.bird.remove(b.i); this.flock = null; }
}
const WOX = CFG.walkOuter + .15, FL = [0x7fa4ff, 0xe86ab0, 0xffffff, 0xb98cff, 0xff8fb0, 0xf2f0ff, 0xe23a4a, 0xffc9de], CARS = [0xffffff, 0xb9c4cc, 0x8fa8c4, 0xd8c8a8, 0xc48a7a, 0x9aa890, 0xe6e6e6];
