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
  const T = TYPES[type], g = new Geo(), h = T.L / 2, hw = T.W / 2, suv = type === 'suv', RC = .26, RB = .11; // RC 平面轉角半徑、RB 上下緣圓角
  const emit = (m, P, ix) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(P.length / 3 * 2).fill(0), 2)); q.setIndex(ix); q.computeVertexNormals(); g.add(m, q); };
  const grid = (cols, rows, at, key) => { const P = [], ix = {}; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) P.push(...at(i, j)); for (let i = 0; i < cols - 1; i++) for (let j = 0; j < rows - 1; j++) { const m = key(i, j); if (!m) continue; const o = i * rows + j; (ix[m] ??= []).push(o, o + 1, o + rows, o + 1, o + rows + 1, o + rows); }
    const all = new THREE.BufferGeometry(); all.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); all.setIndex(Object.values(ix).flat()); all.computeVertexNormals(); for (const m in ix) { const q = new THREE.BufferGeometry(); q.setAttribute('position', all.attributes.position); q.setAttribute('normal', all.attributes.normal); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(P.length / 3 * 2).fill(0), 2)); q.setIndex(ix[m]); g.add(m, q); } };
  // ---- 下車身：沿 z 排列的剖面；輪拱處把側面下緣往上挖空
  const wz = [h - .86, -h + .84], RA = T.r + .065, round = (d, r) => d >= r ? 0 : 1 - Math.sqrt(Math.max(0, 1 - ((r - d) / r) ** 2));
  const top = z => { const u = z / h; return z > T.ws[0] ? lerp(T.hood, T.belt, 1 - smooth(T.ws[0], h * .95, z)) - .09 * smooth(.72, 1, u) : z < T.rear[1] ? T.boot - .05 * smooth(.86, 1, -u) : lerp(T.boot, T.belt, smooth(T.rear[1], T.ws[0], z)); };
  const wid = z => hw * (1 - .075 * Math.pow(Math.abs(z / h), 4)), low = z => { let b = .2 + .05 * Math.pow(Math.abs(z / h), 6); for (const c of wz) { const d = Math.abs(z - c); if (d <= RA) b = Math.max(b, T.r + .02 + Math.sqrt(RA * RA - d * d)); } return b; };
  const side = z => { const d = h - Math.abs(z), w = wid(z) - RC * round(d, RC), k = RB * round(d, RB), t = top(z) - k, b = low(z) + k; return [[0, b], [w * .9, b], [w * .982, b + .035], [w * .997, lerp(b, t, .3)], [w, lerp(b, t, .52)], [w * .992, lerp(b, t, .7)], [w * .972, lerp(b, t, .76)], [w * .945, t - .045], [w * .885, t - .01], [w * .72, t + .008], [w * .36, t + .022], [0, t + .027]]; };
  const sec = z => { const q = side(z); return [...q, ...q.slice(1, -1).reverse().map(([x, y]) => [-x, y]), q[0]]; }, R = sec(0).length;
  const zs = (() => { const L = [], n = hi ? 16 : 10, c = hi ? 7 : 4, a = hi ? 16 : 9; for (let i = 0; i <= n; i++) L.push(lerp(-h + RC, h - RC, i / n)); for (let i = 0; i <= c; i++) for (const e of [-1, 1]) L.push(e * (h - RC * (1 - Math.sin(i / c * Math.PI / 2)))); for (const w of wz) { for (let i = 0; i <= a; i++) L.push(w - RA * Math.cos(i / a * Math.PI)); L.push(w - RA - .004, w + RA + .004); } L.sort((x, y) => x - y); return L.filter((z, i) => !i || z - L[i - 1] > 1e-4); })();
  grid(zs.length, R, (i, j) => { const [x, y] = sec(zs[i])[j]; return [x, y, zs[i]]; }, (i, j) => j <= 1 || j >= R - 3 ? 'dark' : 'carpaint');
  for (const s of [-1, 1]) { const S = sec(s * h).slice(0, -1), n = S.length, P = [0, (S[0][1] + S[11][1]) / 2, s * (h + .012)], ix = []; S.forEach(([x, y]) => P.push(x, y, s * h)); S.forEach((_, i) => { const a = i + 1, b = (i + 1) % n + 1; s > 0 ? ix.push(0, a, b) : ix.push(0, b, a); }); emit('carpaint', P, ix); }
  // 車身表面查詢：側面在 (z, y) 的寬度、車頭車尾在 x 的深度，讓燈具與飾條貼合曲面
  const sx = (z, y) => { const q = side(z); for (let i = 1; i < q.length - 1; i++) if (y >= q[i][1] && y <= q[i + 1][1]) return lerp(q[i][0], q[i + 1][0], (y - q[i][1]) / (q[i + 1][1] - q[i][1] || 1)); return q[1][0]; };
  const W0 = wid(h), ez = x => h - RC * round(W0 - Math.abs(x), RC);
  // 車頭（e=1）或車尾（e=-1）的貼面：x0..x1，上下緣由函式決定
  const face = (m, e, x0, x1, lo, up, off = .008, n = hi ? 10 : 6) => { for (const s of x0 < 0 ? [1] : [-1, 1]) { const P = [], ix = []; for (let i = 0; i <= n; i++) { const u = i / n, x = lerp(x0, x1, u), a = lo(u), b = up(u), z = ez(x) + off, k = off * smooth(W0 - RC, W0, Math.abs(x)); for (const [y, d] of [[a, -off * .9], [a + .008, 0], [b - .008, 0], [b, -off * .9]]) P.push(s * (x + k * Math.sign(x)), y, e * (z + d)); } for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const o = i * 4 + j; s * e > 0 ? ix.push(o, o + 4, o + 1, o + 1, o + 4, o + 5) : ix.push(o, o + 1, o + 4, o + 1, o + 5, o + 4); } emit(m, P, ix); } };
  // 側面細線：沿 (z, y) 折線貼著車身走
  const seam = (m, pts, w, off = .003) => { for (const s of [-1, 1]) { const P = [], ix = []; pts.forEach(([z, y], i) => { const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nz = -(q[1] - p[1]) / l * w / 2, ny = (q[0] - p[0]) / l * w / 2; for (const k of [-1, 1]) P.push(s * (sx(z + nz * k, y + ny * k) + off), y + ny * k, z + nz * k); if (i) { const o = (i - 1) * 2; s > 0 ? ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) : ix.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } }); emit(m, P, ix); } };
  const line = (z0, y0, z1, y1, n = 6) => Array.from({ length: n + 1 }, (_, i) => [lerp(z0, z1, i / n), lerp(y0, y1, i / n)]);

  // ---- 座艙：測站落在窗柱邊緣，玻璃與烤漆才切得乾淨
  const [w0, w1] = T.ws, [r0, r1] = T.rear, mid = (w1 + r0) / 2, st = [r1, lerp(r1, r0, .25), lerp(r1, r0, .5), lerp(r1, r0, .75), r0, r0 + .09, lerp(r0 + .09, mid - .035, .5), mid - .035, mid + .035, lerp(mid + .035, w1 - .07, .5), w1 - .07, w1, lerp(w1, w0, .2), lerp(w1, w0, .4), lerp(w1, w0, .6), lerp(w1, w0, .8), w0];
  const rise = z => z > w1 ? 1 - smooth(w1 - .16, w0 + .1, z) * 1.04 : z < r0 ? 1 - smooth(-r0 - .14, -r1 + .08, -z) * 1.04 : 1, roofAt = z => lerp(top(z) - .02, T.roof - .05 * Math.pow((z - mid) / 1.5, 2), Math.max(0, rise(z)));
  const gs = z => { const y1 = roofAt(z), b = top(z) - .03, bw = wid(z) * .9, tw = lerp(bw, hw * .7, Math.max(0, rise(z))), s = [[bw, b], [lerp(bw, tw, .1), lerp(b, y1, .13)], [lerp(bw, tw, .4), lerp(b, y1, .5)], [lerp(bw, tw, .8), lerp(b, y1, .85)], [tw * .975, lerp(b, y1, .94)], [tw * .92, lerp(b, y1, .985)], [tw * .8, y1 + .006], [tw * .4, y1 + .021], [0, y1 + .025]]; return [...s, ...s.slice(0, -1).reverse().map(([x, y]) => [-x, y])]; }, GR = gs(0).length;
  grid(st.length, GR, (i, j) => { const [x, y] = gs(st[i])[j]; return [x, y, st[i]]; }, (i, j) => { const z = (st[i] + st[i + 1]) / 2, k = Math.min(j, GR - 2 - j); if (z > w1 || z < r0) return k >= 6 ? 'carglass' : k === 5 ? 'dark' : 'carpaint'; if (k === 1 || k === 2) return Math.abs(z - mid) < .036 || z < r0 + .09 || z > w1 - .07 ? 'dark' : 'carglass'; return k === 0 || k === 3 ? 'dark' : 'carpaint'; });
  // 窗線飾條
  for (const s of [-1, 1]) { const n = 8, P = [], ix = []; for (let i = 0; i <= n; i++) { const z = lerp(r0 + .02, w1 - .02, i / n), [x, y] = gs(z)[1]; for (const d of [-.011, .011]) P.push(s * (x + .006), y + d, z); if (i) { const o = (i - 1) * 2; s > 0 ? ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) : ix.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } } emit(suv ? 'dark' : 'steel', P, ix); }

  // ---- 車輪：旋轉成形的胎壁與輪框，加上五支雙幅
  const seg = hi ? 28 : 16, lathe = (m, prof, s, x, z) => { const q = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg); q.rotateZ(-Math.PI / 2); if (s < 0) q.rotateY(Math.PI); q.translate(x, T.r, z); g.add(m, q); };
  for (const z of wz) for (const s of [-1, 1]) { const r = T.r, x = s * (wid(z) - .125), rr = r * .7; lathe('rubber', [[r * .6, -.1], [r * .93, -.1], [r, -.07], [r, .07], [r * .965, .098], [r * .84, .112], [rr, .1]], s, x, z); lathe('steel', [[rr, .1], [rr * .985, .108], [rr * .93, .104], [rr * .9, .07]], s, x, z); lathe('dark', [[rr * .92, .072], [rr * .86, .02], [.001, .02]], s, x, z);
    for (let k = 0; k < 5; k++) for (const o of [-.16, .16]) { g.push(new THREE.Matrix4().makeRotationX(k * Math.PI * .4 + o).setPosition(x + s * .078, r, z)); g.box('steel', 0, rr * .16, 0, .026, rr * .79, rr * .1, 'u'); g.pop(); } g.cyl('steel', x + s * .08, r, z, rr * .2, .04, 12, 'x'); g.cyl('dark', x + s * .101, r, z, rr * .11, .004, 10, 'x'); }
  // 輪拱唇邊
  for (const c of wz) { const n = hi ? 16 : 9, W = suv ? .05 : .022; for (const s of [-1, 1]) { const P = [], ix = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI, z0 = c - RA * Math.cos(a), y0 = T.r + .02 + RA * Math.sin(a), z1 = c - (RA + W) * Math.cos(a), y1 = T.r + .02 + (RA + W) * Math.sin(a), x = wid(c) + .006; P.push(s * (x - .03), y0, z0, s * x, y0 + .002, z0, s * (x - .004), y1, z1); if (i) for (let j = 0; j < 2; j++) { const o = (i - 1) * 3 + j; s > 0 ? ix.push(o, o + 1, o + 3, o + 1, o + 4, o + 3) : ix.push(o, o + 3, o + 1, o + 1, o + 3, o + 4); } } emit(suv ? 'dark' : 'carpaint', P, ix); } }

  // ---- 側面：門縫、腰線、側裙、把手、後照鏡
  const yb = T.belt - .05, ys = .3, zA = w1 + .12, zC = Math.max(r0 + .02, wz[1] + RA + .06); for (const z of [zA, mid, zC]) seam('dark', line(z, ys, z, yb), .009); seam('dark', line(zC, ys, zA, ys, 10), .009); seam('dark', line(wz[1] + RA + .04, .235, wz[0] - RA - .04, .235, 10), .075, .008); if (suv) seam('dark', line(zC, .4, zA, .4, 10), .05, .012);
  for (const s of [-1, 1]) { for (const z of [mid + .16, zC + .16]) { const y = T.belt - .15, x = sx(z, y); g.box('dark', s * (x + .002), y - .018, z, .006, .036, .16); g.box('steel', s * (x + .018), y - .009, z, .018, .02, .15); }
    const m = new THREE.SphereGeometry(1, hi ? 14 : 8, hi ? 10 : 6); m.scale(.1, .07, .06); m.translate(s * (hw + .06), T.belt + .07, w0 - .36); g.add('carpaint', m); g.box('dark', s * (hw - .03), T.belt - .015, w0 - .35, .14, .035, .05); g.box('steel', s * (hw + .06), T.belt + .025, w0 - .424, .15, .09, .006, 'flrtu'); }

  // ---- 車頭：貼合曲面的頭燈、水箱罩、下氣壩、霧燈、車牌
  const ht = top(h) - RB, K = v => () => v, xo = W0 - .012, xi = W0 - .4;
  face('dark', 1, xi - .02, xo, u => ht - .135 + .03 * u, u => ht + .012 + .012 * u, .006); face('headlamp', 1, xi + .01, xo - .02, u => ht - .022 + .01 * u, u => ht - .002 + .01 * u, .013); face('steel', 1, xi + .03, xi + .25, K(ht - .108), K(ht - .036), .011); for (const s of [-1, 1]) for (const x of [xi + .1, xi + .23]) { g.cyl('headlamp', s * x, ht - .072, ez(x) + .012, .03, .014, 14, 'z'); }
  face('dark', 1, -xi + .03, xi - .03, K(ht - (suv ? .2 : .15)), K(ht + .005), .007); for (let k = 0; k < 3; k++) g.box('steel', 0, ht - .125 + k * .045 - (suv ? .03 : 0), h + .012, (xi - .05) * 2, .012, .012); g.cyl('steel', 0, ht - .068, h + .022, .042, .014, 16, 'z');
  face('dark', 1, -W0 + .14, W0 - .14, K(.27), K(.37), .008); g.box('trim', 0, .385, h + .02, .34, .11, .012); seam('dark', line(h - RC - .02, .42, h - RC - .02, top(h - RC) - .06), .007);
  // ---- 車尾：環繞尾燈（紅燈＋倒車燈）、行李箱縫、下擾流、排氣管
  const bt = top(-h) - RB; face('dark', -1, W0 - .42, xo, K(bt - .2), K(bt - .02), .006); face('tail', -1, W0 - .3, xo - .015, K(bt - .185), K(bt - .035), .014); face('headlamp', -1, W0 - .405, W0 - .315, K(bt - .185), K(bt - .035), .013);
  face('dark', -1, -W0 + .1, W0 - .1, K(.25), K(.36), .008); face('dark', -1, -W0 + .43, W0 - .43, K(bt - .262), K(bt - .254), .004); g.box('steel', 0, bt - .06, -h - .018, .52, .022, .016); g.box('trim', 0, bt - .225, -h - .02, .34, .13, .012); g.cyl('steel', 0, bt + .002, -h - .014, .035, .012, 14, 'z'); for (const s of suv ? [-1, 1] : [1]) g.cyl('steel', s * .5, .235, -h + .02, .035, .12, 12, 'z');
  // 雨刷與鯊魚鰭天線
  for (const x of [-.32, .22]) g.push(new THREE.Matrix4().makeRotationY(.12).setPosition(x, top(w0) + .022, w0 - .03)).box('dark', 0, 0, 0, .46, .012, .016).pop(); g.box('carpaint', 0, roofAt(r0 + .2) + .02, r0 + .2, .03, .05, .12);
  return { parts: g.build(), L: T.L, H: T.roof };
}
export const CAR_COLORS = [0xf2f3f4, 0xe9e9e6, 0xaeb4b8, 0x7d858b, 0x16181b, 0x20262e, 0x123a6b, 0x8c1a17, 0x2f4a3c, 0xc7b28a, 0x5a7f9c, 0xb9471f];
