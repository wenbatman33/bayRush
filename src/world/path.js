// The endless road: a centre line that bends in plan and rolls in height.
// s = metres travelled along it, x = lateral offset (right positive). Net direction is -Z.
import * as THREE from 'three/webgpu';
import { CFG, rng, smooth, hardness, lerp } from '../config.js';
import { ORDER } from './themes.js';
const X = CFG.crossing, m = new THREE.Matrix4();
export class Path {
  constructor(seed = 1, start = 'us') { this.seed = seed; this.first = Math.max(0, ORDER.indexOf(start)); this.blocks = []; }
  block(k) {
    k = Math.max(0, k);
    while (this.blocks.length <= k) {
      const i = this.blocks.length, pb = this.blocks[i - 1], r = rng(this.seed * 977 + i * 131), prev2 = this.blocks[i - 2];
      // 'lombard': brick switchbacks through flower beds. 'street': sweeping S-bends between houses.
      const type = i === 0 ? 'street' : i === 1 ? 'lombard' : pb.type === 'lombard' && prev2?.type === 'lombard' ? 'street' : r() < .56 ? 'lombard' : 'street';
      const lomb = type === 'lombard', n = lomb ? (r() < .3 ? 1.5 : r() < .7 ? 2 : 2.5) : r() < .4 ? 1.5 : 1, s0 = pb ? pb.s0 + pb.len : 0, D = hardness(s0), L = lomb ? lerp(128, 112, D) + r() * 14 : lerp(98, 90, D) + r() * 20, len = Math.round(X + 8 + n * L), A = (lomb ? lerp(1.28, 1.56, D) + r() * .16 : lerp(.56, .86, D) + r() * .18) * (r() < .5 ? -1 : 1);
      const h0 = pb ? pb.h[pb.len] : 0; let g = lomb ? -(.075 + r() * .035) : i === 0 ? -.09 : r() < .6 ? -(.1 + r() * .09) : .06 + r() * .06;
      g *= lerp(.9, 1.3, D); if (h0 < -40) g = lomb ? .06 : .1; if (h0 > 26) g = -.13;
      const h = new Float32Array(len + 1), th = new Float32Array(len + 1), x = new Float64Array(len + 1), z = new Float64Array(len + 1); h[0] = h0; x[0] = pb ? pb.x[pb.len] : 0; z[0] = pb ? pb.z[pb.len] : 0;
      // heading is a sine, squared off a little so the hairpins hold their angle; half-integer runs end on the axis too
      const head = u => { const q = (u - X - 3) / (n * L); if (q <= 0 || q >= 1) return 0; const env = smooth(0, .09 / n, q) * (1 - smooth(1 - .09 / n, 1, q)), v = Math.sin(q * n * 2 * Math.PI); return A * env * Math.sign(v) * Math.pow(Math.abs(v), lomb ? .86 : 1); };
      for (let j = 1; j <= len; j++) { const u = j - .5, t = head(u); th[j] = head(j); h[j] = h[j - 1] + g * smooth(X - 1, X + 11, u) * (1 - smooth(len - 11, len, u)); x[j] = x[j - 1] + Math.sin(t); z[j] = z[j - 1] - Math.cos(t); }
      this.blocks.push({ region: ORDER[(this.first + (i >> 1)) % 3], g, h, th, x, z, s0, len, type, A });
    }
    return this.blocks[k];
  }
  at(s) { let k = this.last ?? 0; let b = this.block(k); while (s >= b.s0 + b.len) b = this.block(++k); while (k > 0 && s < b.s0) b = this.block(--k); this.last = k; return b; }
  index(s) { this.at(s); return this.last; }
  sample(s, a) { const b = this.at(s), u = Math.max(0, s - b.s0), j = Math.min(b.len - 1, Math.floor(u)), v = b[a]; return v[j] + (v[j + 1] - v[j]) * (u - j); }
  h(s) { return s < 0 ? 0 : this.sample(s, 'h'); }
  heading(s) { return s < 0 ? 0 : this.sample(s, 'th'); }               // positive turns right
  curve(s) { return (this.heading(s + 1.5) - this.heading(s - 1.5)) / 3; } // 1 / radius, signed
  slope(s) { return (this.h(s + 0.75) - this.h(s - 0.75)) / 1.5; }
  isCrossing(s) { return s - this.at(Math.max(0, s)).s0 < X; }
  region(s) { return this.at(Math.max(0, s)).region; }
  type(s) { return this.at(Math.max(0, s)).type; }
  tight(a, b) { let k = 0; for (let s = Math.max(0, a); s <= b; s += 3) k = Math.max(k, Math.abs(this.curve(s))); return k; }
  // world position of (x, s); y is left to the caller
  point(x, s, out, y = 0) { const t = this.heading(s), px = s < 0 ? 0 : this.sample(s, 'x'), pz = s < 0 ? -s : this.sample(s, 'z'); return out.set(px + Math.cos(t) * x, y, pz + Math.sin(t) * x); }
  frame(s, out = m) { const t = this.heading(s); return out.makeRotationY(-t).setPosition(s < 0 ? 0 : this.sample(s, 'x'), 0, s < 0 ? -s : this.sample(s, 'z')); }
  // a matrix written for a straight road (position x, y, -s) bent onto the real one
  bend(M) { const s = -M.elements[14]; M.elements[14] = 0; M.premultiply(this.frame(s)); M.s = s; return M; }
}
