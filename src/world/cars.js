// Parked and blocking cars, lofted from station curves. Front faces +Z.
import * as THREE from 'three/webgpu';
import { Geo } from './geo.js';
import { smooth, lerp } from '../config.js';
const TYPES = {
  sedan: { L: 4.6, W: 1.82, belt: .93, hood: .86, boot: 1.0, roof: 1.43, ws: [1.02, .28], rear: [-1.0, -1.72], r: .33 },
  suv: { L: 4.5, W: 1.9, belt: 1.07, hood: 1.02, boot: 1.1, roof: 1.74, ws: [1.05, .5], rear: [-1.75, -2.1], r: .38 },
  hatch: { L: 3.95, W: 1.74, belt: .95, hood: .9, boot: 1.0, roof: 1.5, ws: [.98, .3], rear: [-1.25, -1.78], r: .31 },
};
export function makeCar(type, hi = true) {
  const T = TYPES[type], g = new Geo(), h = T.L / 2, hw = T.W / 2, out = {};
  const grid = (cols, rows, at, key, skip) => { const P = [], ix = {}, V = []; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const p = at(i, j); P.push(...p); V.push(0, 0); } for (let i = 0; i < cols - 1; i++) for (let j = 0; j < rows - 1; j++) { const m = key(i, j); if (!m) continue; const o = i * rows + j; (ix[m] ??= []).push(o, o + 1, o + rows, o + 1, o + rows + 1, o + rows); }
    const all = new THREE.BufferGeometry(); all.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); all.setIndex(Object.values(ix).flat()); all.computeVertexNormals(); for (const m in ix) { const q = new THREE.BufferGeometry(); q.setAttribute('position', all.attributes.position); q.setAttribute('normal', all.attributes.normal); q.setAttribute('uv', new THREE.Float32BufferAttribute(V, 2)); q.setIndex(ix[m]); g.add(m, q, m === 'carglass' ? 1 : 1); } };
  // lower body: closed ring of points per station
  const N = hi ? 34 : 18, top = z => { const u = z / h; return z > T.ws[0] ? lerp(T.hood, T.belt, 1 - smooth(T.ws[0], h * .95, z)) - .16 * smooth(.8, 1, u) : z < T.rear[1] ? T.boot - .1 * smooth(.86, 1, -u) : lerp(T.boot, T.belt, smooth(T.rear[1], T.ws[0], z)); };
  const wid = z => hw * (1 - .17 * Math.pow(Math.abs(z / h), 5) - .02 * Math.pow(z / h, 2)), low = z => .2 + .12 * Math.pow(Math.abs(z / h), 6);
  const sec = z => { const w = wid(z), t = top(z), b = low(z), s = [[0, b], [w * .86, b], [w * .985, b + .12], [w * 1.0, lerp(b, t, .42)], [w * .992, lerp(b, t, .62)], [w * .975, lerp(b, t, .8)], [w * .93, t - .035], [w * .82, t], [w * .4, t + .022], [0, t + .03]]; return [...s, ...s.slice(1, -1).reverse().map(([x, y]) => [-x, y]), s[0]]; };
  const R = sec(0).length, zs = Array.from({ length: N }, (_, i) => -h * Math.cos(Math.PI * i / (N - 1)) * (1)); 
  grid(N, R, (i, j) => { const [x, y] = sec(zs[i])[j]; return [x, y, zs[i]]; }, () => 'carpaint');
  for (const s of [-1, 1]) { const S = sec(s * h).slice(0, -1), P = [0, (S[0][1] + S[9][1]) / 2, s * h + s * .03], sh = new THREE.BufferGeometry(), v = [...P], ix = []; S.forEach(([x, y]) => v.push(x, y, s * h)); S.forEach((_, i) => { const a = i + 1, b = (i + 1) % S.length + 1; s > 0 ? ix.push(0, a, b) : ix.push(0, b, a); }); sh.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); sh.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(v.length / 3 * 2).fill(0), 2)); sh.setIndex(ix); sh.computeVertexNormals(); g.add('carpaint', sh); }
  // greenhouse: stations sit on pillar edges so glass and paint split cleanly
  const [w0, w1] = T.ws, [r0, r1] = T.rear, mid = (w1 + r0) / 2, st = [r1, lerp(r1, r0, .5), r0 + .0, r0 + .12, mid - .45, mid - .05, mid + .05, w1 - .12, w1, lerp(w1, w0, .33), lerp(w1, w0, .66), w0];
  const rise = z => z > w1 ? 1 - smooth(w1 - .12, w0 + .1, z) * 1.04 : z < r0 ? 1 - smooth(-r0 - .1, -r1 + .08, -z) * 1.04 : 1; const roofAt = z => lerp(top(z) - .02, T.roof - .05 * Math.pow((z - mid) / 1.6, 2), Math.max(0, rise(z)));
  const gs = z => { const y1 = roofAt(z), b = top(z) - .03, bw = wid(z) * .9, tw = lerp(bw, hw * .7, Math.max(0, rise(z))), s = [[bw, b], [lerp(bw, tw, .12), lerp(b, y1, .1)], [lerp(bw, tw, .85), lerp(b, y1, .84)], [tw * .97, lerp(b, y1, .95)], [tw * .8, y1], [0, y1 + .025]]; return [...s, ...s.slice(0, -1).reverse().map(([x, y]) => [-x, y])]; };
  grid(st.length, 11, (i, j) => { const [x, y] = gs(st[i])[j]; return [x, y, st[i]]; }, (i, j) => { const z = (st[i] + st[i + 1]) / 2, side = j === 1 || j === 8, topc = j >= 4 && j <= 5; if (z > w1 || z < r0) return topc || j === 3 || j === 6 ? 'carglass' : 'carpaint'; if (side) return Math.abs(z - mid) < .05 || z < r0 + .12 || z > w1 - .12 ? 'dark' : 'carglass'; return 'carpaint'; });
  // wheels, arches, trim, lights
  const wz = [h - .86, -h + .84]; for (const z of wz) for (const s of [-1, 1]) { g.cyl('dark', s * (hw - .085), T.r + .02, z, T.r + .075, .19, 26, 'x'); g.cyl('rubber', s * (hw - .09), T.r, z, T.r, .225, 26, 'x'); g.cyl('steel', s * (hw + .018), T.r, z, T.r * .66, .02, 20, 'x'); g.cyl('dark', s * (hw + .03), T.r, z, T.r * .2, .012, 12, 'x'); for (let k = 0; k < 5; k++) { g.push(new THREE.Matrix4().makeRotationX(k * Math.PI * .4).setPosition(s * (hw + .03), T.r, z)); g.box('dark', 0, T.r * .24, 0, .008, T.r * .36, .055); g.pop(); } }
  for (const s of [-1, 1]) { g.box('dark', s * (hw * .995), .27, 0, .03, .1, T.L - 2.15); g.box('dark', s * (hw + .004), T.belt * .62, .12, .012, .012, 2.0); for (const z of [.86, -.02, -.86]) g.box('dark', s * hw * .997, .36, z, .012, T.belt - .42, .012); for (const z of [.12, -.74]) g.box('steel', s * (hw + .012), T.belt - .16, z, .025, .025, .15); g.box('carpaint', s * (hw + .1), T.belt + .02, w0 - .28, .17, .13, .1); g.box('steel', s * (hw + .1), T.belt + .03, w0 - .335, .14, .1, .01);
    g.box('headlamp', s * (hw * .64), T.hood - .28, h - .045, .4, .13, .1); g.box('tail', s * (hw * .68), T.boot - .3, -h + .04, .34, .15, .1); }
  g.box('dark', 0, T.hood - .34, h - .02, hw * .78, .17, .08); g.box('dark', 0, .3, h - .02, hw * 1.35, .14, .07); g.box('dark', 0, .28, -h + .02, hw * 1.35, .14, .07); g.box('trim', 0, .56, -h - .01, .32, .16, .02); g.box('trim', 0, .46, h + .035, .32, .14, .02); g.box('steel', 0, T.boot - .13, -h + .0, .5, .02, .03);
  return { parts: g.build(), L: T.L, H: T.roof };
}
export const CAR_COLORS = [0xf2f3f4, 0xe9e9e6, 0xaeb4b8, 0x7d858b, 0x16181b, 0x20262e, 0x123a6b, 0x8c1a17, 0x2f4a3c, 0xc7b28a, 0x5a7f9c, 0xb9471f];
