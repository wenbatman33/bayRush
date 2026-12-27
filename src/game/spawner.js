// Lays out obstacles so that at least one lane is always survivable.
import { CFG, rng, clamp, lerp, hardness, levelAt } from '../config.js';
import { CAR_COLORS } from '../world/cars.js';
import { RAMP, GRIND } from '../world/vehicles.js';
import { ROOF, SIZE } from '../world/traffic.js';
const GAP = 1.2; // 前後車距；pad 讓車頂的踩踏範圍剛好接起來
const LANES = [-1, 0, 1];
export class Spawner {
  constructor(street) { this.st = street; }
  reset(seed) { this.r = rng(seed * 53 + 7); this.next = 48; this.v = CFG.speed.start; this.busy = { '-1': 0, 0: 0, 1: 0 }; this.safe = 0; this.lastPower = 60; this.crossed = 0; this.movers = []; }
  pick(a) { return a[this.r() * a.length | 0]; }
  update(s, speed) { while (this.next < s + 260) this.cell(this.next, speed); }
  vehicle(l, s, chain, diff, noRamp) { // returns end position
    const st = this.st, r = this.r; let a = s; const ramped = !noRamp && r() < .42;
    if (ramped) { st.add('ramp', 'ramp', a + RAMP.L / 2, l, { len: RAMP.L, h: ROOF }); a += RAMP.L; }
    const a0 = a, ride = st.theme(a).ride; let k = r() * ride.length | 0; // 相鄰兩台一定是不同車種，才像路邊停車而不是列車
    for (let i = 0; i < chain; i++) { const [m, cols] = ride[k++ % ride.length], L = SIZE[m]; st.add('solid', m, a + L / 2, l, { len: L, top: 3.1, pad: GAP / 2 + .05, yaw: Math.PI, color: this.pick(cols) }); a += L + GAP; } a -= GAP - .5;
    if (ramped || r() < .3) for (let q = a0 + 2; q < a - 1.5; q += 2.1) st.add('coin', 'coin', q, l, { y: 3.1 + .85, scale: 1 });
    this.busy[l] = a + 5 + this.v * .6; return a; // a rider dropping off the last roof cannot steer until landing
  }
  coins(l, s, n, arc) { const g = arc ? this.v * .098 : 1.9; if (arc) s += 5.7 - g * (n - 1) / 2; for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1; this.st.add('coin', 'coin', s + i * g, l, { y: .85 + (arc ? 1.75 * (1 - u * u) : 0) }); } }
  // a line of moves in one lane, spaced so each landing sets up the next
  combo(l, s, speed, bent) { const st = this.st, r = this.r, step = 5 + speed * .82; let q = s; const n = 2 + (r() * 2 | 0); for (let i = 0; i < n; i++) { const t = r(); if (!bent && i === n - 1 && t < .5) { this.rail(l, q); q += GRIND.L + 2; break; } if (t < .55) { st.add('low', this.pick(['barrier', 'barricade']), q, l, { len: .7, top: .85 }); this.coins(l, q - 5.7, 7, true); } else st.add('gate', 'gate', q, l, { len: .4 }); q += step; }
    for (const o of LANES) if (o !== l && this.busy[o] < s) { for (let i = s; i < q; i += step * 1.1) if (r() < .75) st.add('low', this.pick(['barrier', 'barricade']), i + r() * 3, o, { len: .7, top: .85 }); this.busy[o] = q; } this.busy[l] = q; }
  rail(l, s) { const st = this.st; st.add('solid', 'grind', s + GRIND.L / 2, l, { len: GRIND.L, top: GRIND.H }); for (let i = 0; i < 4; i++) st.add('coin', 'coin', s + .8 + i * 1.8, l, { y: GRIND.H + .9 }); this.busy[l] = s + GRIND.L + 2; }
  cell(s, speed) {
    speed = this.v = Math.max(speed, CFG.speed.start);
    const r = this.r, st = this.st, diff = hardness(s), lv = levelAt(s), react = lerp(1.02, .56, diff), gap = 9 + speed * react * (1 + r() * lerp(.45, .2, diff));
    // traffic crosses the intersection: it always leaves one lane, or can be ollied
    { const P = st.path, k = P.index(s) + 1, c = P.block(k).s0; if (lv >= 4 && s > c - 16 && this.crossed !== k) { this.crossed = k; const free = LANES.every(l => this.busy[l] < c - 1); if (free && r() < lerp(.6, .95, diff)) { const n = lv >= 7 && r() < .5 ? 2 : 1; for (let i = 0; i < n; i++) { const dir = r() < .5 ? -1 : 1, xc = (r() < .5 ? -1 : 1) * 1.3; st.add('solid', this.pick(['sedan', 'hatch', 'suv']), c + (n > 1 ? 3 + i * 10 : 8), 0, { len: 1.9, hw: 2.2, top: 1.42, yaw: dir > 0 ? Math.PI / 2 : -Math.PI / 2, color: this.pick(CAR_COLORS), cross: { dir, xc, k: lerp(.34, .5, diff) } }); } for (const l of LANES) this.busy[l] = c + 15; this.next = c + 14 + speed * react * .6; return; } } }
    // drift the guaranteed route
    if (r() < .55) { const o = LANES.filter(l => Math.abs(l - this.safe) === 1 && this.busy[l] < s - 5); if (o.length) this.safe = this.pick(o); }
    const P = st.path, lomb = P.type(s) === 'lombard' || P.type(s + 34) === 'lombard' || P.type(Math.max(0, s - 6)) === 'lombard', bent = P.tight(s, s + 12) > .034; // long vehicles only fit where the road is gentle
    const safe = this.safe;
    if (lv >= 6 && r() < .34 && this.busy[safe] < s) { this.combo(safe, s + 4, speed, lomb || bent); this.next = Math.max(this.busy[safe], s) + gap * .8; return; }
    const wall = lv >= 5 && r() < lerp(.25, .6, diff); // both other lanes closed: the only way is over or under
    for (const l of LANES) { if (l === safe || this.busy[l] > s) continue; let q = r(); if (wall && q > .82) q = .6; if (lv < 2 && q >= .72 && q < .82) q = .65;
      if (!lomb && !bent && q < .34 + diff * .18) this.vehicle(l, s + r() * 3, 1 + (r() * (1.6 + diff * 1.6) | 0), diff);
      else if (!lomb && q < .5 + diff * .1 && this.busy[l] < s - 38 && lv >= 3) { const a = s + 26; const [m, cols] = st.theme(a).oncoming; st.add('solid', m, a, l, { len: SIZE[m], top: 3.1, v: -(5 + diff * 7), wait: 88, color: this.pick(cols) }); this.busy[l] = a + 8; }
      else if (q < .72) { st.add('low', this.pick(['barrier', 'barricade']), s + r() * 4, l, { len: .7, top: .85 }); this.busy[l] = s + 7; } else if (q < .82) { st.add('gate', 'gate', s + r() * 3, l, { len: .4 }); this.busy[l] = s + 6; } else if (q < .9) { st.add('solid', this.pick(['sedan', 'hatch']), s + 3, l, { len: 4.4, top: 1.42, yaw: r() < .5 ? 0 : Math.PI, color: this.pick(CAR_COLORS) }); this.busy[l] = s + 7; } }
    if (this.busy[safe] < s) { const q = r(); if (!bent && r() < .2) this.rail(safe, s + 3); else if (q < .3 + diff * .22 + (wall ? .15 : 0)) { st.add('low', this.pick(['barrier', 'barricade']), s + 5, safe, { len: .7, top: .85 }); this.coins(safe, s + 5 - 5.7, 7, true); this.busy[safe] = s + 8; } else if (lv >= 2 && q < .5 + diff * .22) { st.add('gate', 'gate', s + 5, safe, { len: .4 }); this.coins(safe, s + 2, 4); this.busy[safe] = s + 7; } else if (q < .58) { st.add('solid', this.pick(['sedan', 'hatch']), s + 5, safe, { len: 4.4, top: 1.42, yaw: r() < .5 ? 0 : Math.PI, color: this.pick(CAR_COLORS) }); this.coins(safe, s + 3.5, 3, false); for (const e of st.entities.slice(-3)) { e.y = 1.42 + .85; st.move(e); } this.busy[safe] = s + 9; } else if (q < .9) this.coins(safe, s, 6); }
    if (s - this.lastPower > 210 + r() * 120) { this.lastPower = s; const k = this.pick(['magnet', 'double', 'boots', 'shield']); st.add('power', 'p_' + k, s - 7, safe, { y: 1.05, type: k, spin: true }); }
    this.next = s + gap;
  }
}
