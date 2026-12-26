// Verlet cloth simulated in the runner's frame: world axes, origin at the runner's feet.
import * as THREE from 'three/webgpu';
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), w = new THREE.Vector3();
export class Cloth {
  // pins: function(i, target) -> local position of top-row vertex i. rest(i,j) -> rest position used for lengths.
  constructor({ cols, rows, rest, material, drag = 1, mass = 1, closed = false, thickness = .012 }) {
    this.cols = cols; this.rows = rows; this.drag = drag; this.mass = mass; this.r = thickness; const N = cols * rows;
    this.p = new Float32Array(N * 3); this.q = new Float32Array(N * 3); this.links = []; const id = (i, j) => j * cols + i, v = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const r = rest(i, j); v.push(r); this.p.set([r.x, r.y, r.z], id(i, j) * 3); } this.q.set(this.p);
    const link = (i, j, k, l, s) => { if (k < 0 || k >= cols || l >= rows) return; const A = id(i, j), B = id(k, l); this.links.push(A, B, v[A].distanceTo(v[B]), s); };
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { link(i, j, i + 1, j, 1); link(i, j, i, j + 1, 1); link(i, j, i + 1, j + 1, .5); link(i, j, i - 1, j + 1, .5); link(i, j, i + 2, j, .12); link(i, j, i, j + 2, .18); }
    const g = this.geometry = new THREE.BufferGeometry(), uv = [], ix = []; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) uv.push(i / (cols - 1), 1 - j / (rows - 1));
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) { const o = id(i, j); ix.push(o, o + cols, o + 1, o + 1, o + cols, o + cols + 1); }
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.acc = 0; this.t = Math.random() * 9;
  }
  // pin(i, out), capsules: [{a,b,r}], wind: Vector3 (air velocity relative to runner), jolt: Vector3 (inertial acceleration)
  step(dt, pin, capsules, wind, jolt) {
    this.acc = Math.min(this.acc + dt, .05); const h = 1 / 90; while (this.acc >= h) { this.acc -= h; this.sub(h, pin, capsules, wind, jolt); }
    for (let i = 0; i < this.cols; i++) { pin(i, a); this.p[i * 3] = a.x; this.p[i * 3 + 1] = a.y; this.p[i * 3 + 2] = a.z; } this.normals(); this.geometry.attributes.position.needsUpdate = true;
  }
  sub(h, pin, caps, wind, jolt) {
    const { p, q, cols, rows } = this, N = cols * rows; this.t += h; const nor = this.geometry.attributes.normal.array, W = wind.length();
    for (let i = 0; i < cols; i++) { pin(i, a); p[i * 3] = q[i * 3] = a.x; p[i * 3 + 1] = q[i * 3 + 1] = a.y; p[i * 3 + 2] = q[i * 3 + 2] = a.z; }
    for (let k = cols; k < N; k++) { const o = k * 3, x = p[o], y = p[o + 1], z = p[o + 2];
      // turbulent wind: travelling gusts so ripples run down the fabric
      const gu = 1 + .45 * Math.sin(this.t * 11 + y * 9 + x * 5) + .3 * Math.sin(this.t * 23 - y * 17 + x * 11), side = Math.sin(this.t * 8.3 + y * 12 + x * 6) * W * .16;
      w.set(wind.x * gu + side, wind.y * gu + Math.sin(this.t * 14 + x * 14 + y * 7) * W * .1, wind.z * gu); w.x -= (x - q[o]) / h; w.y -= (y - q[o + 1]) / h; w.z -= (z - q[o + 2]) / h;
      n.set(nor[o], nor[o + 1], nor[o + 2]); const f = n.dot(w) * this.drag, ax = n.x * f + w.x * .32 + jolt.x, ay = n.y * f + w.y * .32 - 9.8 * this.mass + jolt.y, az = n.z * f + w.z * .32 + jolt.z;
      const L = Math.min(1, 160 / Math.hypot(ax, ay, az)), d = .985; const nx = x + (x - q[o]) * d + ax * L * h * h, ny = y + (y - q[o + 1]) * d + ay * L * h * h, nz = z + (z - q[o + 2]) * d + az * L * h * h; q[o] = x; q[o + 1] = y; q[o + 2] = z; p[o] = nx; p[o + 1] = ny; p[o + 2] = nz; }
    for (let it = 0; it < 4; it++) {
      const L = this.links; for (let k = 0; k < L.length; k += 4) { const A = L[k] * 3, B = L[k + 1] * 3, dx = p[B] - p[A], dy = p[B + 1] - p[A + 1], dz = p[B + 2] - p[A + 2], d = Math.hypot(dx, dy, dz) + 1e-9, pa = L[k] < cols ? 0 : 1, pb = L[k + 1] < cols ? 0 : 1, m = pa + pb; if (!m) continue; const e = (d - L[k + 2]) / d * L[k + 3] / m; p[A] += dx * e * pa; p[A + 1] += dy * e * pa; p[A + 2] += dz * e * pa; p[B] -= dx * e * pb; p[B + 1] -= dy * e * pb; p[B + 2] -= dz * e * pb; }
      if (it % 2) for (let k = cols; k < N; k++) { const o = k * 3; for (const s of caps) { a.set(p[o], p[o + 1], p[o + 2]); b.subVectors(s.b, s.a); const t = Math.min(1, Math.max(0, c.subVectors(a, s.a).dot(b) / b.lengthSq())); c.copy(s.a).addScaledVector(b, t); n.subVectors(a, c); const d = n.length(), R = s.r + this.r; if (d < R && d > 1e-6) { n.multiplyScalar(R / d); p[o] = c.x + n.x; p[o + 1] = c.y + n.y; p[o + 2] = c.z + n.z; q[o] += (p[o] - q[o]) * .25; q[o + 1] += (p[o + 1] - q[o + 1]) * .25; q[o + 2] += (p[o + 2] - q[o + 2]) * .25; } } if (p[o + 1] < .015) p[o + 1] = .015; }
    }
  }
  normals() { // central differences; keeps ripples crisp without rebuilding index normals
    const { p, cols, rows } = this, N = this.geometry.attributes.normal, o = N.array; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const l = (j * cols + Math.max(0, i - 1)) * 3, r = (j * cols + Math.min(cols - 1, i + 1)) * 3, u = (Math.max(0, j - 1) * cols + i) * 3, d = (Math.min(rows - 1, j + 1) * cols + i) * 3; a.set(p[r] - p[l], p[r + 1] - p[l + 1], p[r + 2] - p[l + 2]); b.set(p[u] - p[d], p[u + 1] - p[d + 1], p[u + 2] - p[d + 2]); a.cross(b).normalize(); const k = (j * cols + i) * 3; o[k] = a.x; o[k + 1] = a.y; o[k + 2] = a.z; } N.needsUpdate = true;
  }
}
