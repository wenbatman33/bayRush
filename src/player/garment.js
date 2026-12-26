// Real clothing: each garment vertex has a skinned target on the body and is simulated around it. Near the collar and
// waistband it follows the body, towards the hems it is free to swing, but never sinks into the body behind it.
import * as THREE from 'three/webgpu';
const V = () => new THREE.Vector3(), v = V(), w = V(), m4 = new THREE.Matrix4();
export class Garment {
  // free(p) -> 0..1 looseness from the bind-pose position (metres, facing +Z)
  constructor(skinned, material, free, { maxDrift = .2, gap = .012, sink = .012, drag = 1 } = {}) {
    const g = skinned.geometry, n = g.attributes.position.count, key = new Map(), map = this.map = new Uint32Array(n), P = [], J = [], W = [], src = []; this.sk = skinned.skeleton; this.maxDrift = maxDrift; this.gap = gap; this.sink = sink; this.drag = drag; skinned.updateMatrixWorld(true);
    // weld the render vertices into simulation points; geometry is read through the bind matrix so quantised meshes work
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(g.attributes.position, i); skinned.getVertexPosition(i, w).applyMatrix4(skinned.matrixWorld); const k = `${Math.round(w.x * 700)},${Math.round(w.y * 700)},${Math.round(w.z * 700)}`; let id = key.get(k); if (id === undefined) { id = P.length; key.set(k, id); P.push(w.clone()); src.push(v.clone().applyMatrix4(skinned.bindMatrix)); const j = [], q = []; for (let c = 0; c < 4; c++) { j.push(g.attributes.skinIndex.getComponent(i, c)); q.push(g.attributes.skinWeight.getComponent(i, c)); } J.push(j); W.push(q); } map[i] = id; }
    const N = this.N = P.length; this.src = src; this.J = Uint16Array.from(J.flat()); this.W = Float32Array.from(W.flat()); this.free = Float32Array.from(P, p => free(p)); this.bind = P;
    const idx = g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, i) => i), E = new Map(), nb = Array.from({ length: N }, () => []); this.tri = idx.map(i => map[i]); for (let t = 0; t < this.tri.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const p = this.tri[t + a], q = this.tri[t + b]; if (p !== q) E.set(p < q ? p * N + q : q * N + p, 1); }
    const L = []; for (const k of E.keys()) { const a = Math.floor(k / N), b = k % N; L.push(a, b); nb[a].push(b); nb[b].push(a); } this.link = Uint32Array.from(L); this.len = Float32Array.from({ length: L.length / 2 }, (_, i) => P[L[i * 2]].distanceTo(P[L[i * 2 + 1]]));
    this.p = new Float32Array(N * 3); this.q = new Float32Array(N * 3); this.t = new Float32Array(N * 3); this.tn = new Float32Array(N * 3); this.nr = new Float32Array(N * 3); this.bn = new Float32Array(N * 3); // bind normals
    P.forEach((p, i) => this.p.set([p.x, p.y, p.z], i * 3)); this.normals(); this.bn.set(this.nr);
    const o = this.geometry = new THREE.BufferGeometry(), bp = new Float32Array(n * 3), bz = new Float32Array(n); for (let i = 0; i < n; i++) { const p = P[map[i]]; bp.set([p.x, p.y, p.z], i * 3); bz[i] = this.bn[map[i] * 3 + 2]; }
    o.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); o.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); o.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: n * 2 }, (_, i) => { const p = P[map[i >> 1]]; return i & 1 ? p.y : Math.atan2(p.x, p.z) * .19; }), 2)); o.setAttribute('bp', new THREE.BufferAttribute(bp, 3)); o.setAttribute('bz', new THREE.BufferAttribute(bz, 1)); o.setIndex(idx);
    this.mesh = new THREE.Mesh(o, material); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.acc = 0; this.clock = Math.random() * 9; this.fresh = true; this.M = this.sk.bones.map(() => new Float32Array(12)); skinned.visible = false;
  }
  // skin the targets on the CPU, straight into the rider's heading frame
  skin(toLocal) {
    const { sk, M, src, J, W, t, tn, bn, N } = this; for (let b = 0; b < sk.bones.length; b++) { m4.multiplyMatrices(toLocal, sk.bones[b].matrixWorld).multiply(sk.boneInverses[b]); const e = m4.elements, o = M[b]; o[0] = e[0]; o[1] = e[4]; o[2] = e[8]; o[3] = e[12]; o[4] = e[1]; o[5] = e[5]; o[6] = e[9]; o[7] = e[13]; o[8] = e[2]; o[9] = e[6]; o[10] = e[10]; o[11] = e[14]; }
    for (let i = 0; i < N; i++) { const s = src[i]; let x = 0, y = 0, z = 0; for (let c = 0; c < 4; c++) { const w = W[i * 4 + c]; if (w < .001) continue; const o = M[J[i * 4 + c]]; x += w * (o[0] * s.x + o[1] * s.y + o[2] * s.z + o[3]); y += w * (o[4] * s.x + o[5] * s.y + o[6] * s.z + o[7]); z += w * (o[8] * s.x + o[9] * s.y + o[10] * s.z + o[11]); } t[i * 3] = x; t[i * 3 + 1] = y; t[i * 3 + 2] = z; }
    // normals of the posed target surface: the backstop plane that keeps cloth outside the body
    this.normals(t, tn);
  }
  normals(p = this.p, out = this.nr) { const T = this.tri; out.fill(0); for (let k = 0; k < T.length; k += 3) { const a = T[k] * 3, b = T[k + 1] * 3, c = T[k + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const i of [a, b, c]) { out[i] += x; out[i + 1] += y; out[i + 2] += z; } } for (let i = 0; i < out.length; i += 3) { const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1; out[i] /= l; out[i + 1] /= l; out[i + 2] /= l; } }
  step(dt, toLocal, wind, jolt) {
    this.skin(toLocal); if (this.fresh) { this.p.set(this.t); this.q.set(this.t); this.fresh = false; this.normals(); } this.acc = Math.min(this.acc + dt, .05); const h = 1 / 75; if (this.acc >= h) { this.normals(); while (this.acc >= h) { this.acc -= h; this.sub(h, wind, jolt); } }
    this.normals(); const P = this.geometry.attributes.position.array, R = this.geometry.attributes.normal.array, { map, p, nr } = this; for (let i = 0; i < map.length; i++) { const a = map[i] * 3, b = i * 3; P[b] = p[a]; P[b + 1] = p[a + 1]; P[b + 2] = p[a + 2]; R[b] = nr[a]; R[b + 1] = nr[a + 1]; R[b + 2] = nr[a + 2]; } this.geometry.attributes.position.needsUpdate = this.geometry.attributes.normal.needsUpdate = true;
  }
  sub(h, wind, jolt) {
    const { p, q, t, tn, nr, free, N, link, len } = this, W = wind.length(), k = this.clock += h, D = this.drag;
    for (let i = 0; i < N; i++) { const o = i * 3, f = free[i], x = p[o], y = p[o + 1], z = p[o + 2]; let vx = (x - q[o]) / h, vy = (y - q[o + 1]) / h, vz = (z - q[o + 2]) / h; q[o] = x; q[o + 1] = y; q[o + 2] = z; if (f < .02) { p[o] = t[o]; p[o + 1] = t[o + 1]; p[o + 2] = t[o + 2]; continue; }
      // gusts travel down the fabric; pressure acts along the normal, so the back billows and the front presses flat
      const gu = 1 + .5 * Math.sin(k * 13 + y * 11 + x * 7) + .35 * Math.sin(k * 27 - y * 19 + x * 13), rx = wind.x * gu + Math.sin(k * 9 + y * 13) * W * .15 - vx, ry = wind.y + Math.sin(k * 16 + x * 15 + z * 9) * W * .12 - vy, rz = wind.z * gu - vz, nx = nr[o], ny = nr[o + 1], nz = nr[o + 2], pr = (nx * rx + ny * ry + nz * rz) * 1.9 * D;
      let ax = nx * pr + rx * .5 + jolt.x, ay = ny * pr + ry * .35 - 9.8 + jolt.y, az = nz * pr + rz * .5 + jolt.z; const l = Math.hypot(ax, ay, az), c = l > 170 ? 170 / l : 1; vx = vx * .965 + ax * c * h; vy = vy * .965 + ay * c * h; vz = vz * .965 + az * c * h; p[o] = x + vx * h; p[o + 1] = y + vy * h; p[o + 2] = z + vz * h; }
    for (let it = 0; it < 4; it++) {
      for (let e = 0; e < len.length; e++) { const a = link[e * 2], b = link[e * 2 + 1], fa = free[a] < .02 ? 0 : 1, fb = free[b] < .02 ? 0 : 1; if (!(fa + fb)) continue; const A = a * 3, B = b * 3, dx = p[B] - p[A], dy = p[B + 1] - p[A + 1], dz = p[B + 2] - p[A + 2], d = Math.hypot(dx, dy, dz) + 1e-9, s = (d - len[e]) / d / (fa + fb) * (d > len[e] ? .95 : .35); p[A] += dx * s * fa; p[A + 1] += dy * s * fa; p[A + 2] += dz * s * fa; p[B] -= dx * s * fb; p[B + 1] -= dy * s * fb; p[B + 2] -= dz * s * fb; }
      for (let i = 0; i < N; i++) { const f = free[i]; if (f < .02) continue; const o = i * 3, k2 = .16 * (1 - f) * (1 - f) + .004; let dx = p[o] - t[o], dy = p[o + 1] - t[o + 1], dz = p[o + 2] - t[o + 2]; dx *= 1 - k2; dy *= 1 - k2; dz *= 1 - k2; const dn = dx * tn[o] + dy * tn[o + 1] + dz * tn[o + 2], bk = -this.gap - f * this.sink; if (dn < bk) { const u = bk - dn; dx += tn[o] * u; dy += tn[o + 1] * u; dz += tn[o + 2] * u; } const l = Math.hypot(dx, dy, dz), M = this.maxDrift * f + .004; if (l > M) { const c = M / l; dx *= c; dy *= c; dz *= c; } p[o] = t[o] + dx; p[o + 1] = t[o + 1] + dy; p[o + 2] = t[o + 2] + dz; }
    }
  }
}
