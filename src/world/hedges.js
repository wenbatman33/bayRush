// Clipped hedges, loose bushes and wall creepers built from leaf cards over a dark core.
import * as THREE from 'three/webgpu';
import { rng } from '../config.js';
export function leafClump({ n, size, shape, seed }) { // shape(r) -> {p, n}
  const r = rng(seed), P = [], N = [], U = [], C = [], I = [], q = new THREE.Quaternion(), a = new THREE.Vector3(), z = new THREE.Vector3(0, 0, 1), t = new THREE.Vector3();
  for (let k = 0; k < n; k++) { const s = shape(r), f = size * (.75 + r() * .5); t.copy(s.n).add(a.set(r() - .5, r() - .2, r() - .5).multiplyScalar(1.1)).normalize(); q.setFromUnitVectors(z, t).multiply(new THREE.Quaternion().setFromAxisAngle(z, r() * 6.28)); const o = P.length / 3, sh = (.55 + .45 * Math.min(1, Math.max(0, s.p.y / (s.h ?? 1)))) * (.82 + r() * .36);
    for (const [x, y, u, v] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) { a.set(x * f / 2, y * f / 2, 0).applyQuaternion(q).add(s.p); P.push(a.x, a.y, a.z); a.copy(s.n).lerp(t, .25).normalize(); N.push(a.x, a.y, a.z); U.push(u, v); C.push(sh * (.95 + r() * .1), sh, sh * .9); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const boxShape = (w, h, d) => r => { const A = [w * d, 2 * w * h, 2 * d * h], t = r() * (A[0] + A[1] + A[2]), x = (r() - .5) * w, z = (r() - .5) * d, y = r() * h; if (t < A[0]) return { p: V(x, h, z), n: V(0, 1, 0), h }; if (t < A[0] + A[1]) { const s = r() < .5 ? 1 : -1; return { p: V(x, y, s * d / 2), n: V(0, .15, s), h }; } const s = r() < .5 ? 1 : -1; return { p: V(s * w / 2, y, z), n: V(s, .15, 0), h }; };
export const domeShape = (R, H) => r => { const f = r() * 6.28, c = r(), s = Math.sqrt(1 - c * c), k = .82 + r() * .2; const n = V(s * Math.cos(f), c, s * Math.sin(f)); return { p: V(n.x * R * k, n.y * H * k + .05, n.z * R * k), n, h: H }; };
export const creeperShape = (w, h) => r => { const x = (r() - .5) * w * (1 - .35 * r()), y = Math.pow(r(), .8) * h * (1 - .55 * Math.abs(x) / (w / 2) * r()); return { p: V(x, y, r() * .1), n: V((r() - .5) * .6, .25, 1), h }; };
