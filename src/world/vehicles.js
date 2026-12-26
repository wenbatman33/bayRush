// Street traffic and road-works, all original designs. Front faces +Z, wheels on y = 0, centred in z.
import * as THREE from 'three/webgpu';
import { Geo } from './geo.js';
const GL = [[.05, .06, .07]];
export const CABLE = { L: 8.8, W: 2.08, H: 3.12 }, TRUCK = { L: 7.4, W: 2.1, H: 3.12 }, RAMP = { L: 6.2 };
export function cableCar() {
  const g = new Geo(), { L, W } = CABLE, hw = W / 2, z0 = -L / 2, z1 = L / 2, enc = 4.7; // enclosed rear, open front
  g.ao = p => Math.min(1, .55 + p.y * .4);
  g.box('dark', 0, .28, 0, W - .3, .3, L - .5); g.box('wood', 0, .56, 0, W, .1, L);
  for (const z of [-2.7, -1.5, 1.7, 2.9]) for (const s of [-1, 1]) { g.cyl('iron', s * .74, .3, z, .3, .12, 18, 'x'); g.cyl('steel', s * .81, .3, z, .16, .03, 14, 'x'); }
  g.box('iron', 0, .22, z1 - .3, W - .5, .1, .25); g.box('iron', 0, .22, z0 + .3, W - .5, .1, .25);
  // enclosed cabin
  const c = z0 + enc / 2; for (const s of [-1, 1]) {
    g.box('paint1', s * (hw - .04), .66, c, .08, .86, enc); g.box('gold', s * (hw + .005), .78, c, .012, .03, enc - .16); g.box('gold', s * (hw + .005), 1.36, c, .012, .03, enc - .16); g.box('cream', s * (hw - .02), 1.5, c, .13, .09, enc);
    const n = 6; for (let i = 0; i <= n; i++) g.box('wood', s * (hw - .05), 1.55, z0 + .06 + i * (enc - .12) / n, .09, 1.02, .11); for (let i = 0; i < n; i++) { const zz = z0 + .06 + (i + .5) * (enc - .12) / n, w = (enc - .12) / n - .1; g.box('glass', s * (hw - .06), 1.57, zz, .02, .98, w, 'tu', GL); }
    g.box('paint1', s * (hw - .04), 2.55, c, .1, .16, enc);
    g.box('gold', s * (hw + .008), 1.0, c, .012, .16, 1.5);
  }
  for (const z of [z0 + .04, z0 + enc - .04]) { g.box('paint1', 0, .66, z, W - .1, .86, .08); g.box('cream', 0, 1.5, z, W - .06, .09, .12); for (const x of [-.95, -.33, .33, .95]) g.box('wood', x, 1.55, z, .1, 1.02, .09); for (const x of [-.64, 0, .64]) g.box('glass', x, 1.57, z, .54, .98, .02, 'tu', GL); g.box('paint1', 0, 2.55, z, W - .1, .16, .1); }
  // open front: benches, posts, dash
  const f0 = z0 + enc, fL = L - enc; for (const s of [-1, 1]) { g.box('wood', s * .42, 1.02, f0 + fL / 2 - .2, .46, .07, fL - .9); g.box('wood', s * .2, 1.1, f0 + fL / 2 - .2, .06, .62, fL - .9); g.box('paint1', s * .42, .66, f0 + fL / 2 - .2, .4, .36, fL - .95); for (let i = 1; i <= 4; i++) { const z = f0 + i * fL / 4 - .1; g.cyl('gold', s * (hw - .08), .66, z, .028, 1.95, 8); } g.box('wood', s * (hw + .1), .42, f0 + fL / 2, .26, .06, fL - .3); }
  g.box('paint1', 0, .66, z1 - .07, W - .1, .98, .1); g.box('gold', 0, .8, z1 - .01, W - .4, .03, .015); g.box('gold', 0, 1.5, z1 - .01, W - .4, .03, .015); g.box('cream', 0, 1.62, z1 - .07, W, .08, .16);
  for (const x of [-.98, -.34, .34, .98]) g.box('wood', x, 1.7, z1 - .08, .08, .9, .08); for (const x of [-.66, 0, .66]) g.box('glass', x, 1.7, z1 - .08, .56, .88, .015, 'tu', GL);
  g.cyl('gold', 0, 1.16, z1 + .06, .19, .16, 20, 'z'); g.cyl('lamp', 0, 1.16, z1 + .15, .155, .02, 20, 'z'); for (const x of [-.78, .78]) g.cyl('lamp', x, 2.62, z1 + .02, .06, .04, 12, 'z');
  g.cyl('tail', -.7, 1.0, z0 - .03, .07, .04, 12, 'z'); g.cyl('tail', .7, 1.0, z0 - .03, .07, .04, 12, 'z');
  // roof with clerestory
  g.box('cream', 0, 2.7, 0, W + .16, .1, L + .2); g.box('paint1', 0, 2.62, 0, W + .1, .09, L + .1); g.box('wood', 0, 2.8, 0, W - .7, .2, L - 1.1); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) g.box('glass', s * ((W - .7) / 2 + .005), 2.83, -L / 2 + 1.05 + i * .84, .02, .13, .6, 'tu', GL); g.box('cream', 0, 3, 0, W - .5, .12, L - .8); g.box('gold', 0, 2.74, z1 + .1, W, .03, .02);
  return g.build();
}
export function boxTruck() {
  const g = new Geo(), { L, W } = TRUCK, hw = W / 2; g.ao = p => Math.min(1, .5 + p.y * .4);
  const bl = 5, bz = -L / 2 + bl / 2; g.box('truck', 0, .82, bz, W, 2.3, bl, 'lr'); for (const s of [-1, 1]) { const x = s * hw, a = [x, .82, bz - s * -bl / 2], b = [x, .82, bz + s * -bl / 2]; g.quad('livery', a, b, [b[0], 3.12, b[2]], [a[0], 3.12, a[2]], 1, [0, 0, 1, 1]); } for (const s of [-1, 1]) { g.box('steel', s * (hw - .02), .8, bz, .07, .07, bl + .04); g.box('steel', s * (hw - .02), 3.06, bz, .07, .07, bl + .04); for (const z of [bz - bl / 2, bz + bl / 2]) g.box('steel', s * (hw - .02), .8, z, .07, 2.33, .07); }
  for (let k = 0; k < 6; k++) g.box('steel', 0, .92 + k * .35, bz - bl / 2 - .02, W - .24, .32, .03); g.box('iron', 0, .5, bz - bl / 2 - .08, W, .14, .16); for (const s of [-1, 1]) g.box('tail', s * .85, .68, bz - bl / 2 - .03, .2, .1, .04);
  g.box('dark', 0, .45, 0, 1.2, .4, L - .5);
  const z0 = bz + bl / 2 + .08, z1 = L / 2; const pr = [[z0, .55], [z1, .55], [z1, 1.28], [z1 - .32, 1.42], [z1 - .85, 2.42], [z0, 2.5]];
  for (const s of [-1, 1]) for (let i = 1; i < pr.length - 1; i++) { const A = [s * .98, pr[0][1], pr[0][0]], B = [s * .98, pr[i][1], pr[i][0]], C = [s * .98, pr[i + 1][1], pr[i + 1][0]]; s > 0 ? g.tri('truck', A, C, B) : g.tri('truck', A, B, C); }
  for (let i = 1; i < pr.length - 1; i++) { const [a, b] = [pr[i], pr[i + 1]], m = i === 3 ? 'glass' : 'truck', w = .98; g.quad(m, [-w, a[1], a[0]], [w, a[1], a[0]], [w, b[1], b[0]], [-w, b[1], b[0]], m === 'glass' ? [GL[0], GL[0], GL[0], GL[0]] : 1); }
  for (const s of [-1, 1]) { g.box('glass', s * .985, 1.42, z0 + .62, .02, .8, .8, 'tu', GL); g.box('dark', s * 1.12, 1.45, z1 - .75, .2, .32, .1); g.box('lamp', s * .72, .82, z1 + .01, .34, .2, .03); }
  g.box('dark', 0, .8, z1 + .01, .9, .3, .03); g.box('iron', 0, .4, z1 + .04, 2, .22, .14);
  for (const z of [-L / 2 + 1.2, L / 2 - 1.05]) for (const s of [-1, 1]) { g.cyl('rubber', s * .88, .45, z, .45, .3, 22, 'x'); g.cyl('steel', s * 1.02, .45, z, .24, .05, 16, 'x'); }
  return g.build();
}
export function ramp(h) { // loading ramp climbing toward -Z (the way the player runs)
  const g = new Geo(), L = RAMP.L, W = 2.1, z0 = L / 2, z1 = -L / 2; g.quad('darkwood', [-W / 2, .03, z0], [W / 2, .03, z0], [W / 2, h, z1], [-W / 2, h, z1], 1); g.quad('darkwood', [W / 2, -.06, z0], [-W / 2, -.06, z0], [-W / 2, h - .1, z1], [W / 2, h - .1, z1], .5);
  for (const s of [-1, 1]) { const x = s * W / 2; const q = [[x, -.08, z0], [x, h - .12, z1], [x, h + .05, z1], [x, .07, z0]]; g.quad('warn', ...(s > 0 ? q : [q[1], q[0], q[3], q[2]])); g.box('steel', x * .92, 0, z1 + .15, .09, h - .1, .09); g.box('steel', x * .92, 0, 0, .09, h * .48, .09); }
  g.box('steel', 0, h * .5, z1 + .15, W * .9, .07, .07); for (let i = 1; i < 9; i++) { const t = i / 9; g.box('steel', 0, .03 + (h - .03) * t, z0 + (z1 - z0) * t, W - .1, .03, .05); } return g.build();
}
export function gate() { // road-works gantry: slide under
  const g = new Geo(); for (const s of [-1, 1]) { g.box('steel', s * 1.08, 0, 0, .08, 2.5, .08); g.box('steel', s * 1.08, 0, 0, .1, .07, 1.1); g.at(s * 1.08, 0, 0); for (const t of [-1, 1]) g.quad('steel', [-.03, 0, t * .5], [.03, 0, t * .5], [.03, .9, 0], [-.03, .9, 0]); g.pop(); g.cyl('lamp', s * 1.08, 2.5, 0, .08, .14, 10); }
  g.box('warn', 0, 1.34, 0, 2.2, .3, .07); g.box('warn', 0, 1.72, 0, 2.2, .3, .07); g.box('sign', 0, 2.08, .0, 1.5, .42, .05); return g.build();
}
export function chevron(k) { // black-on-yellow curve arrow, k = 1 points +X, -1 points -X
  const g = new Geo(); g.box('steel', 0, -.5, -.03, .06, 1.1, .05); g.box('dark', 0, .32, -.012, .84, .84, .02); g.box('signY', 0, .36, 0, .76, .76, .02, 'b');
  for (const s of [-1, 1]) for (const x of [-.2, .08]) { const y = .74, a = [k * (x - .06), y - s * .3, .014], b = [k * (x + .14), y - s * .3, .014], c = [k * (x + .3), y, .014], d = [k * (x + .1), y, .014]; s * k > 0 ? g.quad('dark', a, b, c, d) : g.quad('dark', d, c, b, a); } return g.build();
}
export function delineator() { const g = new Geo(); g.cyl('postW', 0, 0, 0, .042, .82, 8, 'y', 1, .036); g.cyl('postO', 0, .52, 0, .046, .15, 8); g.cyl('dark', 0, 0, 0, .085, .04, 8); return g.build(); }
export const GRIND = { L: 7.2, H: .46 };
export function grindRail() { const g = new Geo(), { L, H } = GRIND; g.cyl('steel', 0, H - .045, 0, .045, L, 12, 'z'); for (let i = 0; i < 5; i++) { const z = -L / 2 + .3 + i * (L - .6) / 4; g.cyl('iron', 0, 0, z, .03, H - .05, 8); g.box('iron', 0, 0, z, .3, .02, .16); } for (const s of [-1, 1]) g.cyl('paintRed', 0, H - .045, s * (L / 2 - .12), .05, .24, 12, 'z'); return g.build(); }
export function skateboard() { // nose towards -Z, wheels on y = 0
  const g = new Geo(), L = .82, W = .208, y0 = .098, N = 22, T = .013, at = (z) => { const a = Math.max(0, Math.abs(z) - .27), k = a * a * 1.9 + a * .12; return y0 + k; }, hw = z => { const a = Math.max(0, Math.abs(z) - (L / 2 - W / 2)); return Math.sqrt(Math.max(0, (W / 2) ** 2 - a * a)) || .004; };
  for (let i = 0; i < N; i++) { const a = -L / 2 + L * i / N, b = -L / 2 + L * (i + 1) / N, A = hw(a), B = hw(b), ya = at(a), yb = at(b), v = z => z / L + .5;
    g.quad('grip', [-B, yb + T, b], [B, yb + T, b], [A, ya + T, a], [-A, ya + T, a]); { const P = g.part('deckart'), o = P.p.length / 3; g.quad('deckart', [-A, ya, a], [A, ya, a], [B, yb, b], [-B, yb, b]); P.u.splice(o * 2, 8, .5 - A / W, v(a), .5 + A / W, v(a), .5 + B / W, v(b), .5 - B / W, v(b)); }
    for (const s of [-1, 1]) { const q = [[s * A, ya, a], [s * B, yb, b], [s * B, yb + T, b], [s * A, ya + T, a]]; g.quad('wood', ...(s < 0 ? q : [q[1], q[0], q[3], q[2]])); } }
  for (const z of [-.215, .215]) { g.box('steel', 0, .07, z, .055, .03, .085); g.box('steel', 0, .036, z, .15, .026, .032); g.cyl('steel', 0, .03, z, .006, .235, 8, 'x'); for (const s of [-1, 1]) { g.cyl('wheel', s * .098, .03, z, .03, .036, 18, 'x'); g.cyl('steel', s * .1172, .03, z, .011, .003, 10, 'x'); } for (const x of [-.022, .022]) for (const k of [-.026, .026]) g.box('steel', x, y0 + T, z + k, .007, .002, .007); }
  return g.build();
}
export function barricade() { const g = new Geo(); for (const s of [-1, 1]) for (const t of [-1, 1]) { g.at(s * .92, 0, 0, 0, t * .24); g.box('trim', 0, 0, 0, .09, 1, .05); g.pop(); } for (const z of [.13, -.13]) { g.box('warn', 0, .62, z * .9, 2.1, .22, .04); g.box('warn', 0, .3, z * 1.5, 2.1, .18, .04); } for (const s of [-1, 1]) g.cyl('lamp', s * .8, .93, 0, .075, .13, 10); return g.build(); }
export function wedgeCoin() { const g = new THREE.CylinderGeometry(.3, .3, .065, 28).rotateX(Math.PI / 2); return g; }

// ---- regional street furniture
export function stoneWall() { const g = new Geo(); g.ao = p => Math.min(1, .55 + Math.max(0, p.y) * .7); g.box('stone', 0, -.5, 0, 2, 1.2, .5, 'u'); g.box('cutstone', 0, .7, 0, 2, .11, .62); return g.build(); }
export function guardRail() { const g = new Geo(); g.box('white', 0, 0, -.06, .11, .78, .11); for (const [y, z] of [[.44, .03], [.5, .06], [.56, .035], [.62, .06], [.68, .03]]) g.box('white', 0, y, z, 2, .06, .05, 'lr', y === .56 ? .7 : 1); return g.build(); }
export function bollard() { const g = new Geo(); g.cyl('stone', 0, 0, 0, .13, .7, 10, 'y', 1, .1); g.add('cutstone', new THREE.SphereGeometry(.115, 10, 6).translate(0, .72, 0)); return g.build(); }
export function redPost() { const g = new Geo(); g.cyl('vermilion', 0, 0, 0, .05, .8, 8); g.cyl('white', 0, .56, 0, .053, .1, 8); g.cyl('dark', 0, 0, 0, .09, .04, 8); return g.build(); }
export function vending() { const g = new Geo(), C = ['geranium', 'signY', 'shutterG', 'white', 'postO', 'paintBlue']; g.box('paint1', 0, .06, 0, 1.05, 1.84, .74); g.box('dark', 0, 0, 0, .95, .06, .65); g.quad('glowwin', [-.44, .96, .375], [.44, .96, .375], [.44, 1.78, .375], [-.44, 1.78, .375], 1, [0, 0, .2, .4]); for (let r = 0; r < 3; r++) for (let q = 0; q < 6; q++) g.cyl(C[(q * 5 + r * 2) % 6], -.37 + q * .148, 1.02 + r * .26, .385, .046, .19, 7); g.box('dark', 0, .26, .37, .78, .28, .02, 'b'); g.box('steel', .36, .66, .375, .14, .2, .02, 'b'); return g.build(); }
export function portal() { // steel gateway into the American blocks
  const g = new Geo(), W = 14.8; for (const s of [-1, 1]) { const x = s * W / 2; for (const z of [-.55, .55]) g.box('bridge', x, -3, z, .8, 13.4, .34); for (let k = 0; k < 6; k++) g.box('bridge', x, .4 + k * 1.75, 0, .56, .3, 1); g.box('concrete', x, -3, 0, 1.3, 3.7, 1.8); g.box('bridge', x, 10.4, 0, 1, .4, 1.6); } for (const [y, h] of [[5.6, .9], [8.9, 1.1]]) { g.box('bridge', 0, y, 0, W - .4, .22, 1.1); g.box('bridge', 0, y + h, 0, W - .4, .22, 1.1); const n = 12; for (let k = 0; k < n; k++) { const x = -W / 2 + .6 + (W - 1.2) * (k + .5) / n; for (const z of [-.45, .45]) { g.push(new THREE.Matrix4().makeRotationZ(k % 2 ? .75 : -.75).setPosition(x, y + h / 2 + .1, z)); g.box('bridge', 0, -h * .62, 0, .13, h * 1.24, .09); g.pop(); } } } return g.build(); }
export const lanternGeo = () => { const L = new THREE.SphereGeometry(.24, 12, 8); L.scale(1, 1.2, 1); return L; };
