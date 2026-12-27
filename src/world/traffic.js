// 各地區的大車：巴士與貨車。車頂統一 3.12 公尺、頂面平整，可以從斜坡衝上去踩。
// 車頭朝 +Z，輪子貼 y = 0，前後置中。全部為原創設計，路線與商號皆為虛構。
import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Geo } from './geo.js';
import { canvasTex } from './materials.js';
export const ROOF = 3.12, SIZE = { schoolbus: 8.8, citybus: 8.8, citybusA: 8.8, tourbus: 8.8, mover: 7.4, market: 7, pickup: 6.2 };
const W = 2.1, HW = W / 2;

// 車身貼字：每列一種，[文字, 底色, 字色]
const ROWS = [['SCHOOL BUS', '#f2ab12', '#17171a'], ['22  BAY HILLS', '#0c0d10', '#ffb02e'], ['CITY TOUR', '#0c0d10', '#ffe9b8'], ['307  燈籠街', '#0c0d10', '#ffb02e'], ['EASY  MOVE', '#f4f1e8', '#d8450f'], ['FRESH MARKET', '#efe3c4', '#2f5d3a'], ['晨光果菜', '#f2efe6', '#1d5a8c'], ['STOP', '#c4161c', '#ffffff']];
export function busArt() {
  const t = canvasTex(1024, 1024, (c, w, h) => { const H = h / ROWS.length; ROWS.forEach(([s, bg, fg], i) => { c.fillStyle = bg; c.fillRect(0, i * H, w, H); c.fillStyle = fg; c.font = `900 ${H * .7}px "Arial Black", "PingFang TC", "Noto Sans TC", Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, w / 2, (i + .54) * H, w * .9); }); });
  return t;
}
const label = i => [0, 1 - (i + 1) / ROWS.length + .004, 1, 1 - i / ROWS.length - .004];
// 圓角方塊，y 為底部
const rbox = (g, m, x, y, z, w, h, d, r = .12, seg = 3) => g.add(m, new RoundedBoxGeometry(w, h, d, seg, r).translate(x, y + h / 2, z), m === 'white' ? .84 : 1);
// 車窗：斜向漸層模擬天空反光；沿最薄的軸朝外貼一片
const pane = (g, x, y, z, w, h, d) => {
  const lo = [.035, .045, .055], mid = [.1, .125, .15], hi = [.27, .33, .39], C = [lo, mid, hi, mid], Y = y + h;
  if (w < d) { const s = Math.sign(x), X = x + s * w / 2, a = z + s * d / 2, b = z - s * d / 2; g.quad('glass', [X, y, a], [X, y, b], [X, Y, b], [X, Y, a], C, [0, 0, 0, 0]); }
  else { const s = Math.sign(z), Z = z + s * d / 2, a = x - s * w / 2, b = x + s * w / 2; g.quad('glass', [a, y, Z], [b, y, Z], [b, Y, Z], [a, Y, Z], C, [0, 0, 0, 0]); }
};
// 貼在車尾（e=-1）或車頭（e=1）的字牌
const plate = (g, i, e, x, y, z, w, h) => { const a = [x - e * w / 2, y, z], b = [x + e * w / 2, y, z]; g.quad('busart', a, b, [b[0], y + h, z], [a[0], y + h, z], 1, label(i)); };
// 貼在側面（s=1 為 +X）的字牌
const sidePlate = (g, i, s, x, y, z, w, h) => { const a = [s * x, y, z + s * w / 2], b = [s * x, y, z - s * w / 2]; g.quad('busart', a, b, [b[0], y + h, b[2]], [a[0], y + h, a[2]], 1, label(i)); };
function wheels(g, zs, r = .43) {
  for (const z of zs) for (const s of [-1, 1]) {
    g.cyl('dark', s * (HW - .1), r + .02, z, r + .1, .215, 24, 'x'); g.cyl('rubber', s * (HW - .12), r, z, r, .28, 24, 'x');
    g.cyl('steel', s * (HW + .012), r, z, r * .58, .03, 18, 'x'); g.cyl('dark', s * (HW + .022), r, z, r * .4, .03, 16, 'x'); g.cyl('steel', s * (HW + .034), r, z, r * .2, .04, 10, 'x');
  }
}
const mirrors = (g, z, y, m = 'dark') => { for (const s of [-1, 1]) { g.box('dark', s * (HW + .05), y + .3, z, .16, .04, .04); rbox(g, m, s * (HW + .13), y - .1, z, .11, .4, .15, .04, 2); } };
const lamps = (g, z, y, x = .78, h = .2) => { for (const s of [-1, 1]) { rbox(g, 'dark', s * x, y - .03, z - .02, .44, h + .06, .06, .025, 2); g.box('headlamp', s * (x + .06), y, z + .012, .2, h, .02); g.box('lamp', s * (x - .12), y + .02, z + .012, .1, h - .04, .02); } };
const rears = (g, z, y, h = .34) => { for (const s of [-1, 1]) { rbox(g, 'dark', s * .86, y - .03, z + .015, .22, h + .06, .05, .02, 2); g.box('tail', s * .86, y + h * .36, z - .012, .16, h * .64, .02); g.box('postO', s * .86, y + h * .17, z - .012, .16, h * .16, .02); g.box('headlamp', s * .86, y, z - .012, .16, h * .14, .02); } };
const plateNo = (g, z) => g.box('trim', 0, .62, z, .4, .15, .02);

// ---- 美國：黃色校車（平頭），整排小窗、黑色護條
export function schoolBus() {
  const g = new Geo(), L = SIZE.schoolbus, h = L / 2; g.ao = p => Math.min(1, .6 + p.y * .3);
  rbox(g, 'paint1', 0, .42, 0, W, ROOF - .42, L, .2, 4); g.box('dark', 0, .3, 0, W - .16, .2, L - .4); rbox(g, 'white', 0, ROOF - .1, 0, W - .5, .1, L - .6, .04, 2);
  const n = 8, z0 = -h + .5, z1 = h - 1.55, p = (z1 - z0) / n;
  for (const s of [-1, 1]) {
    for (const y of [.86, 1.24, 1.6]) g.box('dark', s * (HW + .008), y, -.1, .03, y > 1.5 ? .05 : .075, L - .75);
    for (let i = 0; i < n; i++) { const z = z0 + p * (i + .5); g.box('dark', s * (HW + .001), 1.72, z, .016, .86, p - .1); pane(g, s * (HW + .006), 1.76, z, .016, .78, p - .18); g.box('dark', s * (HW + .012), 2.13, z, .014, .035, p - .16); }
  }
  // 右側車門、左側停車牌
  g.box('dark', -(HW + .002), .58, h - .95, .018, 2.02, .9); for (const k of [-1, 1]) pane(g, -(HW + .008), .74, h - .95 + k * .215, .018, 1.76, .36);
  g.box('dark', HW + .002, 1.72, h - .95, .016, .86, .86); pane(g, HW + .006, 1.76, h - .95, .016, .78, .78); g.cyl('paintRed', HW + .04, 1.42, h - 1.75, .23, .03, 8, 'x'); sidePlate(g, 7, 1, HW + .058, 1.35, h - 1.75, .34, .14);
  // 車頭
  rbox(g, 'dark', 0, 1.42, h - .02, W - .3, 1.12, .06, .025, 2); for (const s of [-1, 1]) pane(g, s * .435, 1.47, h + .006, .83, 1.02, .02); plate(g, 0, 1, 0, 2.66, h + .012, 1.15, .24);
  g.box('dark', 0, .84, h + .004, .9, .42, .02); for (let i = 0; i < 4; i++) g.box('steel', 0, .88 + i * .09, h + .014, .82, .03, .02); lamps(g, h, .92);
  // 車尾：逃生門、警示燈
  g.box('dark', 0, .8, -h - .002, .82, 1.76, .016); g.box('paint1', 0, .83, -h - .007, .76, 1.7, .016); pane(g, 0, 1.62, -h - .014, .6, .78, .016); pane(g, 0, .98, -h - .014, .6, .42, .016); g.box('steel', .28, 1.47, -h - .02, .14, .04, .03);
  for (const s of [-1, 1]) { g.box('dark', s * .7, 1.6, -h - .002, .46, .8, .016); pane(g, s * .7, 1.64, -h - .009, .4, .72, .016); } plate(g, 0, -1, 0, 2.68, -h - .012, 1.15, .24); rears(g, -h, .86);
  for (const e of [-1, 1]) for (const s of [-1, 1]) { g.cyl('dark', s * .84, 2.8, e * (h - .01), .12, .06, 14, 'z'); g.cyl('tail', s * .84, 2.8, e * (h + .02), .085, .03, 14, 'z'); }
  for (const e of [-1, 1]) rbox(g, 'dark', 0, .42, e * h, W - .04, .26, .2, .06, 2); plateNo(g, -h - .115); wheels(g, [-2.35, 2.35]); mirrors(g, h - .1, 1.95); return g.build();
}

// ---- 市區公車：整片深色車窗、低地板、LED 路線牌（美國與亞洲共用車體，路線牌不同）
export function cityBus(row = 1) {
  const g = new Geo(), L = SIZE.citybus, h = L / 2; g.ao = p => Math.min(1, .6 + p.y * .3);
  rbox(g, 'paint1', 0, .3, 0, W, 1.12, L, .17, 3); rbox(g, 'white', 0, 1.2, 0, W - .012, ROOF - 1.2, L - .012, .2, 4); g.box('dark', 0, .22, 0, W - .16, .2, L - .4);
  for (const s of [-1, 1]) {
    g.box('dark', s * (HW - .002), 1.36, 0, .02, 1.3, L - .5); const doors = s < 0 ? [h - .85, -.2] : [], n = 6, p = (L - .7) / n;
    for (let i = 0; i < n; i++) { const z = -h + .35 + p * (i + .5); pane(g, s * (HW + .006), 1.44, z, .014, 1.14, p - .05); g.box('dark', s * (HW + .012), 2.2, z, .012, .03, p - .05); }
    for (const z of doors) { g.box('dark', s * (HW + .012), .4, z, .02, 2.22, 1.16); for (const k of [-1, 1]) pane(g, s * (HW + .02), .5, z + k * .275, .02, 2.02, .48); }
    g.box('white', s * (HW + .004), .98, 0, .012, .07, L - .5); sidePlate(g, row, s, HW + .022, 2.36, s < 0 ? 1.7 : 2.6, 1.3, .2);
  }
  // 車頭：大片擋風玻璃與路線牌
  rbox(g, 'dark', 0, 1.1, h - .03, W - .14, 1.92, .07, .03, 2); pane(g, 0, 1.18, h + .004, W - .26, 1.34, .014); g.box('dark', 0, 1.18, h + .013, .025, 1.34, .012); plate(g, row, 1, 0, 2.6, h + .012, 1.6, .3); lamps(g, h, .72); g.box('dark', 0, .5, h + .004, 1.1, .16, .02);
  // 車尾：小後窗、引擎散熱格柵
  rbox(g, 'dark', 0, 1.62, -h + .03, W - .3, 1.24, .07, .03, 2); pane(g, 0, 1.7, -h - .004, W - .46, .74, .014); plate(g, row, -1, 0, 2.52, -h - .012, 1.3, .24); g.box('dark', 0, .72, -h - .004, 1.24, .68, .014); for (let i = 0; i < 7; i++) g.box('iron', 0, .76 + i * .09, -h - .016, 1.16, .035, .02); rears(g, -h, .84, .5); g.box('tail', 0, 2.86, -h - .008, .5, .05, .02);
  for (const e of [-1, 1]) rbox(g, 'dark', 0, .28, e * (h - .02), W - .06, .2, .14, .05, 2); plateNo(g, -h - .02); wheels(g, [-2.3, 2.55], .44); mirrors(g, h + .02, 2.2);
  rbox(g, 'white', 0, ROOF - .06, -1.4, 1.4, .07, 2.2, .03, 2); rbox(g, 'white', 0, ROOF - .06, 1.7, 1.2, .07, 1.2, .03, 2); return g.build();
}

// ---- 歐洲：觀光巴士，高腰線、一體式車窗、下方行李艙
export function tourBus() {
  const g = new Geo(), L = SIZE.tourbus, h = L / 2; g.ao = p => Math.min(1, .6 + p.y * .3);
  rbox(g, 'paint1', 0, .3, 0, W, ROOF - .3, L, .24, 5); g.box('dark', 0, .22, 0, W - .16, .2, L - .4);
  for (const s of [-1, 1]) {
    rbox(g, 'dark', s * (HW - .03), 1.6, -.02, .08, 1.12, L - .56, .035, 2); const n = 5, p = (L - .74) / n; for (let i = 0; i < n; i++) pane(g, s * (HW + .008), 1.67, -h + .36 + p * (i + .5), .014, .98, p - .03);
    for (let i = 0; i < 3; i++) { const z = -1.15 + i * 1.15; g.box('dark', s * (HW + .001), .5, z, .008, .78, 1.1); g.box('paint1', s * (HW + .003), .515, z, .01, .75, 1.075); g.box('steel', s * (HW + .012), .6, z, .014, .03, .2); }
    g.box('gold', s * (HW + .004), 1.44, 0, .012, .05, L - .55); g.box('cream', s * (HW + .004), 1.34, 0, .012, .07, L - .55);
  }
  g.box('dark', -(HW + .004), .45, h - .72, .016, 2.2, .8); pane(g, -(HW + .012), .55, h - .72, .016, 2, .68);
  rbox(g, 'dark', 0, 1.12, h - .04, W - .12, 1.86, .09, .035, 2); pane(g, 0, 1.2, h + .008, W - .26, 1.42, .014); plate(g, 2, 1, 0, 2.66, h + .014, 1.2, .24); lamps(g, h, .74); g.box('gold', 0, .93, h + .006, .5, .05, .02);
  rbox(g, 'dark', 0, 1.7, -h + .04, W - .3, .98, .09, .035, 2); pane(g, 0, 1.78, -h - .008, W - .44, .82, .014); plate(g, 2, -1, 0, 1.3, -h - .008, 1.3, .26); g.box('dark', 0, .8, -h - .004, 1.2, .4, .014); for (let i = 0; i < 4; i++) g.box('iron', 0, .84 + i * .09, -h - .016, 1.12, .035, .02); rears(g, -h, .82, .46);
  for (const e of [-1, 1]) rbox(g, 'dark', 0, .28, e * (h - .02), W - .08, .2, .14, .05, 2); plateNo(g, -h - .02); wheels(g, [-2.35, 2.45], .45); mirrors(g, h + .04, 2.1, 'paint1');
  rbox(g, 'dark', 0, ROOF - .05, -.6, 1.3, .06, 3.4, .025, 2); return g.build();
}

// ---- 貨車共用的平頭駕駛室與底盤；z1 為車頭，回傳貨斗前緣
function cab(g, L, len, h, m = 'paint1') {
  const z1 = L / 2, z = z1 - len / 2; rbox(g, m, 0, .5, z, W - .1, h - .5, len, .16, 3); g.box('dark', 0, .4, 0, 1.2, .3, L - .3);
  rbox(g, 'dark', 0, 1.32, z1 - .03, W - .3, h - 1.52, .08, .035, 2); pane(g, 0, 1.38, z1 + .012, W - .42, h - 1.64, .014); g.box('dark', 0, .84, z1 + .002, .96, .26, .02); for (let i = 0; i < 3; i++) g.box('steel', 0, .87 + i * .075, z1 + .014, .88, .025, .02); lamps(g, z1, .86); rbox(g, 'dark', 0, .4, z1 + .02, W - .06, .28, .18, .05, 2);
  for (const s of [-1, 1]) { const x = s * (HW - .05); g.box('dark', x + s * .002, 1.36, z + .04, .012, h - 1.62, len * .62); pane(g, x + s * .008, 1.4, z + .04, .014, h - 1.7, len * .55); g.box('dark', x + s * .002, .7, z - len * .28, .008, h - .95, .012); g.box('steel', x + s * .012, 1.2, z - len * .2, .02, .035, .16); }
  mirrors(g, z1 - .16, 1.6); return z1 - len;
}
const rearFrame = (g, z) => { rbox(g, 'iron', 0, .48, z - .03, W, .14, .14, .04, 2); rears(g, z - .03, .64, .22); plateNo(g, z - .11); };

// ---- 美國：搬家貨車，貨廂前端蓋過駕駛室
export function movingTruck() {
  const g = new Geo(), L = SIZE.mover, h = L / 2; g.ao = p => Math.min(1, .6 + p.y * .3); const z = cab(g, L, 1.85, 2.34, 'white'), b0 = -h + .06, bl = z - .06 - b0, bz = b0 + bl / 2;
  rbox(g, 'white', 0, .8, bz, W, ROOF - .8, bl, .05, 2); rbox(g, 'white', 0, 2.36, z + .62, W, ROOF - 2.36, 1.45, .05, 2);
  for (const s of [-1, 1]) { g.box('paint1', s * (HW + .004), .92, bz, .012, .5, bl - .14); g.box('paint1', s * (HW + .004), 1.5, bz, .012, .07, bl - .14); sidePlate(g, 4, s, HW + .008, 1.72, bz, 3.7, .76); for (const y of [.8, 3.02]) g.box('steel', s * (HW + .002), y, bz, .03, .07, bl); }
  for (const s of [-1, 1]) g.box('steel', s * (HW - .05), .82, b0 - .01, .09, 2.26, .04); g.box('steel', 0, 2.98, b0 - .01, W, .1, .04); g.box('paint1', 0, .86, b0 - .004, W - .2, 2.1, .02); for (let i = 1; i < 6; i++) g.box('dark', 0, .86 + i * .35, b0 - .016, W - .2, .014, .01); g.box('steel', 0, 1.02, b0 - .03, .3, .05, .04); plate(g, 4, -1, 0, 2.2, b0 - .02, 1.6, .42);
  plate(g, 4, 1, 0, 2.5, z + 1.352, 1.6, .42); rearFrame(g, b0); wheels(g, [-h + 1.5, h - 1.05], .45); return g.build();
}
// ---- 歐洲：市集貨車，條紋帆布篷與木欄板，車尾露出果菜箱
export function marketTruck() {
  const g = new Geo(), L = SIZE.market, h = L / 2; g.ao = p => Math.min(1, .6 + p.y * .3); const z = cab(g, L, 1.75, 2.36), b0 = -h + .06, bl = z - .05 - b0, bz = b0 + bl / 2, n = 9, p = bl / n;
  g.box('darkwood', 0, .78, bz, W, .14, bl); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) g.box('wood', s * (HW - .02), .95 + i * .23, bz, .05, .2, bl - .04);
  for (let i = 0; i < n; i++) { const m = i % 2 ? 'cream' : 'paint1', q = b0 + p * (i + .5); for (const s of [-1, 1]) g.box(m, s * (HW - .03), 1.62, q, .05, 1.34, p); rbox(g, m, 0, 2.86, q, W - .02, ROOF - 2.86, p + .02, .09, 3); }
  rbox(g, 'cream', 0, 2.3, z + .42, W - .16, ROOF - 2.32, .95, .1, 3); // 駕駛室上方的帆布收納
  for (const s of [-1, 1]) { g.box('steel', s * (HW - .05), .92, b0 + .02, .06, 2.05, .06); sidePlate(g, 5, s, HW + .002, 1.92, bz, 2.7, .5); }
  g.box('dark', 0, .92, b0 + .9, W - .2, 1.95, .04); g.box('wood', 0, .92, b0 + .02, W - .16, .34, .05); // 車尾敞開，看得到貨
  const C = ['geranium', 'signY', 'leafy', 'postO']; for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { const x = -.72 + i * .48, y = 1.0 + r * .46, k = b0 + .42 + r * .16; g.box('wood', x, y, k, .44, .24, .4); for (let j = 0; j < 6; j++) g.add(C[(i + r * 3) % 4], new THREE.SphereGeometry(.075, 7, 5).translate(x - .14 + (j % 3) * .14, y + .27, k - .1 + (j / 3 | 0) * .17)); }
  rearFrame(g, b0); wheels(g, [-h + 1.35, h - 1], .43); return g.build();
}
// ---- 亞洲：短頭小貨卡，藍白帆布棚
export function smallTruck() {
  const g = new Geo(), L = SIZE.pickup, h = L / 2; g.ao = p => Math.min(1, .6 + p.y * .3); const z = cab(g, L, 1.5, 2.2, 'white'), b0 = -h + .06, bl = z - .05 - b0, bz = b0 + bl / 2;
  g.box('steel', 0, .74, bz, W, .1, bl); for (const s of [-1, 1]) { g.box('paintBlue', s * (HW - .02), .84, bz, .05, .42, bl); for (let i = 0; i < 4; i++) g.box('steel', s * (HW + .008), .84, b0 + .3 + i * (bl - .6) / 3, .02, .42, .06); }
  rbox(g, 'paint1', 0, 1.27, bz, W - .02, ROOF - 1.27, bl, .13, 3); for (let i = 0; i <= 4; i++) { const q = b0 + .16 + i * (bl - .32) / 4; for (const s of [-1, 1]) g.box('white', s * (HW - .008), 1.3, q, .016, 1.68, .045); }
  rbox(g, 'paint1', 0, 2.22, z + .36, W - .14, ROOF - 2.24, .85, .12, 3); for (const s of [-1, 1]) sidePlate(g, 6, s, HW + .004, 1.78, bz, 2.2, .52);
  g.box('dark', 0, 1.3, b0 - .004, W - .34, 1.5, .02); g.box('paintBlue', 0, .84, b0 - .01, W - .06, .44, .05); plate(g, 6, -1, 0, .92, b0 - .04, 1.1, .27); for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) g.box((r + i) % 2 ? 'cedar' : 'wood', -.55 + i * .55, 1.32 + r * .4, b0 - .012, .5, .36, .03);
  rearFrame(g, b0); wheels(g, [-h + 1.2, h - .95], .38); return g.build();
}
