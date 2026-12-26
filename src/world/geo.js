// Small modelling kit: accumulate quads and boxes per material, UVs in metres, baked vertex AO.
import * as THREE from 'three/webgpu';
const v = () => new THREE.Vector3();
export class Geo {
  constructor() { this.parts = {}; this.m = new THREE.Matrix4(); this.stack = []; this.ao = null; }
  push(m) { this.stack.push(this.m.clone()); this.m.multiply(m); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  at(x, y, z, ry = 0, rx = 0) { return this.push(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z)); }
  part(k) { return this.parts[k] ??= { p: [], n: [], u: [], c: [], i: [] }; }
  // a,b,c,d counter-clockwise seen from the front
  quad(mat, a, b, c, d, col = 1, uv) {
    const P = this.part(mat), o = P.p.length / 3, q = [a, b, c, d].map(p => v().fromArray(p));
    const lu = q[0].distanceTo(q[1]), lv = q[0].distanceTo(q[3]);
    const uo = uv ?? [a[0] + a[2], a[1], a[0] + a[2] + lu, a[1] + lv];
    q.forEach(p => p.applyMatrix4(this.m));
    const n = v().subVectors(q[1], q[0]).cross(v().subVectors(q[3], q[0])).normalize();
    const U = [[uo[0], uo[1]], [uo[2], uo[1]], [uo[2], uo[3]], [uo[0], uo[3]]];
    q.forEach((p, i) => { P.p.push(p.x, p.y, p.z); P.n.push(n.x, n.y, n.z); P.u.push(...U[i]); let k = typeof col === 'number' ? col : col.length === 1 ? col[0] : col[i] ?? 1; if (this.ao && !Array.isArray(k)) k *= this.ao(p, n); if (Array.isArray(k)) P.c.push(...k); else P.c.push(k, k, k); });
    P.i.push(o, o + 1, o + 2, o, o + 2, o + 3); return this;
  }
  tri(mat, a, b, c, col = 1) {
    const P = this.part(mat), o = P.p.length / 3, raw = [a, b, c], q = raw.map(p => v().fromArray(p).applyMatrix4(this.m));
    const n = v().subVectors(q[1], q[0]).cross(v().subVectors(q[2], q[0])).normalize();
    q.forEach((p, i) => { P.p.push(p.x, p.y, p.z); P.n.push(n.x, n.y, n.z); P.u.push(raw[i][0] + raw[i][2], raw[i][1]); P.c.push(col, col, col); }); P.i.push(o, o + 1, o + 2); return this;
  }
  // box centred at x,z and sitting on y; skip = faces to leave out (string of f b l r t u)
  box(mat, x, y, z, w, h, d, skip = '', col = 1) {
    const X = x - w / 2, Y = y, Z = z - d / 2, A = x + w / 2, B = y + h, C = z + d / 2, s = f => !skip.includes(f);
    if (s('f')) this.quad(mat, [X, Y, C], [A, Y, C], [A, B, C], [X, B, C], col);
    if (s('b')) this.quad(mat, [A, Y, Z], [X, Y, Z], [X, B, Z], [A, B, Z], col);
    if (s('l')) this.quad(mat, [X, Y, Z], [X, Y, C], [X, B, C], [X, B, Z], col, [Z, Y, C, B]);
    if (s('r')) this.quad(mat, [A, Y, C], [A, Y, Z], [A, B, Z], [A, B, C], col, [Z, Y, C, B]);
    if (s('t')) this.quad(mat, [X, B, C], [A, B, C], [A, B, Z], [X, B, Z], col, [X, Z, A, C]);
    if (s('u')) this.quad(mat, [X, Y, Z], [A, Y, Z], [A, Y, C], [X, Y, C], col, [X, Z, A, C]);
    return this;
  }
  cyl(mat, x, y, z, r, h, seg = 10, axis = 'y', col = 1, r2 = r) {
    const g = new THREE.CylinderGeometry(r2, r, h, seg, 1); if (axis === 'x') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2);
    g.translate(x, axis === 'y' ? y + h / 2 : y, z); return this.add(mat, g, col);
  }
  add(mat, g, col = 1) {
    const P = this.part(mat), o = P.p.length / 3, a = g.attributes, nm = new THREE.Matrix3().getNormalMatrix(this.m), p = v();
    for (let i = 0; i < a.position.count; i++) { p.fromBufferAttribute(a.position, i).applyMatrix4(this.m); P.p.push(p.x, p.y, p.z); p.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); P.n.push(p.x, p.y, p.z); P.u.push(a.uv.getX(i), a.uv.getY(i)); P.c.push(col, col, col); }
    const ix = g.index; if (ix) for (let i = 0; i < ix.count; i++) P.i.push(o + ix.getX(i)); else for (let i = 0; i < a.position.count; i++) P.i.push(o + i);
    return this;
  }
  build() {
    const out = {};
    for (const [k, P] of Object.entries(this.parts)) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(P.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(P.c, 3)); g.setIndex(P.i); out[k] = g;
    }
    return out;
  }
}
