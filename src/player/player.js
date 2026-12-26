// The runner: mocap animation layers, movement, tied flannel shirt and T-shirt flutter.
import * as THREE from 'three/webgpu';
import { attribute, float, mx_noise_float, normalLocal, positionLocal, texture, time, uniform, vec3, normalMap, uv } from 'three/tsl';
import { CFG, clamp, damp, lerp, smooth } from '../config.js';
import { Cloth } from './cloth.js';
import { canvasTex } from '../world/materials.js';
const V = () => new THREE.Vector3(), t0 = V(), t1 = V(), m0 = new THREE.Matrix4(), q0 = new THREE.Quaternion();
// Airborne window of each mocap jump: [clip, take-off time, touchdown time, recovery end]
const JUMPS = [['jumpA', .06, .665, .93], ['jumpB', .06, .68, .93], ['leap', .09, .57, .72]];

export class Player {
  constructor(gltf, M, scene, hi) {
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.lean = new THREE.Group(); this.root.add(this.lean); this.lean.add(this.body); this.body.rotation.y = Math.PI; scene.add(this.root);
    const model = this.model = gltf.scene; this.body.add(model); this.root.updateMatrixWorld(true);
    this.bones = {}; model.traverse(o => { if (o.isBone) this.bones[o.name.replace(/^Bip01_?/, '').replace(/[ _]/g, '') || 'Root'] = o; if (o.isSkinnedMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; } });
    this.gust = uniform(1); this.skin(model); this.body.rotation.y = 0; this.root.updateMatrixWorld(true); this.flannel(M, scene, hi); this.body.rotation.y = Math.PI; // tailoring is done facing +Z
    this.mixer = new THREE.AnimationMixer(model); this.act = {}; for (const c of gltf.animations) { const a = this.act[c.name] = this.mixer.clipAction(c); a.play(); a.weight = 0; a.enabled = true; }
    this.w = Object.fromEntries(Object.keys(this.act).map(k => [k, 0])); this.reset();
  }
  // T-shirt and jeans: ripple the surface along its normal where cloth hangs loose
  skin(model) {
    model.traverse(o => { if (!o.isSkinnedMesh) return; const s = o.material; o.updateMatrixWorld(true); const n = o.geometry.attributes.position.count, mask = new Float32Array(n), J = o.geometry.attributes.skinIndex, W = o.geometry.attributes.skinWeight, names = o.skeleton.bones.map(b => b.name.replace(/[ _]/g, ''));
      for (let i = 0; i < n; i++) { let k = 0; for (let j = 0; j < 4; j++) { const b = names[J.getComponent(i, j)] ?? '', w = W.getComponent(i, j); k += w * (/Spine1|Spine2/.test(b) ? .75 : /Spine$|Pelvis/.test(b) ? .8 : /UpperArm/.test(b) ? .55 : /Calf/.test(b) ? .6 : /Thigh/.test(b) ? .3 : 0); } o.getVertexPosition(i, t0).applyMatrix4(o.matrixWorld); if (Math.abs(t0.x) > .32 || t0.y > 1.42) k *= .25; if (t0.y < .1) k = 0; mask[i] = s.name === 'body' ? k : 0; }
      o.geometry.setAttribute('loose', new THREE.BufferAttribute(mask, 1));
      const m = new THREE.MeshStandardNodeMaterial({ map: s.map, normalMap: s.normalMap, roughness: s.name === 'head' ? .58 : .86, metalness: 0 }); m.name = s.name; if (m.map) m.map.anisotropy = 8;
      // displacement is authored in metres, the mesh may be stored in centimetres
      const unit = 1 / o.matrixWorld.getMaxScaleOnAxis() * 1; const L = attribute('loose'), p = positionLocal.mul(1 / unit), a = mx_noise_float(vec3(p.x.mul(9), p.y.mul(9).add(time.mul(7)), p.z.mul(9).sub(time.mul(5)))), b = mx_noise_float(vec3(p.x.mul(23).add(time.mul(9)), p.y.mul(17).add(time.mul(13)), p.z.mul(23)));
      m.positionNode = positionLocal.add(normalLocal.normalize().mul(a.mul(.017).add(b.mul(.007)).add(.004).mul(L).mul(this.gust).mul(unit))); o.material = m; });
  }
  // Plaid overshirt knotted round the hips: waistband + big back panel + two hanging sleeves
  flannel(M, scene, hi) {
    const plaid = canvasTex(512, 512, (c, w) => { c.fillStyle = '#a81d1a'; c.fillRect(0, 0, w, w); const bar = (o, s, col, al) => { c.globalAlpha = al; c.fillStyle = col; for (let k = 0; k < 4; k++) { c.fillRect(k * 128 + o, 0, s, w); c.fillRect(0, k * 128 + o, w, s); } }; bar(8, 44, '#14100f', .55); bar(24, 12, '#0a0808', .6); bar(78, 26, '#2a0a0a', .35); bar(66, 5, '#f0dcb8', .75); bar(112, 5, '#f0dcb8', .6); c.globalAlpha = .1; for (let i = 0; i < w; i += 3) { c.fillStyle = i % 2 ? '#000' : '#fff'; c.fillRect(0, i, w, 1); c.fillRect(i, 0, 1, w); } c.globalAlpha = 1; });
    const fab = (rx, ry) => { const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: .92 }); const c = uv().mul(vec3(rx, ry, 0).xy); m.colorNode = texture(plaid, c).rgb; m.normalNode = normalMap(texture(M.tx.linen_nor, c.mul(2.2)), vec3(.8, .8, 1).xy); return m; };
    // hip profile measured on the model's bind pose
    const B = 48, prof = y0 => { const r = new Float32Array(B); this.model.traverse(o => { if (!o.isSkinnedMesh) return; for (let i = 0; i < o.geometry.attributes.position.count; i++) { o.getVertexPosition(i, t0).applyMatrix4(o.matrixWorld); if (Math.abs(t0.y - y0) > .035 || Math.abs(t0.x) > .3) continue; const a = Math.atan2(t0.x, t0.z), k = Math.round((a / (2 * Math.PI) + 1) * B) % B; r[k] = Math.max(r[k], Math.hypot(t0.x, t0.z)); } }); for (let it = 0; it < 4; it++) for (let k = 0; k < B; k++) if (!r[k]) r[k] = Math.max(r[(k + 1) % B], r[(k + B - 1) % B]); const o = r.slice(); for (let k = 0; k < B; k++) o[k] = Math.max(r[k], (r[(k + 1) % B] + r[(k + B - 1) % B] + r[k]) / 3); return a => { const u = ((a / (2 * Math.PI) + 2) % 1) * B, k = Math.floor(u); return lerp(o[k % B], o[(k + 1) % B], u - k); }; };
    const Y = .985, hip = prof(Y), pel = this.bones.Pelvis; const inv = m0.copy(pel.matrixWorld).invert().clone();
    const local = p => p.clone().applyMatrix4(inv); this.pel = pel;
    // rolled waistband (rigid to the pelvis)
    const seg = 56, ring = 10, bp = [], bu = [], bi = []; for (let i = 0; i <= seg; i++) { const a = i / seg * 2 * Math.PI, R = hip(a) + .016, tw = .006 * Math.sin(a * 9); for (let j = 0; j <= ring; j++) { const f = j / ring * 2 * Math.PI, rr = R + Math.cos(f) * (.02 + tw), y = Y + Math.sin(f) * (.036 + tw) - .012 * Math.cos(a); t0.set(Math.sin(a) * rr, y, Math.cos(a) * rr).applyMatrix4(inv); bp.push(t0.x, t0.y, t0.z); bu.push(i / seg * 4, j / ring); if (i < seg && j < ring) { const o = i * (ring + 1) + j; bi.push(o, o + ring + 1, o + 1, o + 1, o + ring + 1, o + ring + 2); } } }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(bu, 2)); bg.setIndex(bi); bg.computeVertexNormals(); const band = new THREE.Mesh(bg, fab(1, .35)); band.castShadow = true; band.frustumCulled = false; pel.add(band);
    const zf = hip(0) + .035; for (const [x, y, s] of [[-.018, Y - .012, 1], [.02, Y - .03, .85]]) { const k = new THREE.Mesh(new THREE.SphereGeometry(.03 * s, 14, 10).scale(1.25, .9, .9), fab(.35, .2)); k.geometry.translate(x, y, zf).applyMatrix4(inv); k.frustumCulled = false; k.castShadow = true; pel.add(k); }
    this.cap(scene);
    // simulated panels. Angle 0 = belly, PI = back.
    this.cloths = []; const panel = (cols, rows, A, len, flare, rad, tile, drag, mass) => { const pins = [], rest = (i, j) => { const a = A(i / (cols - 1)), v = j / (rows - 1), R = rad(a) + v * flare; const y = Y - .02 - v * len(i / (cols - 1)); return t0.set(Math.sin(a) * R, y, Math.cos(a) * R).clone(); }; for (let i = 0; i < cols; i++) pins.push(local(rest(i, 0))); const w = (i, j) => { const p = rest(i, j); p.x = -p.x; p.z = -p.z; return p; }; const c = new Cloth({ cols, rows, rest: w, material: fab(...tile), drag, mass }); scene.add(c.mesh); this.cloths.push({ c, pins }); return c; };
    const cs = hi ? 27 : 19, rs = hi ? 15 : 11; panel(cs, rs, u => .8 + u * (2 * Math.PI - 1.6), u => .47 + .13 * Math.sin(u * Math.PI), .1, a => hip(a) + .022, [2.4, 1.05], 1.5, 1.15);
    for (const s of [-1, 1]) panel(5, hi ? 11 : 8, u => s * .14 + (u - .5) * .26, () => .4, .02, () => zf + .012, [.5, .8], 1.1, 1.3);
    this.caps = ['L', 'R'].flatMap(s => [{ f: this.bones[s + 'Thigh'], t: this.bones[s + 'Calf'], a: V(), b: V(), r: .088 }, { f: this.bones[s + 'Calf'], t: this.bones[s + 'Foot'], a: V(), b: V(), r: .07 }]); this.caps.push({ hip: 1, a: V(), b: V(), r: .135 }); this.wind = V(); this.jolt = V();
  }
  // Backwards cap, fitted to the scalp of the bind pose and parented to the head bone
  cap() {
    const h = this.bones.Head, inv = h.matrixWorld.clone().invert(), lo = V().setScalar(9), hiB = V().setScalar(-9); this.model.traverse(o => { if (!o.isSkinnedMesh) return; for (let i = 0; i < o.geometry.attributes.position.count; i++) { o.getVertexPosition(i, t0).applyMatrix4(o.matrixWorld); if (t0.y > 1.71) { lo.min(t0); hiB.max(t0); } } });
    const c = lo.clone().add(hiB).multiplyScalar(.5), rx = (hiB.x - lo.x) / 2 + .011, rz = (hiB.z - lo.z) / 2 + .011, y0 = 1.722, H = hiB.y - y0 + .014, tilt = -.13;
    const mk = (g, col) => { g.rotateX(tilt).translate(c.x, y0, c.z).applyMatrix4(inv); const m = new THREE.Mesh(g, new THREE.MeshStandardNodeMaterial({ color: col, roughness: .88, side: THREE.DoubleSide })); m.castShadow = true; m.frustumCulled = false; h.add(m); return m; };
    const dome = new THREE.SphereGeometry(1, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2); { const p = dome.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.pow(Math.hypot(x, z), .82) / (Math.hypot(x, z) || 1), seam = 1 - .012 * Math.pow(Math.abs(Math.cos(Math.atan2(x, z) * 3)), 24); p.setXYZ(i, x * k * rx * seam, Math.pow(y, .8) * H, z * k * rz * seam); } dome.computeVertexNormals(); } mk(dome, 0xe8490f);
    const br = new THREE.BufferGeometry(), P = [], I = [], n = 22; for (let i = 0; i <= n; i++) { const a = (i / n - .5) * 2.1, s = Math.sin(a), k = Math.cos(a); for (let j = 0; j <= 4; j++) { const v = j / 4, e = Math.pow(Math.max(0, Math.cos(a / 2.1 * Math.PI)), .55) * .075 * v; P.push(s * (rx + e * .35), .012 - v * .012 - Math.pow(s, 2) * .02 * (1 + v), -(k * rz + e)); if (i < n && j < 4) { const o = i * 5 + j; I.push(o, o + 5, o + 1, o + 1, o + 5, o + 6); } } } br.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); br.setIndex(I); br.computeVertexNormals(); mk(br, 0x2a3350); mk(new THREE.SphereGeometry(.012, 10, 6).translate(0, H, 0), 0x2a3350);
  }
  reset() { Object.assign(this, { s: 0, x: 0, y: 0, vy: 0, lane: 0, from: 0, lt: 1, grounded: true, slideT: 0, rollT: 0, air: 0, coy: 0, buf: 0, state: 'idle', jump: null, land: 0, landK: 0, yaw: 0, roll: 0, pitch: 0, dead: 0, vx: 0, pvx: 0, pvy: 0, stumble: 0, rollQ: false, spin: 0, dive: 0 }); }
  get low() { return this.slideT > 0 || this.rollT > 0; }

  startJump(v, big) { this.vy = v; this.grounded = false; this.slideT = this.rollT = 0; this.air = 0; this.y0 = this.y; const j = big ? JUMPS[2] : JUMPS[Math.random() * 3 | 0]; this.jump = j; this.state = 'air'; }
  // time until feet meet ground(s): keeps touchdown of the clip and of the physics on the same frame
  timeToLand(ground, speed) { let y = this.y, v = this.vy, s = this.s, t = 0; const h = 1 / 40; while (t < 2.5) { v -= CFG.gravity * h; y += v * h; s += speed * h; t += h; if (v < 0 && y <= ground(s, this.x, y + .4)) break; } return t; }

  animate(dt, speed, ground) {
    const A = this.act, tgt = {}; for (const k in A) tgt[k] = 0; let k = 14; const run = clamp((speed - 9) / 16);
    if (this.dead) { tgt.fall = 1; k = 22; this.dead += dt; A.fall.time = Math.min(A.fall.getClip().duration - .02, this.dead * 1.15); }
    else if (this.state === 'idle') { tgt.idle = 1; A.idle.time = (A.idle.time + dt * .5) % A.idle.getClip().duration; }
    else if (this.rollT > 0) { tgt.roll = 1; k = 20; const u = 1 - this.rollT / this.rollD; A.roll.time = lerp(.22, 1.36, u); }
    else if (this.slideT > 0) { tgt.fall = 1; k = 17; const u = 1 - this.slideT / CFG.slide; A.fall.time = .30 + .1 * Math.sin(u * Math.PI); }
    else if (!this.grounded) {
      const J = this.jump ?? JUMPS[0]; tgt[J[0]] = 1; k = 20; const rem = this.timeToLand(ground, speed), u = this.air / (this.air + rem + 1e-3); this.u = u;
      A[J[0]].time = lerp(J[1], J[2], u < .5 ? u : u); if (this.dive) { }
    } else if (this.land > 0) { const J = this.jump ?? JUMPS[0], u = 1 - this.land / .26; A[J[0]].time = lerp(J[2], J[3], u); tgt[J[0]] = 1 - smooth(.25, 1, u); tgt.run = 1 - tgt[J[0]]; k = 30; this.land -= dt; }
    else { tgt.run = 1; k = 13; }
    A.run.time = (A.run.time + dt * lerp(1.12, 1.62, run) * (this.grounded ? 1 : .35)) % A.run.getClip().duration;
    let sum = 0; for (const n in A) { this.w[n] = damp(this.w[n], tgt[n], k, dt); if (this.w[n] < .003) this.w[n] = 0; sum += this.w[n]; }
    for (const n in A) { A[n].weight = this.w[n] / (sum || 1); A[n].timeScale = 0; } this.mixer.update(0);
    // body language on top of the mocap
    const vx = this.vx, sl = this.slopeNow ?? 0; this.yaw = damp(this.yaw, clamp(-vx * .045, -.5, .5), 16, dt); this.roll = damp(this.roll, clamp(-vx * .028, -.32, .32), 13, dt);
    this.pitch = damp(this.pitch, this.low ? Math.atan(sl) : this.grounded && this.state !== 'idle' ? Math.atan(sl) * .3 - .05 - run * .07 : -.03 + clamp(this.vy * .008, -.1, .1), 10, dt);
    this.lean.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ'); this.lean.position.y = -.27 * this.w.fall * (this.dead ? 0 : 1);
    const L = this.landK = damp(this.landK, 0, 9, dt); this.lean.position.y -= L * .1; // knees absorb hard landings
    const b = this.bones; if (this.state !== 'idle' && !this.dead && !this.low) { b.Head.rotateZ?.(0); }
    this.root.position.set(this.x, this.y, -this.s); this.root.updateMatrixWorld(true);
  }
  cloth(dt, speed) {
    const o = this.root.position, ax = clamp((this.vx - this.pvx) / Math.max(dt, .004), -90, 90), ay = clamp((this.vy - this.pvy) / Math.max(dt, .004), -60, 120); this.pvx = this.vx; this.pvy = this.vy;
    this.gust.value = damp(this.gust.value, this.state === 'idle' ? .35 : .75 + speed * .035 + (this.grounded ? 0 : .5), 5, dt);
    for (const c of this.caps) { if (c.hip) { c.a.setFromMatrixPosition(this.bones.LThigh.matrixWorld).sub(o); c.b.setFromMatrixPosition(this.bones.RThigh.matrixWorld).sub(o); } else { c.a.setFromMatrixPosition(c.f.matrixWorld).sub(o); c.b.setFromMatrixPosition(c.t.matrixWorld).sub(o); } }
    // relative air flow: headwind from running, updraught when falling, plus a sea breeze
    const v = this.state === 'idle' || this.dead ? 1.2 : 2.4 + speed * .34; this.wind.set(-this.vx * .7 + Math.sin(performance.now() * .0009) * .9, -this.vy * .75 + v * .16, v); this.jolt.set(-ax * .22, this.grounded ? 0 : -clamp(ay, -30, 30) * .18, 0);
    const pin = P => (i, out) => out.copy(P[i]).applyMatrix4(this.pel.matrixWorld).sub(o); for (const { c, pins } of this.cloths) { c.step(dt, pin(pins), this.caps, this.wind, this.jolt); c.mesh.position.copy(o); }
  }
}
