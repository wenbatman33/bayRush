// Procedural San Francisco row houses. Facade faces +Z at z = 0, body runs to -Z, ground at y = 0.
import { Geo } from './geo.js';
import { rng } from '../config.js';
export const GLASS = [[.03, .035, .045], [.05, .055, .06], [.42, .38, .31], [.30, .28, .25], [.55, .52, .46], [.03, .04, .05]];

// Wall in the local XY plane with rectangular holes, then window joinery inside each hole.
export function wall(g, mat, x0, x1, y0, y1, holes, r, { depth = .2, trim = 'trim' } = {}) {
  const xs = [...new Set([x0, x1, ...holes.flatMap(h => [h.x0, h.x1])])].sort((a, b) => a - b), ys = [...new Set([y0, y1, ...holes.flatMap(h => [h.y0, h.y1])])].sort((a, b) => a - b);
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2; if (holes.some(h => cx > h.x0 && cx < h.x1 && cy > h.y0 && cy < h.y1)) continue;
    g.quad(mat, [xs[i], ys[j], 0], [xs[i + 1], ys[j], 0], [xs[i + 1], ys[j + 1], 0], [xs[i], ys[j + 1], 0], 1, [xs[i], ys[j], xs[i + 1], ys[j + 1]]);
  }
  for (const h of holes) {
    const { x0: a, x1: b, y0: c, y1: d } = h, z = -depth, dim = .62;
    g.quad(trim, [a, c, z], [a, c, 0], [a, d, 0], [a, d, z], dim); g.quad(trim, [b, c, 0], [b, c, z], [b, d, z], [b, d, 0], dim);
    g.quad(trim, [a, d, 0], [b, d, 0], [b, d, z], [a, d, z], .45); g.quad(trim, [a, c, z], [b, c, z], [b, c, 0], [a, c, 0], .95);
    if (h.kind === 'garage') { for (let k = 0; k < 4; k++) { const y = c + (d - c) * k / 4, H = (d - c) / 4; g.box('door', (a + b) / 2, y + .02, z, b - a, H - .04, .06, 'bu'); } if (h.lites) for (let k = 0; k < 4; k++) { const W = (b - a) / 4; g.box('glass', a + W * (k + .5), d - (d - c) / 4 + .12, z + .02, W - .2, (d - c) / 4 - .26, .04, 'blrtu', [GLASS[0]]); } continue; }
    if (h.kind === 'door') { g.box('door', (a + b) / 2, c, z, b - a, d - c - .5, .06, 'bu'); g.box('glass', (a + b) / 2, d - .46, z, b - a, .42, .04, 'b', [GLASS[2]]); g.box('glass', (a + b) / 2, c + 1.1, z + .02, (b - a) * .55, .85, .04, 'blrtu', [GLASS[3]]); g.box('gold', b - .16, c + 1, z + .06, .05, .09, .05); continue; }
    const pane = GLASS[r() * GLASS.length | 0], top = r() < .45 ? GLASS[4] : pane, mid = c + (d - c) * (.5 + r() * .2), t = .055;
    g.quad('glass', [a, c, z], [b, c, z], [b, mid, z], [a, mid, z], [pane, pane, pane, pane], [a, c, b, mid]); g.quad('glass', [a, mid, z], [b, mid, z], [b, d, z], [a, d, z], [top, top, top, top], [a, mid, b, d]);
    // sash: frame, meeting rail, optional muntin
    g.box(trim, a + t / 2, c, z + .03, t, d - c, .06, 'btul'); g.box(trim, b - t / 2, c, z + .03, t, d - c, .06, 'btur'); g.box(trim, (a + b) / 2, c, z + .03, b - a, t, .06, 'blr'); g.box(trim, (a + b) / 2, d - t, z + .03, b - a, t, .06, 'blrt');
    if (h.kind !== 'shop') g.box(trim, (a + b) / 2, (c + d) / 2 - .03, z + .04, b - a, .06, .08, 'blr'); if (h.muntin) g.box(trim, (a + b) / 2, c, z + .03, .04, d - c, .05, 'btu');
    if (h.casing !== false) { const w = .13; g.box(trim, a - w / 2, c, .025, w, d - c, .05, 'bu'); g.box(trim, b + w / 2, c, .025, w, d - c, .05, 'bu'); g.box(trim, (a + b) / 2, c - .1, .06, b - a + .38, .1, .16, 'b'); g.box(trim, (a + b) / 2, d, .04, b - a + .3, .16, .08, 'b'); if (h.hood) g.box(trim, (a + b) / 2, d + .16, .09, b - a + .44, .07, .2, 'b'); }
  }
}
export function cornice(g, x0, x1, y, r, { proj = .55, brackets = true, mat = 'trim' } = {}) {
  const w = x1 - x0, x = (x0 + x1) / 2; g.box(mat, x, y - .62, .05, w, .14, .1, 'b'); g.box(mat, x, y - .16, proj / 2, w + .1, .16, proj, 'b'); g.box(mat, x, y, proj / 2 + .06, w + .24, .13, proj + .12, 'b');
  if (brackets) { const n = Math.max(3, Math.round(w / .85)); for (let i = 0; i < n; i++) { const bx = x0 + w * (i + .5) / n; g.box(mat, bx, y - .5, .17, .13, .34, .34, 'bt', .85); } }
}
// Canted bay: centre face plus two angled cheeks, stacked over floors.
export function bay(g, mat, cx, y0, floors, fh, r, { w = 2.7, proj = .95, hood = true } = {}) {
  const c = w * .56, side = (w - c) / 2, len = Math.hypot(side, proj), an = Math.atan2(proj, side);
  for (let f = 0; f < floors; f++) {
    const y = y0 + f * fh, s = .72, e = fh - .42;
    g.at(cx, 0, proj); wall(g, mat, -c / 2, c / 2, y, y + fh, [{ x0: -c / 2 + .2, x1: c / 2 - .2, y0: y + s, y1: y + e, casing: false }], r); g.pop();
    g.at(cx - w / 2, 0, 0, -an); wall(g, mat, 0, len, y, y + fh, [{ x0: .2, x1: len - .2, y0: y + s, y1: y + e, casing: false }], r); g.pop();
    g.at(cx + c / 2, 0, proj, an); wall(g, mat, 0, len, y, y + fh, [{ x0: .2, x1: len - .2, y0: y + s, y1: y + e, casing: false }], r); g.pop();
    const ring = (yy, h, o, m = 'trim') => { g.box(m, cx, yy, proj / 2 + .02, c + o * 2, h, proj + o * 2, 'b'); g.at(cx, 0, 0); const q = [[-w / 2 - o, 0], [-c / 2 - o * .4, proj + o], [c / 2 + o * .4, proj + o], [w / 2 + o, 0]]; g.quad(m, [q[0][0], yy, 0], [q[1][0], yy, q[1][1]], [q[1][0], yy + h, q[1][1]], [q[0][0], yy + h, 0]); g.quad(m, [q[2][0], yy, q[2][1]], [q[3][0], yy, 0], [q[3][0], yy + h, 0], [q[2][0], yy + h, q[2][1]]); g.quad(m, [q[0][0], yy + h, 0], [q[1][0], yy + h, q[1][1]], [q[2][0], yy + h, q[2][1]], [q[3][0], yy + h, 0]); g.quad(m, [q[3][0], yy, 0], [q[2][0], yy, q[2][1]], [q[1][0], yy, q[1][1]], [q[0][0], yy, 0], .5); g.pop(); };
    ring(y + s - .16, .1, .05); ring(y + fh - .3, .16, .05); if (f === 0) ring(y - .02, .14, .07);
    if (f === floors - 1) ring(y + fh, .16, .14);
  }
}
export function stairs(g, x, w, h, out) { const n = Math.max(3, Math.round(h / .18)); for (let i = 0; i < n; i++) g.box('concrete', x, i * h / n - .0, out - (i + .5) * out / n, w, h / n, out / n + .01, 'bu', .9); for (const s of [-1, 1]) { g.box('concrete', x + s * (w / 2 + .12), -1.5, out / 2, .24, 1.5 + h * .55, out, 'u', .95); g.box('iron', x + s * (w / 2 + .12), h * .55, out - .1, .05, .95, .05); g.box('iron', x + s * (w / 2 + .12), h * .55, .1, .05, 1.2, .05); g.box('iron', x + s * (w / 2 + .12), h * .55 + .95, out / 2, .05, .05, out); } }

export function makeBuilding(i) {
  const r = rng(4000 + i * 37), g = new Geo(), kind = ['italianate', 'gable', 'brick', 'marina', 'italianate', 'shop', 'modern', 'brickshop', 'gable', 'tower'][i % 10];
  const W = { tower: 13, modern: 11.5, brick: 10.5, shop: 9.6, brickshop: 12 }[kind] ?? 7.8 + r() * 1.4, D = 13, fh = 3.25, gf = kind.includes('shop') ? 3.9 : 3.1, floors = { tower: 7, brick: 4, modern: 3, brickshop: 3 }[kind] ?? 2 + (r() * 1.6 | 0), H = gf + floors * fh, a = -W / 2, b = W / 2;
  const mat = kind.startsWith('brick') ? (r() < .5 ? 'brick' : 'brick2') : kind === 'gable' ? 'siding' : kind === 'italianate' ? (r() < .5 ? 'siding' : 'stucco') : 'stucco';
  g.ao = p => Math.min(1, .62 + Math.max(0, p.y + .4) * .22) * (p.y > H - .9 && p.y < H - .1 && p.z < .15 ? .8 : 1);
  const base = mat === 'siding' ? 'trim' : mat;
  // foundations below ground so houses can step down the hill
  g.quad(base, [a, -5, 0], [b, -5, 0], [b, 0, 0], [a, 0, 0], .8); g.quad(base, [a, -5, -D], [a, -5, 0], [a, 0, 0], [a, 0, -D], .8); g.quad(base, [b, -5, 0], [b, -5, -D], [b, 0, -D], [b, 0, 0], .8);
  // side walls with a few windows
  for (const s of [-1, 1]) { g.at(s * W / 2, 0, s < 0 ? -D : 0, s * Math.PI / 2); const hs = []; for (let f = 0; f < floors; f++) for (const x of [3, 9]) if (r() < .75) hs.push({ x0: x - .5, x1: x + .5, y0: gf + f * fh + .9, y1: gf + f * fh + 2.6, casing: false }); wall(g, mat, 0, D, 0, H, hs, r); g.pop(); }
  g.quad(mat, [b, 0, -D], [a, 0, -D], [a, H, -D], [b, H, -D], .8);
  // ground floor
  const holes = []; let door = null;
  if (kind.includes('shop')) { const n = W > 11 ? 3 : 2, dw = 1.3; let x = a + .5; const pw = (W - 1 - dw - .3 * n) / n; for (let k = 0; k < n; k++) { if (k === 1) { holes.push({ x0: x, x1: x + dw, y0: .05, y1: 2.75, kind: 'door' }); x += dw + .3; } holes.push({ x0: x, x1: x + pw, y0: .55, y1: 2.95, kind: 'shop', casing: false, muntin: true }); x += pw + .3; } }
  else if (kind === 'tower') { holes.push({ x0: -1.1, x1: 1.1, y0: .1, y1: 2.6, kind: 'door' }); for (const x of [-4.4, 4.4]) holes.push({ x0: x - 1.2, x1: x + 1.2, y0: .8, y1: 2.5, muntin: true }); }
  else { const flip = r() < .5 ? -1 : 1, gx = flip * W * .2, dx = -flip * W * .29; holes.push({ x0: gx - 1.35, x1: gx + 1.35, y0: .02, y1: 2.35, kind: 'garage', lites: r() < .6 }); door = dx; holes.push({ x0: dx - .55, x1: dx + .55, y0: .75, y1: 3, kind: 'door' }); }
  wall(g, kind === 'modern' ? 'concrete' : base, a, b, 0, gf, holes, r, { depth: .35 });
  if (door !== null) stairs(g, door, 1.25, .75, 1.15);
  if (kind.includes('shop')) { g.box('trim', 0, 3.1, .08, W - .5, .55, .16, 'b'); const n = W > 11 ? 3 : 2; for (let k = 0; k < n; k++) { const x = a + W * (k + .5) / n, w = W / n - .5; g.quad('awning', [x - w / 2, 2.72, 1.25], [x + w / 2, 2.72, 1.25], [x + w / 2, 3.25, .1], [x - w / 2, 3.25, .1], 1, [0, 0, w, 1]); g.quad('awning', [x - w / 2, 2.45, 1.25], [x + w / 2, 2.45, 1.25], [x + w / 2, 2.72, 1.25], [x - w / 2, 2.72, 1.25], .9, [0, 0, w, .3]); g.quad('awning', [x + w / 2, 2.72, 1.25], [x - w / 2, 2.72, 1.25], [x - w / 2, 3.25, .1], [x + w / 2, 3.25, .1], .5, [0, 0, w, 1]); } }
  g.box('trim', 0, gf - .12, .06, W + .06, .2, .12, 'b');
  // upper floors
  const up = []; const bays = kind === 'italianate' || kind === 'gable' ? (W > 8.4 ? [-W * .24, W * .24] : [-W * .2]) : kind === 'shop' ? [-W * .25, W * .25] : kind === 'tower' ? [-4.3, 0, 4.3] : [];
  if (bays.length === 1) for (let f = 0; f < floors; f++) up.push({ x0: W * .27 - .5, x1: W * .27 + .5, y0: gf + f * fh + .7, y1: gf + f * fh + 2.75, hood: true });
  if (kind.startsWith('brick')) { const n = Math.round(W / 2.5); for (let f = 0; f < floors; f++) for (let k = 0; k < n; k++) { const x = a + W * (k + .5) / n; up.push({ x0: x - .55, x1: x + .55, y0: gf + f * fh + .75, y1: gf + f * fh + 2.65, muntin: true, hood: f < floors - 1 }); } }
  if (kind === 'marina') for (let f = 0; f < floors; f++) { up.push({ x0: -2.6, x1: -.2, y0: gf + f * fh + .7, y1: gf + f * fh + 2.6, muntin: true }, { x0: 1.2, x1: 2.4, y0: gf + f * fh + .7, y1: gf + f * fh + 2.6 }); }
  if (kind === 'modern') for (let f = 0; f < floors; f++) { up.push({ x0: a + .6, x1: a + 6, y0: gf + f * fh + .1, y1: gf + f * fh + 2.8, muntin: true, casing: false, kind: 'shop' }, { x0: b - 3.6, x1: b - .8, y0: gf + f * fh + 1, y1: gf + f * fh + 2.6, casing: false, kind: 'shop' }); }
  wall(g, mat, a, b, gf, H, up, r);
  for (const x of bays) bay(g, mat, x, gf + .05, floors, fh - .02, r, { w: kind === 'tower' ? 3 : 2.75 });
  if (kind === 'modern') for (let f = 0; f < floors; f++) { const y = gf + f * fh; g.box('concrete', a + 3.3, y - .1, .75, 5.8, .18, 1.5, 'b'); g.box('iron', a + 3.3, y + 1, 1.46, 5.8, .06, .06); for (let k = 0; k <= 26; k++) g.box('iron', a + .42 + k * .222, y + .08, 1.46, .025, .92, .025, 'tu'); }
  if (kind === 'brick') { // fire escape
    for (let f = 1; f < floors; f++) { const y = gf + f * fh + .35; g.box('iron', 0, y, .6, 3.4, .06, 1.1); g.box('iron', 0, y + .95, 1.13, 3.4, .05, .05); for (const s of [-1.7, 1.7]) g.box('iron', s, y + .95, .6, .05, .05, 1.1); for (let k = 0; k <= 14; k++) g.box('iron', -1.7 + k * .243, y, 1.13, .025, .95, .025, 'tu'); if (f > 1) { g.at(-.2, y - fh, .8); for (const z of [-.2, .2]) { g.push(new (Object.getPrototypeOf(g.m).constructor)().makeRotationZ(-.52)); g.box('iron', 0, 0, z, .06, fh * 1.15, .04); g.pop(); } g.pop(); } } }
  // roofs
  if (kind === 'gable') { const e = .35, ry = H + W * .42; g.tri(mat, [a, H, 0], [b, H, 0], [0, ry, 0]); g.quad('roof', [b + e, H - .2, e], [b + e, H - .2, -D], [0, ry + .1, -D], [0, ry + .1, e]); g.quad('roof', [a - e, H - .2, -D], [a - e, H - .2, e], [0, ry + .1, e], [0, ry + .1, -D]); const L = Math.hypot(W / 2 + e, W * .42 + .3), an = Math.atan2(W * .42 + .3, W / 2 + e); const RZ = t => new (Object.getPrototypeOf(g.m).constructor)().makeRotationZ(t); for (const s of [-1, 1]) { g.at(s * (W / 2 + e), H - .3, e); g.push(RZ(s < 0 ? an : -an)); g.box('trim', -s * L / 2, 0, 0, L, .26, .12); g.pop(); g.pop(); } g.at(0, 0, 0); wall(g, 'trim', -.6, .6, H + .35, H + 1.75, [{ x0: -.42, x1: .42, y0: H + .5, y1: H + 1.6, casing: false }], r, { depth: -.04 }); g.pop(); g.box('trim', 0, H - .16, .1, W + .1, .22, .2, 'b'); }
  else { const pr = kind === 'modern' ? .25 : kind === 'marina' ? .3 : .6; g.quad('dark', [a, H - .05, 0], [b, H - .05, 0], [b, H - .05, -D], [a, H - .05, -D], .9); if (kind === 'marina') { g.quad('tile', [a - .1, H - .1, .7], [b + .1, H - .1, .7], [b + .1, H + .75, -.3], [a - .1, H + .75, -.3]); g.quad('trim', [b, H - .12, 0], [a, H - .12, 0], [a, H - .1, .7], [b, H - .1, .7], .5); g.box(mat, 0, H, -.4, W, .72, .2); } else { cornice(g, a, b, H + .35, r, { proj: pr, brackets: kind !== 'modern', mat: kind === 'brick2' ? 'concrete' : 'trim' }); g.box(mat, 0, H - .3, -.1, W, .7, .2, 'f'); } for (const s of [-1, 1]) g.box(mat, s * (W / 2 - .1), H - .1, -D / 2, .2, .5, D); }
  if (r() < .7) { g.box('brick', b - 1.6, H, -4, .7, 1.7, .9); g.box('concrete', b - 1.6, H + 1.7, -4, .85, .14, 1.05); } if (kind === 'tower' || kind === 'brick') { for (let k = 0; k < 4; k++) g.box('wood', -2 + (k % 2) * 1.5, H, -5 - (k >> 1) * 1.5, .15, 2, .15); g.cyl('darkwood', -1.25, H + 2, -5.75, 1.25, 2.3, 14); g.cyl('roof', -1.25, H + 4.3, -5.75, 1.4, .8, 14, 'y', 1, .05); }
  return { width: W, kind, mat, tints: [mat, mat === 'siding' || mat === 'stucco' ? 'door' : ''], pal: PALETTE[mat], parts: g.build() };
}
export const PALETTE = { siding: [0x8fa3b2, 0xd9b36c, 0xe9e0cd, 0xa9bda6, 0xd99f8c, 0x6f8ca6, 0xc9d3d8, 0xb78f7a], stucco: [0xe8d9b9, 0xd8a889, 0xc7d2d4, 0xe3c27d, 0xb8c4b4, 0xe9e4da, 0xd79a90, 0x8e9fae], brick: [0xffffff, 0xe8d8cc, 0xffe2d2], brick2: [0xffffff, 0xe6dcd4] };
