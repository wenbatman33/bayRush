// The skater: mocap riding layers, feet locked to a physical board by IK, flip tricks, simulated clothing.
import * as THREE from 'three/webgpu';
import { mix, smoothstep, attribute, float, mx_noise_float, normalLocal, positionLocal, texture, time, uniform, vec3, normalMap, uv } from 'three/tsl';
import { CFG, clamp, damp, lerp, rng, smooth } from '../config.js';
import { Garment } from './garment.js';
import { Hair } from './hair.js';
import { canvasTex } from '../world/materials.js';
import { fuse } from '../world/surfaces.js';
import { skateboard } from '../world/vehicles.js';
const V = () => new THREE.Vector3(), t0 = V(), t1 = V(), m0 = new THREE.Matrix4(), q0 = new THREE.Quaternion();
const Y = new THREE.Vector3(0, 1, 0), XA = new THREE.Vector3(1, 0, 0), ZA = new THREE.Vector3(0, 0, 1), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), va = V(), vb = V(), vc = V(), vt = V(), vk = V();
const DECK = .118, BOLT = .235; // height of the grip tape and distance of each foot from the board's centre
export const TRICKS = [['OLLIE', 60], ['KICKFLIP', 180], ['HEELFLIP', 180], ['SHOVE-IT', 150], ['360 FLIP', 320], ['INDY GRAB', 420], ['MELON GRAB', 420]];
// Damped spring: everything soft on the body (hips, shoulders, arms) runs on these, so motion overshoots and settles.
class Spring { constructor(hz, z) { this.w = hz * 2 * Math.PI; this.z = z; this.x = this.v = 0; } to(t, dt) { const n = dt > .012 ? 2 : 1, h = dt / n; for (let i = 0; i < n; i++) { this.v += (this.w * this.w * (t - this.x) - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; } return this.x; } reset() { this.x = this.v = 0; } }
// piecewise-smooth curve through [t, value] keys
const keys = (K, t) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const u = (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); return lerp(K[i - 1][1], K[i][1], u * u * (3 - 2 * u)); } return K[K.length - 1][1]; };
const TUCK = [[0, .17], [.05, .13], [.14, -.05], [.26, .06], [.45, .27], [.62, .25], [.82, .03], [.94, -.02], [1, .02]];      // how far the hips sit below standing height through an ollie
const POP = [[0, 0], [.05, .46], [.11, .62], [.24, .34], [.4, .02], [.55, -.08], [.72, -.03], [.9, .035], [1, 0]];           // board pitch: tail snap, level, nose dips, tail touches first

export class Player {
  constructor(gltf, M, scene, hi) {
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.lean = new THREE.Group(); this.root.add(this.lean); this.lean.add(this.body); this.body.rotation.y = Math.PI; scene.add(this.root);
    const model = this.model = gltf.scene; this.body.add(model); this.root.updateMatrixWorld(true);
    this.bones = {}; model.traverse(o => { if (o.isBone) this.bones[o.name.replace(/^Bip01_?/, '').replace(/[ _]/g, '') || 'Root'] = o; if (o.isSkinnedMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; } });
    this.gust = uniform(1); this.skin(model); this.body.rotation.y = 0; this.root.updateMatrixWorld(true);
    this.footRest = {}; for (const s of ['L', 'R']) { const f = this.bones[s + 'Foot'], t = this.bones[s + 'Toe0']; f.getWorldPosition(va); t.getWorldPosition(vb).sub(va); this.footRest[s] = { q: f.getWorldQuaternion(new THREE.Quaternion()), yaw: Math.atan2(vb.x, vb.z), h: va.y - .008 }; }
    this.outfit(M, scene, hi); this.body.rotation.y = Math.PI; // tailoring is done facing +Z
    this.board = new THREE.Group(); this.deck = new THREE.Group(); this.board.add(this.deck); const bd = fuse(skateboard()); for (const [k, g] of [['surf', bd.surf], ...bd.rest]) { const m = new THREE.Mesh(g, M[k]); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.deck.add(m); } this.board.scale.setScalar(1.12); this.lean.add(this.board);
    this.mixer = new THREE.AnimationMixer(model); this.act = {}; for (const c of gltf.animations) { const a = this.act[c.name] = this.mixer.clipAction(c); a.play(); a.weight = 0; a.enabled = true; }
    this.w = Object.fromEntries(Object.keys(this.act).map(k => [k, 0])); this.shift = V(); this.sp = { hip: new Spring(2.7, .42), twist: new Spring(2.1, .5), side: new Spring(1.9, .5), fold: new Spring(2.4, .55), armF: new Spring(2.3, .36), armB: new Spring(1.9, .33), yawB: new Spring(3, .6) }; this.hands(); this.reset();
  }
  // relaxed, slightly curled fingers instead of the flat bind pose
  hands() {
    this.curl = []; this.root.updateMatrixWorld(true); for (const s of ['L', 'R']) { const f = n => this.bones[s + 'Finger' + n], H = this.bones[s + 'Hand']; if (!f(1) || !f(4)) continue; const h = H.getWorldPosition(V()), i1 = f(1).getWorldPosition(V()), i4 = f(4).getWorldPosition(V()), d = V().addVectors(i1, i4).multiplyScalar(.5).sub(h).normalize(), ax = V().subVectors(i4, i1).normalize(), mid = V().copy(d).applyAxisAngle(ax, .6), sg = (Math.abs(h.x + mid.x) < Math.abs(h.x + d.x)) ? 1 : -1;
      for (const [k, b] of Object.entries(this.bones)) { const m = k.match(new RegExp('^' + s + 'Finger([1-4])([12]?)$')); if (!m) continue; const pq = b.parent.getWorldQuaternion(new THREE.Quaternion()), wq = b.getWorldQuaternion(new THREE.Quaternion()), a = sg * (m[2] === '' ? .3 : m[2] === '1' ? .5 : .35) * (1 + (+m[1] - 1) * .13); this.curl.push([b, pq.invert().multiply(new THREE.Quaternion().setFromAxisAngle(ax, a)).multiply(wq)]); } }
  }
  // T-shirt and jeans: ripple the surface along its normal where cloth hangs loose
  skin(model) {
    model.traverse(o => { if (!o.isSkinnedMesh) return; const s = o.material; o.updateMatrixWorld(true); const n = o.geometry.attributes.position.count, mask = new Float32Array(n), J = o.geometry.attributes.skinIndex, W = o.geometry.attributes.skinWeight, names = o.skeleton.bones.map(b => b.name.replace(/[ _]/g, ''));
      for (let i = 0; i < n; i++) { let k = 0; for (let j = 0; j < 4; j++) { const b = names[J.getComponent(i, j)] ?? '', w = W.getComponent(i, j); k += w * (/Spine1|Spine2/.test(b) ? .75 : /Spine$|Pelvis/.test(b) ? .8 : /UpperArm/.test(b) ? .55 : /Calf/.test(b) ? .6 : /Thigh/.test(b) ? .3 : 0); } o.getVertexPosition(i, t0).applyMatrix4(o.matrixWorld); if (Math.abs(t0.x) > .32 || t0.y > 1.42) k *= .25; if (t0.y < .1) k = 0; mask[i] = s.name === 'body' ? k : 0; }
      o.geometry.setAttribute('loose', new THREE.BufferAttribute(mask, 1));
      const m = new THREE.MeshStandardNodeMaterial({ map: s.map, normalMap: s.normalMap, roughness: s.name === 'head' ? .58 : .86, metalness: 0 }); m.name = s.name; if (m.map) m.map.anisotropy = 8;
      // displacement is authored in metres, the mesh may be stored in centimetres
      const unit = 1 / o.matrixWorld.getMaxScaleOnAxis() * 1; const L = attribute('loose'), p = positionLocal.mul(1 / unit), a = mx_noise_float(vec3(p.x.mul(9), p.y.mul(9).add(time.mul(7)), p.z.mul(9).sub(time.mul(5)))), b = mx_noise_float(vec3(p.x.mul(23).add(time.mul(9)), p.y.mul(17).add(time.mul(13)), p.z.mul(23)));
      m.positionNode = positionLocal.add(normalLocal.normalize().mul(a.mul(.021).add(b.mul(.008)).add(.009).mul(L).mul(this.gust).mul(unit))); o.material = m; });
  }
  // Oversized tee with a back print, wide trousers, loose hair. All simulated in the rider's heading frame.
  outfit(M, scene, hi) {
    const get = n => { let o; this.model.traverse(x => { if (x.isSkinnedMesh && x.material.name === n) o = x; }); return o; }, folds = canvasTex(256, 256, (c, w) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, w); const r = rng(12); c.filter = 'blur(3px)'; for (let i = 0; i < 46; i++) { const x = r() * w, y = r() * w, l = 50 + r() * 90, a = (r() - .5) * 1.5, h = 5 + r() * 9, k = .1 + r() * .22; for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) { c.save(); c.translate(x + ox, y + oy); c.rotate(a); const g = c.createLinearGradient(-h, 0, h, 0); g.addColorStop(0, 'rgba(128,128,128,0)'); g.addColorStop(.4, `rgba(215,215,215,${k})`); g.addColorStop(.62, `rgba(45,45,45,${k})`); g.addColorStop(1, 'rgba(128,128,128,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, h, l / 2, 0, 0, 7); c.fill(); c.restore(); } } }, false);
    const print = canvasTex(512, 512, (c, w) => { c.clearRect(0, 0, w, w); c.strokeStyle = '#1f6f78'; c.lineWidth = 15; c.lineCap = 'round'; for (const [r, k] of [[150, '#e8490f'], [118, '#f2a516'], [86, '#1f6f78']]) { c.strokeStyle = k; c.lineWidth = 24; c.beginPath(); c.arc(256, 262, r, Math.PI, 0); c.stroke(); } c.fillStyle = '#23262c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'italic 900 78px Arial Black, Arial, sans-serif'; c.fillText('BAY RUSH', 256, 326, 420); c.font = '700 32px Arial, sans-serif'; c.fillText('HILL BOMB CLUB', 256, 388); });
    const fab = (hex, tex, rough) => { const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: rough, bumpMap: folds, bumpScale: 5 }), bp = attribute('bp', 'vec3'); let c = uniform(new THREE.Color(hex)); if (tex) { const t = texture(tex, vec3(bp.x.negate().div(.36).add(.5), bp.y.sub(1.0).div(.42), 0).xy.clamp(.004, .996)); c = mix(c, t.rgb, t.a.mul(smoothstep(.05, -.12, attribute('bz', 'float'))).mul(.93)); } m.colorNode = c; return m; };
    folds.repeat.set(2.2, 1.7); const L = ['L', 'R'].map(k => ({ a: this.bones[k + 'UpperArm'].getWorldPosition(V()), b: this.bones[k + 'Forearm'].getWorldPosition(V()) }));
    const tee = new Garment(get('tee'), fab(0xe2dac8, print, .9), p => { let arm = 0; for (const { a, b } of L) { const d = t1.subVectors(b, a), t = t0.subVectors(p, a).dot(d) / d.lengthSq(); if (Math.sign(p.x) === Math.sign(a.x) && Math.abs(p.x) > .19) arm = Math.max(arm, smooth(.25, 1, t)); } return Math.max(arm * .75, smooth(1.44, .98, p.y)); }, { maxDrift: .2, gap: -.004, sink: -.022, drag: 1 });
    const pants = new Garment(get('pants'), fab(0x34373d, null, .95), p => .75 * smooth(.86, .2, p.y), { maxDrift: .085, gap: .006, drag: .55 });
    const pts = []; this.model.traverse(o => { if (o.isSkinnedMesh && o.material.name === 'head') for (let i = 0; i < o.geometry.attributes.position.count; i++) { const p = o.getVertexPosition(i, V()).applyMatrix4(o.matrixWorld); if (p.y > 1.5) pts.push(p); } }); let top = 0; for (const p of pts) top = Math.max(top, p.y); let z0 = 9, z1 = -9; for (const p of pts) if (p.y > top - .1) { z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); } const c = V().set(0, top - .105, (z0 + z1) / 2), fit = { c, pts: pts.map(p => p.sub(c)) }; console.debug('skull', top, z0, z1);
    this.hair = new Hair(this.bones.Head, fit, hi); // the scan's own short blond hair is dyed to match, vertex by vertex
    this.model.traverse(o => { if (!o.isSkinnedMesh || o.material.name !== 'head') return; const n = o.geometry.attributes.position.count, k = new Float32Array(n); for (let i = 0; i < n; i++) { o.getVertexPosition(i, t0).applyMatrix4(o.matrixWorld).sub(c); const l = t0.length() || 1; if (l < .3) k[i] = 1 - smooth(-.02, .1, Math.acos(clamp(t0.y / l, -1, 1)) - this.hair.line(Math.atan2(t0.x, t0.z))); } o.geometry.setAttribute('dye', new THREE.BufferAttribute(k, 1)); const t = texture(o.material.map).rgb; o.material.colorNode = mix(t, vec3(.16, .085, .045).mul(t.g), attribute('dye', 'float')); }); this.soft = [tee, pants, this.hair]; for (const g of this.soft) scene.add(g.mesh); this.wind = V(); this.jolt = V(); this.toL = new THREE.Matrix4();
  }
  reset() { Object.assign(this, { s: 0, x: 0, y: 0, vy: 0, lane: 0, from: 0, lt: 1, grounded: true, slideT: 0, rollT: 0, air: 0, coy: 0, buf: 0, state: 'idle', land: 0, landK: 0, yaw: 0, roll: 0, pitch: 0, dead: 0, vx: 0, pvx: 0, pvy: 0, stumble: 0, rollQ: false, trick: 0, tuck: 0, push: 0, pushIn: 0, grind: false, gr: 0, carve: 0, backW: 1, u: 0, kap: 0, ph: 0, lift: 0, ready: 0, rdy: 0, grab: 0, gw: 0, handW: 0, low_: 0, prevH: 0, idleT: 0, pushes: 2, pv: 0 }); for (const k in this.sp) this.sp[k].reset(); this.shift.set(0, 0, 0); this.board?.position.set(0, 0, 0); this.board?.quaternion.identity(); this.deck?.rotation.set(0, 0, 0); for (const g of this.soft ?? []) g.fresh = true; }
  get low() { return this.slideT > 0; }

  startJump(v, big, trick) { this.vy = v; this.grounded = false; this.slideT = 0; this.air = 0; this.push = 0; this.big = big; this.trick = trick ?? (Math.random() < .25 ? 0 : 1 + (Math.random() * 4 | 0)); this.state = 'air'; this.grabbed = false; this.sp.hip.v += .9; this.sp.armF.v -= 3; this.sp.armB.v -= 3; }
  // time until the wheels meet ground(s): keeps the trick and the physics finishing on the same frame
  timeToLand(ground, speed) { let y = this.y, v = this.vy, s = this.s, t = 0; const h = 1 / 40; while (t < 2.5) { v -= CFG.gravity * h; y += v * h; s += speed * h; t += h; if (v < 0 && y <= ground(s, this.x, y + .4)) break; } return t; }

  animate(dt, speed, ground, path) {
    const A = this.act, tgt = {}; for (const k in A) tgt[k] = 0; let k = 9; const D = n => A[n].getClip().duration, run = clamp((speed - 9) / 16); this.ph += dt;
    const air = !this.grounded && !this.dead; this.kap = damp(this.kap, path.curve(this.s + 1.5), 9, dt);
    // side force felt by the rider (g): road bend plus lane change; positive leans right
    const side = clamp(this.kap * (5.5 + speed * .3) + this.vx * .075, -1, 1); this.carve = damp(this.carve, side, 8, dt);
    if (air) { const rem = this.timeToLand(ground, speed), T = this.air + rem; this.u = this.air / (T + 1e-3); if (!this.grabbed && T > .92 && this.u < .3) { this.grabbed = true; this.trick = Math.random() < .5 ? 5 : 6; } } else this.u = 0; const u = this.u, grabT = air && this.trick >= 5 ? smooth(.24, .42, u) * (1 - smooth(.68, .84, u)) : 0;
    // body language springs: turn-in, acceleration, landing shocks
    const S = this.sp, hd = path.heading(this.s + 2), rate = clamp((hd - this.prevH) / Math.max(dt, .004), -4, 4); this.prevH = hd; const acc = clamp((speed - this.pv) / Math.max(dt, .004), -20, 20); this.pv = speed;
    if (this.dead) { tgt.fall = 1; k = 18; this.dead += dt; A.fall.time = Math.min(D('fall') - .02, this.dead * 1.05); }
    else if (air) { tgt.jump = 1; k = 24; A.jump.time = u < .5 ? lerp(.33, .72, u * 2) : lerp(.72, .97, u * 2 - 1); }
    else if (this.land > 0) { this.land -= dt; const v = 1 - Math.max(0, this.land) / .42; tgt.duck = 1 - smooth(.55, 1, v) * .8; tgt.ride = 1 - tgt.duck; k = 20; A.duck.time = lerp(lerp(.42, .55, clamp(this.landK)), 1, v); }
    else if (this.slideT > 0) { const v = 1 - this.slideT / CFG.slide; tgt.duck = 1; k = 24; A.duck.time = v < .22 ? lerp(.25, .56, v / .22) : v < .72 ? .56 + .03 * Math.sin(v * 9) : lerp(.56, .95, (v - .72) / .28); }
    else if (this.grind) { tgt.carveR = .5; tgt.carveL = .5; k = 14; }
    else {
      if (this.state !== 'idle') { this.pushIn -= dt; if (this.pushIn <= 0 && this.push <= 0 && Math.abs(this.carve) < .5 && speed < 21 && Math.abs(this.kap) < .05) { this.push = 1; this.pushIn = this.pushes-- > 0 ? .02 : 3.4 + Math.random() * 4; if (this.pushes < -1) this.pushes = Math.random() < .4 ? 1 : 0; } }
      this.low_ = damp(this.low_, smooth(17.5, 23, speed) * (1 - smooth(.15, .5, Math.abs(this.carve))) * (this.push > 0 ? 0 : 1), 2.2, dt);
      if (this.push > 0) { this.push -= dt / (D('push') * lerp(1, .78, run)); tgt.push = 1; k = 12; A.push.time = (1 - Math.max(0, this.push)) * (D('push') - .02); if (Math.abs(this.carve) > .8) this.push = 0; }
      else { const c = smooth(.12, .75, Math.abs(this.carve)); tgt[this.carve > 0 ? 'carveR' : 'carveL'] = c; this.idleT += dt; const q = this.idleT % 13, v = q < 4.5 ? 'ride' : q < 8.5 ? 'ride2' : 'ride3', L = this.low_ * .8 * (1 - c), rd = this.rdy * .3 * (1 - c); tgt[v] = Math.max(0, 1 - c - L - rd); tgt.duck = L + rd; if (tgt.duck > .01) A.duck.time = .5 + .035 * Math.sin(this.ph * 2.1); k = this.carve * this.pvC < 0 ? 6 : 8; this.pvC = this.carve; }
    }
    for (const n of ['ride', 'ride2', 'ride3', 'carveL', 'carveR']) A[n].time = (A[n].time + dt * .55) % D(n);
    let sum = 0; for (const n in A) { this.w[n] = damp(this.w[n], tgt[n], k, dt); if (this.w[n] < .003) this.w[n] = 0; sum += this.w[n]; } for (const n in A) { A[n].weight = this.w[n] / (sum || 1); A[n].timeScale = 0; } this.mixer.update(0); for (const [b, q] of this.curl) b.quaternion.copy(q);

    // ---- whole-body attitude
    const sl = this.slopeNow ?? 0; this.yaw = damp(this.yaw, clamp(-this.vx * .04, -.45, .45), 14, dt); this.roll = damp(this.roll, this.dead ? 0 : -this.carve * (.4 + .12 * this.handW), 9, dt);
    this.pitch = damp(this.pitch, this.grounded ? Math.atan(sl) : Math.atan(sl) * .4 + clamp(this.vy * .006, -.08, .08), this.grounded ? 14 : 5, dt); this.landK = damp(this.landK, 0, 7, dt);
    this.lean.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); this.root.rotation.y = -path.heading(this.s); path.point(this.x, this.s, this.root.position, this.y);
    // knees: crouch at speed, soak up landings, sink under gates, tuck to the board in the air
    this.rdy = damp(this.rdy, this.grounded && !this.low ? this.ready : 0, 9, dt); const brick = path.type(this.s) === 'lombard' && this.grounded, buzz = this.grounded && this.state !== 'idle' ? (Math.sin(this.s * 9.3) + Math.sin(this.s * 21.7) * .6) * (brick ? .0042 : .0012) : 0;
    const big = this.big || this.trick >= 5, want0 = air ? keys(TUCK, u) * (big ? 1.25 : 1) + grabT * .2 : (this.slideT > 0 ? .19 : 0) + (!this.dead && this.state !== 'idle' ? .045 + run * .05 + Math.abs(this.carve) * .13 + this.rdy * .09 + this.low_ * .1 : 0) + this.handW * .2;
    this.tuck = clamp(S.hip.to(want0, dt), -.09, .52); if (air) S.hip.v *= 1 - Math.min(1, dt * 5);
    // ---- the board
    const B = this.board, dk = this.deck; if (this.dead) { this.bv ??= { x: (Math.random() - .5) * 3, y: 3.6, z: -speed - 5, r: 7 }; const v = this.bv; if (B.position.y > .02 || v.y > 0) { v.y -= 14 * dt; B.position.y = Math.max(.02, B.position.y + v.y * dt); dk.rotation.z += v.r * dt; dk.rotation.y += 4 * dt; } else { dk.rotation.z = damp(dk.rotation.z, Math.round(dk.rotation.z / Math.PI) * Math.PI, 12, dt); v.z *= 1 - 1.6 * dt; } B.position.x += v.x * dt; B.position.z += v.z * dt; }
    else { this.bv = null; this.gr = damp(this.gr, this.grind ? 1 : 0, 16, dt); const pop = air ? keys(POP, u) * (this.big ? .8 : 1) + grabT * .16 : this.rdy * .02 + buzz * 1.6, f = keys([[.13, 0], [.22, .16], [.58, .93], [.68, 1]], u), t = air && this.trick < 5 ? this.trick : 0, fl = t === 1 || t === 4 ? 1 : t === 2 ? -1 : 0, sh = t === 3 || t === 4 ? 1 : 0;
      B.position.set(0, this.gr * .012, 0); B.rotation.set(pop, this.gr * Math.PI / 2, -this.carve * .24 * (this.grounded ? 1 : 0) + buzz * 2.2 + grabT * (this.trick === 5 ? .3 : -.3), 'YXZ'); B.position.y += grabT * .05; dk.rotation.set(0, sh * f * Math.PI * 2, fl * f * Math.PI * 2, 'YXZ'); }
    this.root.updateMatrixWorld(true); if (this.dead) { this.shift.multiplyScalar(1 - Math.min(1, dt * 6)); this.body.position.copy(this.shift); this.body.rotation.z = 0; this.root.updateMatrixWorld(true); return; }

    // ---- body over the board: the front foot stays on its bolts, everything else follows the mocap
    const inv = m0.copy(this.lean.matrixWorld).invert(), F = this.bones.RFoot;
    const deckAt = (side, x, z, up, out) => { out.set(x, 0, z); if (this.gr > .01) out.applyAxisAngle(Y, this.gr * .55); q1.setFromEuler(B.rotation); const tilt = va.copy(ZA).applyQuaternion(q1); out.y = B.position.y + DECK * 1.06 + out.z * (this.gr > .5 ? 0 : tilt.y / (Math.hypot(tilt.x, tilt.z) || 1)) + up + this.footRest[side].h; return out; };
    // the hips follow the nominal front-foot bolts, not the flicking foot, so the body stays calm while the feet work
    F.getWorldPosition(vb).applyMatrix4(inv); deckAt('R', -.012, -BOLT, 0, vt).sub(vb); const want = vk.copy(this.shift).add(vt); want.y -= this.tuck - buzz; want.x += -this.carve * .05; const kk = 1 - Math.exp(-(air ? 40 : 26) * dt), fy = want.y; if (this.fresh !== false) { this.shift.copy(want); this.fresh = false; } this.shift.lerp(want, kk); this.shift.y = lerp(this.shift.y, fy, .5); this.body.position.copy(this.shift); this.lean.rotation.z = this.roll; this.root.updateMatrixWorld(true);
    const active = this.state !== 'idle', sway = S.side.to(this.carve, dt), tw = S.twist.to(clamp(rate * .3 + this.vx * .05, -.8, .8), dt), fold = S.fold.to(air ? grabT * .5 + .1 * Math.sin(Math.PI * u) : this.landK * .5 + this.low_ * .12 + this.rdy * .1 - acc * .006, dt), br = Math.sin(this.ph * 2.3);
    // shoulders lead the turn, hips follow; the spine curls into landings and grabs; breathing on top
    const b = this.bones; this.turn(b.Spine, Y, -tw * .22); this.turn(b.Spine1, Y, -tw * .3); this.turn(b.Spine2, Y, -tw * .2 + .015 * br); this.turn(b.Spine1, ZA, fold * .55 + br * .008); this.turn(b.Spine2, ZA, fold * .45); this.turn(b.Spine1, ZA, sway * .14); if (this.slideT > 0 || this.low_ > .05) this.turn(b.Spine1, XA, -.34 * this.w.duck * (this.slideT > 0 ? 1 : .35));
    // arms are the counterweight: thrown up by a drop or landing, swept by turns, tucked at speed
    const lift = air ? .04 + .16 * Math.sin(Math.PI * u) - grabT * .1 : Math.abs(sway) * .42 + this.landK * .75 + (active ? .05 : 0) - this.low_ * .25, aF = S.armF.to(lift + tw * .25, dt), aB = S.armB.to(lift * 1.1 - tw * .3, dt); this.turn(b.RUpperArm, XA, clamp(aF, -.3, 1)); this.turn(b.LUpperArm, XA, -clamp(aB, -.3, 1.1)); this.turn(b.RForearm, XA, clamp(aF * .35 + S.armF.v * .018, -.3, .5)); this.turn(b.LForearm, XA, -clamp(aB * .35 + S.armB.v * .018, -.3, .5)); this.turn(b.RHand, XA, clamp(-S.armF.v * .03, -.4, .4)); this.turn(b.LHand, XA, clamp(S.armB.v * .03, -.4, .4));

    // ---- feet. Back foot sits on the tail before a pop; the front foot drags up the grip, flicks, then both catch the board
    const t = air ? this.trick : -1, flip = t > 0 && t < 5, win = (a, c, d, e) => smooth(a, c, u) * (1 - smooth(d, e, u)); const drag = air ? win(.02, .07, .1, .26) : 0, flick = flip && t !== 3 ? win(.16, .25, .29, .42) : 0, scoop = flip && t > 2 ? win(.05, .13, .16, .3) : 0, up = flip ? 1 : 0;
    const fz = -BOLT + drag * .15 - flick * .1, fx = -.012 + flick * (t === 2 ? -.2 : .16), fUp = up * win(.13, .25, .58, .7) * .19 + flick * .03, tail = Math.max(this.rdy, air ? 1 - smooth(.18, .4, u) : 0), bz = lerp(BOLT, .33, tail) + scoop * .03, bx = .012 + scoop * .15, bUp = up * win(.12, .24, .5, .62) * .15;
    const pt = this.push > 0 ? 1 - this.push : 1, off = this.push > 0 ? smooth(.06, .2, pt) * (1 - smooth(.8, .95, pt)) : 0; this.backW = damp(this.backW, 1 - off, 24, dt);
    this.leg('R', deckAt('R', fx, fz, fUp, V()), 1, -.98 - this.gr * .35 + drag * .25 + flick * .3, B, .14 * drag - .35 * flick - fUp * .8, drag * .42 * -1); this.leg('L', deckAt('L', bx, bz, bUp, V()), this.backW, -1.32 - scoop * .3, B, -.32 * (air ? win(0, .05, .08, .2) : 0) - this.rdy * .06 + bUp * .7, 0);
    for (const s of ['L', 'R']) { const toe = b[s + 'Toe0']; if (toe) this.turn(toe, ZA, (s === 'L' ? .25 * this.rdy : 0) + (off > .3 && s === 'L' ? .35 * off : 0)); }

    // ---- hands: grab the board in the air, trail a hand on the bricks in the tightest bends
    this.gw = damp(this.gw, grabT, 22, dt); if (this.gw > .02) { q1.setFromEuler(B.rotation); const indy = this.trick !== 6; this.reach(indy ? 'L' : 'R', V().set(indy ? -.15 : .15, DECK + .035, indy ? .03 : -.03).applyQuaternion(q1).add(B.position), this.gw); }
    const hard = this.grounded && this.slideT <= 0 && !this.grind && Math.abs(this.kap) > .066 && Math.abs(this.vx) < 2 ? smooth(.55, .75, Math.abs(this.carve)) : 0; this.handW = damp(this.handW, hard, hard ? 4 : 7, dt); if (this.handW > .02) { const toe = this.carve < 0; this.reach('L', V().set(toe ? -.6 : .5, toe ? .07 + .012 * Math.sin(this.s * 14) : .3, toe ? .12 : .34), this.handW * (toe ? 1 : .55)); }

    // ---- eyes: through the bend, towards the lane being taken, level even when folded
    const look = clamp(-path.heading(this.s + 10) + path.heading(this.s) - (this.lane * CFG.lane - this.x) * .16, -.8, .8); this.turn(b.Neck, Y, look * .42); this.turn(b.Head, Y, look * .42 + .05 * Math.sin(this.ph * .7)); this.turn(b.Neck, XA, .16 * clamp(this.tuck / .3) + (this.slideT > 0 ? .22 : 0)); this.turn(b.Head, XA, .12 * clamp(this.tuck / .3) - (air ? .16 * win(.35, .6, .85, 1) : 0));
  }
  // rotate a bone by an angle about an axis given in the rider's frame
  turn(bone, axis, a) { if (Math.abs(a) < .002) return; va.copy(axis).applyQuaternion(this.lean.getWorldQuaternion(q3)); q1.setFromAxisAngle(va, a); this.world(bone, q1.multiply(bone.getWorldQuaternion(q2))); }
  world(bone, q) { bone.parent.getWorldQuaternion(q3).invert(); bone.quaternion.copy(q3.multiply(q)); bone.updateMatrixWorld(true); }
  // two-bone IK: ankle to a point in lean space, knee stays in the plane the mocap chose, sole flat on the board
  leg(side, target, w, yaw, B, pitch = 0, rollF = 0) {
    if (w < .01) return; const b = this.bones, T = b[side + 'Thigh'], C = b[side + 'Calf'], F = b[side + 'Foot'], foot0 = F.getWorldQuaternion(new THREE.Quaternion());
    const a = T.getWorldPosition(V()), k = C.getWorldPosition(V()), f = F.getWorldPosition(V()), t = target.applyMatrix4(this.lean.matrixWorld); if (w < 1) t.lerpVectors(f, t, w); const l1 = a.distanceTo(k), l2 = k.distanceTo(f), d = Math.min(a.distanceTo(t), (l1 + l2) * .998), dir = V().subVectors(t, a).normalize();
    const pole = V().subVectors(k, a); pole.addScaledVector(dir, -pole.dot(dir)); if (pole.lengthSq() < 1e-5) pole.set(-1, 0, 0).applyQuaternion(this.lean.getWorldQuaternion(q3)); pole.normalize(); const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), k2 = V().copy(a).addScaledVector(dir, l1 * c).addScaledVector(pole, l1 * Math.sqrt(1 - c * c));
    q1.setFromUnitVectors(k.sub(a).normalize(), vc.subVectors(k2, a).normalize()); this.world(T, q1.multiply(T.getWorldQuaternion(q2)));
    C.getWorldPosition(k); F.getWorldPosition(f); q1.setFromUnitVectors(f.sub(k).normalize(), vc.copy(t).sub(k).normalize()); this.world(C, q1.multiply(C.getWorldQuaternion(q2)));
    // yaw: 0 = toes towards the nose, -PI/2 = square across the board, facing left
    const R = this.footRest[side], q = new THREE.Quaternion().setFromAxisAngle(Y, Math.PI - yaw - R.yaw).multiply(R.q); q1.setFromEuler(new THREE.Euler(this.gr > .5 ? 0 : B.rotation.x, 0, B.rotation.z, 'YXZ')); { const dirF = va.set(Math.sin(yaw), 0, -Math.cos(yaw)), ax = vb.set(-dirF.z, 0, dirF.x); q.premultiply(q2.setFromAxisAngle(ax, -pitch)); if (rollF) q.premultiply(q2.setFromAxisAngle(dirF, rollF)); } q.premultiply(q1).premultiply(this.lean.getWorldQuaternion(q3)); this.world(F, foot0.slerp(q, w));
  }
  // shoulder-elbow-wrist IK to a point in lean space
  reach(side, target, w) {
    const b = this.bones, T = b[side + 'UpperArm'], C = b[side + 'Forearm'], F = b[side + 'Hand']; const a = T.getWorldPosition(V()), k = C.getWorldPosition(V()), f = F.getWorldPosition(V()), t = target.applyMatrix4(this.lean.matrixWorld); t.lerpVectors(f, t, w); const l1 = a.distanceTo(k), l2 = k.distanceTo(f), d = Math.min(a.distanceTo(t), (l1 + l2) * .995), dir = V().subVectors(t, a).normalize(), pole = V().subVectors(k, a); pole.addScaledVector(dir, -pole.dot(dir)); if (pole.lengthSq() < 1e-5) pole.copy(Y); pole.normalize();
    const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), k2 = V().copy(a).addScaledVector(dir, l1 * c).addScaledVector(pole, l1 * Math.sqrt(1 - c * c)); q1.setFromUnitVectors(k.sub(a).normalize(), vc.subVectors(k2, a).normalize()); this.world(T, q1.multiply(T.getWorldQuaternion(q2))); C.getWorldPosition(k); F.getWorldPosition(f); q1.setFromUnitVectors(f.sub(k).normalize(), vc.copy(t).sub(k).normalize()); this.world(C, q1.multiply(C.getWorldQuaternion(q2)));
  }
  cloth(dt, speed) { // simulated in the rider's heading frame, so bends show up as side force
    const o = this.root.position, hq = this.root.quaternion, ax = clamp((this.vx - this.pvx) / Math.max(dt, .004), -90, 90), ay = clamp((this.vy - this.pvy) / Math.max(dt, .004), -60, 120); this.pvx = this.vx; this.pvy = this.vy;
    this.gust.value = damp(this.gust.value, this.state === 'idle' ? .35 : .85 + speed * .045 + (this.grounded ? 0 : .5), 5, dt); 
    const v = this.state === 'idle' || this.dead ? 1.2 : 2.6 + speed * .4; this.wind.set(-this.vx * .7 + Math.sin(performance.now() * .0009) * .9, -this.vy * .75 + v * .16, v); this.jolt.set(-ax * .22 - clamp(this.kap * speed * speed, -14, 14) * .7, this.grounded ? 0 : -clamp(ay, -30, 30) * .18, 0);
    this.toL.copy(this.root.matrixWorld).invert(); for (const g of this.soft) { g.step(dt, this.toL, this.wind, this.jolt); g.mesh.position.copy(o); g.mesh.quaternion.copy(hq); }
  }
}
