import { CFG, clamp, damp, lerp, levelAt, speedAt } from '../config.js';
import { Path } from '../world/path.js';
import { Spawner } from './spawner.js';
import { THEMES } from '../world/themes.js';
import { TRICKS } from '../player/player.js';
import * as THREE from 'three/webgpu';
const NAME = { magnet: '磁鐵', double: '雙倍', boots: '彈跳鞋', shield: '護盾' };
export class Game {
  constructor({ region, street, player, people, ui, audio, cam }) { Object.assign(this, { region: region ?? 'us', street, player: player, people, ui, audio, cam }); this.sp = new Spawner(street); this.best = 0; try { this.best = +localStorage.getItem('bayrush.best') || 0; } catch {} this.reset(); this.phase = 'menu'; ui.menu(this.best); }
  reset(seed = 1 + (Math.random() * 1e6 | 0)) { this.seed = seed; this.path = new Path(seed, this.region); this.street.reset(this.path); this.sp.reset(seed); this.player.reset(); this.people.reset(); this.speed = 0; this.score = 0; this.coins = 0; this.mult = 1; this.combo = 0; this.comboT = 0; this.pow = { magnet: 0, double: 0, boots: 0, shield: 0 }; this.t = 0; this.shake = 0; this.stumbleT = 0; this.inv = 0; this.level = 1; this.ts = 1; this.boost = 0; this.kick_ = 0; this.here = this.path.region(0); this.laneQ = 0; }
  start() { if (this.phase === 'run') return; if (this.phase === 'over') this.reset(); this.phase = 'run'; this.player.state = 'run'; this.speed = CFG.speed.start * .6; this.ui.hud(); this.audio.start(); this.introT = 0; }
  // the menu's landscape picker: rebuilds the street behind it
  travel(k) { if (k === this.region || this.phase !== 'menu') return; this.region = k; this.reset(); }
  menu() { this.reset(); this.phase = 'menu'; this.ui.menu(this.best); }
  pause(v = this.phase === 'run') { if (v && this.phase === 'run') { this.phase = 'pause'; this.ui.pause(true); this.audio.duck(true); } else if (!v && this.phase === 'pause') { this.phase = 'run'; this.ui.pause(false); this.audio.duck(false); } }

  // ---------- input
  input(k) {
    if (k === 'pause') return this.pause(this.phase !== 'pause'); if (this.phase !== 'run') { if ((k === 'jump' || k === 'go') && this.phase !== 'pause') this.start(); return; }
    const p = this.player; if (p.dead) return;
    if (k === 'left' || k === 'right') { if (!p.grounded) { this.laneQ = k === 'left' ? -1 : 1; this.laneT = .13; return; } /* committed once airborne; only a swipe right before touchdown counts */ const d = k === 'left' ? -1 : 1, l = clamp(p.lane + d, -1, 1); if (l === p.lane) { this.bump(d); return; } p.from = p.lane; p.lane = l; p.lt = 0; this.audio.swish(.6); }
    if (k === 'jump') p.buf = CFG.buffer;
    if (k === 'down') { if (p.grounded) { p.slideT = CFG.slide; this.audio.slide(); } else { p.vy = Math.min(p.vy, -17); p.rollQ = true; } }
  }
  bump(d) { this.player.x += d * .25; this.shake = .25; this.audio.thud(.3); }

  // ---------- ground under the runner, including roofs and ramps
  ground = (s, x, y) => {
    let g = this.path.h(s); this.on = null; for (const e of this.street.entities) { if (e.kind !== 'solid' && e.kind !== 'ramp') continue; if (Math.abs(e.x - x) > (e.hw ?? 1.02) + .26) continue; const u = s - (e.s - e.len / 2); const pad = e.pad ?? .15; if (u < -pad || u > e.len + pad) continue;
      const a = this.path.h(e.s - e.len / 2), b = this.path.h(e.s + e.len / 2), h = lerp(a, b, clamp(u / e.len)) + (e.kind === 'ramp' ? e.h * clamp(u / e.len) : e.top); if (y >= h - (e.kind === 'ramp' ? 1.55 : .5) && h > g) { g = h; this.on = e; } } return g;
  };

  trick(name, pts) { this.combo++; this.comboT = 3.2; const m = Math.min(8, 1 + (this.combo >> 1)); this.mult = m; const v = pts * m * (this.pow.double > 0 ? 2 : 1); this.score += v; this.ui.trick(name, v, m); }

  update(dt) {
    const p = this.player, ui = this.ui; if (this.phase === 'pause') return;
    // a breath of slow motion while a grab is held
    const hold = this.phase === 'run' && !p.dead && !p.grounded && p.trick >= 5 && p.u > .24 && p.u < .72; this.ts = damp(this.ts, hold ? .7 : 1, hold ? 12 : 7, dt); dt *= this.ts; this.t += dt;
    if (this.phase === 'run' && !p.dead) this.run(dt); else if (p.dead) { this.speed = damp(this.speed, 0, 7, dt); p.vy -= CFG.gravity * dt; const g = this.path.h(p.s); p.y = Math.max(g, p.y + p.vy * dt); if (p.y <= g) p.vy = 0; p.s -= this.kick * dt; this.kick = damp(this.kick, 0, 5, dt); if (this.phase === 'run' && p.dead > 1.15) { this.phase = 'over'; const nb = this.score > this.best; if (nb) { this.best = Math.round(this.score); try { localStorage.setItem('bayrush.best', this.best); } catch {} } ui.over(Math.round(this.score), this.coins, Math.round(p.s), this.best, nb, this.level); } } else { p.y = this.path.h(p.s); p.vx = 0; }
    p.slopeNow = this.path.slope(p.s); p.animate(dt, this.speed, this.ground, this.path); this.sparks(dt); this.streaks(dt); this.kick_ = damp(this.kick_, 0, 2.6, dt); p.cloth(dt, this.speed); this.street.update(p.s); this.people.update(dt, p.s, this.path); this.shake = damp(this.shake, 0, 6, dt);
  }
  run(dt) {
    const p = this.player, st = this.street, C = CFG; const bend = Math.min(1, Math.abs(this.path.curve(p.s + 3)) / .065), target = speedAt(p.s) * (1 - .1 * bend) * (1 + clamp(-this.path.slope(p.s) * .9, -.08, .16)) * (1 + .16 * clamp(this.boost)); this.boost = Math.max(0, this.boost - dt); const lv = levelAt(p.s); if (lv !== this.level) { this.level = lv; this.ui.level(lv, C.levels[lv - 1][1]); this.audio.power(); this.score += 500 * lv; } this.speed = damp(this.speed, target * (this.stumbleT > C.stumbleWindow - .6 ? .72 : 1), 2.2, dt);
    p.s += this.speed * dt; this.score += this.speed * dt * 10 * this.mult * (this.pow.double > 0 ? 2 : 1); this.sp.update(p.s, this.speed);
    // lateral: eased lane change with real velocity for lean and cloth
    const px = p.x; p.lt = Math.min(1, p.lt + dt / C.laneTime); { /* 臨界阻尼：先加速再收住，不會一開始就瞬移 */ const w = C.move.glide + this.speed * C.move.glideV, tx = p.lane * C.lane, d = p.x - tx, k = (p.xv + w * d) * dt, e = Math.exp(-w * dt); p.xv = (p.xv - w * k) * e; p.x = tx + (d + k) * e; } p.vx = (p.x - px) / dt;
    // vertical
    if (this.laneQ) { this.laneT -= dt; if (p.grounded) { const q = this.laneQ; this.laneQ = 0; if (this.laneT > 0) this.input(q < 0 ? 'left' : 'right'); } else if (this.laneT <= 0) this.laneQ = 0; }
    { const h = this.path.region(p.s); if (h !== this.here) { this.here = h; this.ui.place(THEMES[h]); } }
    const hop = this.pow.boots > 0 ? C.bootsJump : C.jump; const settled = Math.abs(p.x - p.lane * C.lane) < .45; if (settled || p.buf < .02) p.buf -= dt; p.coy = p.grounded ? C.coyote : p.coy - dt;
    if (p.buf > 0 && p.coy > 0 && settled) { p.buf = p.coy = 0; const slope = this.path.slope(p.s); p.startJump(hop + Math.max(0, slope * this.speed * .5), this.pow.boots > 0); this.audio.pop(); this.jumpS = p.s; this.dropped = false; }
    const g0 = this.ground(p.s, p.x, p.y);
    if (p.grounded) { if (g0 < p.y - .55) { p.grounded = false; p.vy = 0; p.air = .1; p.trick = 0; p.big = false; this.jumpS = p.s; this.dropped = true; } else { p.vy = (g0 - p.y) / dt; p.y = g0; } if (this.on?.kind === 'solid' && this.on.top > 2) { this.roof = (this.roof ?? 0) + this.speed * dt; if (this.roof > 14 && !this.roofed) { this.roofed = true; this.trick('ROOF RIDER', 400); } } else { this.roof = 0; this.roofed = false; } }
    if (!p.grounded) { p.air += dt; p.vy -= C.gravity * dt; p.y += p.vy * dt; const g = this.ground(p.s, p.x, p.y + .25); if (p.vy < 0 && p.y <= g) { const hard = clamp((-p.vy - 8) / 14); p.y = g; p.grounded = true; p.land = .42; p.landK = .35 + hard; p.state = 'run'; this.audio.clack(hard); if (!this.dropped && p.air > .34) { const [n, v] = TRICKS[p.trick]; this.trick(n, v); if (p.trick) { this.boost = 1.1; this.kick_ = 1; this.audio.swish(1.6); } } this.shake = Math.max(this.shake, hard * .5); if (p.rollQ) { p.rollQ = false; p.slideT = CFG.slide; p.land = 0; } const d = p.s - this.jumpS; if (d > 17) this.trick(d > 26 ? 'MASSIVE AIR' : 'BIG AIR', Math.round(d * 25)); p.vy = 0; } }
    if (p.slideT > 0) { p.slideT -= dt; } if (p.rollT > 0) p.rollT -= dt;
    // grinding a rail, rolling noise
    const was = p.grind; p.grind = p.grounded && this.on?.model === 'grind'; if (p.grind) { if (!was) { this.boost = 1.4; this.trick('BOARDSLIDE', 250); this.shake = .25; p.push = 0; } this.score += dt * 900 * this.mult; } this.audio.roll(this.speed, p.grounded, p.grind, this.path.type(p.s) === 'lombard' && !this.path.isCrossing(p.s));
    // the body reads the road ahead: set up on the tail when something has to be jumped
    { let rd = 0; for (const e of this.street.entities) if ((e.kind === 'low' || (e.kind === 'solid' && e.top < 2)) && Math.abs(e.x - p.x) < 1.2) { const d = e.s - e.len / 2 - p.s; if (d > 0 && d < this.speed * .75) rd = 1; } p.ready = rd; }
    this.collide(dt); for (const k in this.pow) if (this.pow[k] > 0) this.pow[k] -= dt; if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) { this.combo = 0; this.mult = 1; } } this.stumbleT -= dt; this.inv -= dt;
    this.ui.tick(this, NAME); this.audio.wind(clamp((this.speed - 8) / 22) + this.boost * .2, !p.grounded);
  }
  // air rushing past: thin streaks blown back along the road, denser and longer with speed
  streaks(dt) {
    const p = this.player, S = this.st_ ??= [], pool = this.street.pools.streak, u = this.phase === 'run' && !p.dead ? clamp((this.speed - 13) / 18) + this.boost * .25 : 0; this.street.windA.value = damp(this.street.windA.value, Math.min(.42, u * .34), 5, dt);
    const n = u > .02 ? Math.round(lerp(8, pool.max, clamp(u))) : 0; while (S.length < n) S.push({ s: -1e9 }); for (let i = S.length - 1; i >= 0; i--) { const e = S[i]; e.s -= (6 + this.speed * .5) * dt; if (e.s < p.s - 6) { if (i >= n) { if (e.i) pool.remove(e.i); S.splice(i, 1); continue; } const a = Math.random(), side = Math.random() < .5 ? -1 : 1; e.s = p.s + 12 + Math.random() * 34; e.x = p.x * .7 + side * (1.5 + a * a * 6); e.y = .25 + Math.random() * 4.2; e.l = 1 + Math.random() * 1.8; }
      const M = new THREE.Matrix4().makeRotationX(Math.atan(this.path.slope(e.s))); M.scale(new THREE.Vector3(1, 1, e.l * (1 + u))); M.setPosition(e.x, this.path.h(e.s) + e.y, -e.s); this.path.bend(M); if (e.i) pool.set(e.i, M); else e.i = pool.add(M); }
  }
  sparks(dt) { // hot streaks thrown back from the trucks while grinding
    const p = this.player, pool = this.street.pools.spark, L = this.sp_ ??= []; if (p.grind) for (let i = 0; i < 2 && L.length < 26; i++) { const e = { s: p.s + (Math.random() - .5) * .2, x: p.x + (Math.random() - .5) * .5, y: p.y + .05, vx: (Math.random() - .5) * 5, vy: 1 + Math.random() * 3, vs: this.speed * (.35 + Math.random() * .4), t: .35 + Math.random() * .3 }; e.i = pool.add(this.path.bend(this.sm(e))); L.push(e); }
    for (let i = L.length - 1; i >= 0; i--) { const e = L[i]; e.t -= dt; if (e.t <= 0) { pool.remove(e.i); L.splice(i, 1); continue; } e.vy -= 12 * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.s += e.vs * dt; pool.set(e.i, this.path.bend(this.sm(e))); }
  }
  sm(e) { return new THREE.Matrix4().makeRotationX(-Math.atan2(e.vy, e.vs) * .6).setPosition(e.x, e.y, -e.s); }
  collide(dt) {
    const p = this.player, st = this.street, mag = this.pow.magnet > 0; const bodyH = p.low ? .78 : 1.68;
    for (let i = st.entities.length - 1; i >= 0; i--) {
      const e = st.entities[i], ds = e.s - p.s; if (ds < -16) { st.drop(e); continue; } if (e.v && ds < e.wait) { e.s += e.v * dt; st.move(e); if (!e.rung && ds < 60) { e.rung = 1; this.audio.horn(); } } if (e.cross && ds < 90) { const c = e.cross; e.x = c.xc - c.dir * ds * c.k; st.move(e); if (!e.rung && ds < 42) { e.rung = 1; this.audio.horn(); } } if (ds > 34) continue;
      if (e.kind === 'coin') {
        if (mag && ds < 13 && !e.pull) { e.pull = 1; e.wy = this.path.h(e.s) + e.y; }
        if (e.pull) { const k = 1 - Math.exp(-13 * dt); e.x += (p.x - e.x) * k; e.s += (p.s + .4 - e.s) * k + this.speed * dt * .6; e.wy += (p.y + 1 - e.wy) * k; e.y = e.wy - this.path.h(e.s); }
        e.yaw = this.t * 3.6 + e.s * .22; st.move(e); const cy = this.path.h(e.s) + e.y; if (Math.abs(e.s - p.s) < .75 + this.speed * dt && Math.abs(e.x - p.x) < .8 && cy > p.y - .3 && cy < p.y + bodyH + .5) { this.coins += this.pow.double > 0 ? 2 : 1; this.score += 10 * this.mult; this.audio.coin(); this.ui.coin(e, p); st.drop(e); } continue; }
      if (e.kind === 'power') { e.yaw = this.t * 2; st.move(e); if (Math.abs(ds) < .9 && Math.abs(e.x - p.x) < .95 && p.y - this.path.h(p.s) < 1.7) { this.pow[e.type] = CFG.power[e.type]; this.audio.power(); this.ui.trick(NAME[e.type], 0, 0); st.drop(e); } continue; }
      if (e.kind === 'ramp') { // the tall half of a ramp is a wall when approached from the side
        const u = (p.s - e.s) / e.len + .5; if (u > 0 && u < 1 && this.inv <= 0 && Math.abs(e.x - p.x) < 1.28 && p.y - this.path.h(p.s) < e.h * u - 1.5) { if (this.sideBump()) return this.crash(e); return; } continue; }
      const dx = Math.abs(e.x - p.x), front = e.s - e.len / 2, back = e.s + e.len / 2; if (p.s < front - .32 || p.s > back + .2) { if (e.near && p.s > back + .2 && !e.done) { e.done = 1; if (e.near === 2) this.trick('NEAR MISS', 150); else if (e.near === 3) this.trick('LIMBO', 60); else if (e.near === 4) this.trick('CLEARED', 60); } continue; }
      const wide = e.kind === 'solid' ? (e.hw ?? 1.02) + .27 : 1.05 + .2; if (dx > wide) { if (dx < wide + .75 && e.kind === 'solid' && p.lt < 1 && p.y < this.path.h(p.s) + e.top) e.near ||= 2; continue; }
      const h = p.y - this.path.h(p.s); if (e.kind === 'low') { if (h > e.top - .22) { e.near = 4; continue; } } else if (e.kind === 'gate') { if (p.low || h > 2.35) { e.near = 3; continue; } } else if (h > e.top - .5) continue;
      if (this.inv > 0) continue;
      // clipped the side while changing lanes: bounce back; a second stumble soon after is a crash
      if (e.kind === 'solid' && !e.cross && p.s > front + .9 && Math.abs(p.x - p.lane * CFG.lane) > .35) { if (this.sideBump()) return this.crash(e); return; }
      if (this.pow.shield > 0) { this.pow.shield = 0; this.inv = 1.1; this.shake = 1; this.audio.thud(1); this.ui.trick('護盾抵銷', 0, 0); if (e.kind !== 'solid') st.drop(e); else p.startJump(15, true); return; }
      return this.crash(e);
    }
  }
  // bounced back into the previous lane; true when a second stumble so soon should end the run
  sideBump() { const p = this.player, b = p.from; p.from = p.lane; p.lane = b; p.lt = 0; this.shake = .8; this.audio.thud(.8); if (this.stumbleT > 0 && this.pow.shield <= 0) return true; this.stumbleT = CFG.stumbleWindow; this.inv = .35; this.combo = 0; this.mult = 1; this.ui.warn(); return false; }
  crash() { const p = this.player; p.dead = .001; p.slideT = p.rollT = 0; this.kick = this.speed * .35; this.speed = 0; this.shake = 1.6; this.audio.roll(0, false, false); this.audio.crash(); this.ui.hit(); }
  // Autopilot used by the automated tests and the attract mode: look ahead and pick the clean lane.
  bot() {
    const p = this.player; if (this.phase !== 'run' || p.dead) return; const look = this.speed * .95 + 4, E = this.street.entities, haz = (l) => { let d = 99, k = null; for (const e of E) if (e.kind !== 'coin' && e.kind !== 'power' && (e.cross ? Math.abs(l * CFG.lane - e.cross.xc) < 2.5 : e.lane === l)) { const f = e.s - e.len / 2 - p.s, b = e.s + e.len / 2 - p.s; if (e.kind === 'ramp') { if (f < look && b > -.5) return { d: 80, k: null }; continue; } if (b > -.6 && f < d) { if (e.kind === 'solid' && p.y > this.path.h(p.s) + e.top - .5) continue; d = f; k = e; } } return { d, k }; };
    const h = haz(p.lane); if (h.k?.kind === 'low' && h.d < this.speed * .2 + .5 && h.d > 0 && p.grounded) this.input('jump'); else if (h.k?.kind === 'gate' && h.d < this.speed * .28 && h.d > 0 && p.grounded && !p.low) this.input('down');
    else if (h.k?.kind === 'solid' && h.d < look) { const o = [p.lane - 1, p.lane + 1].filter(l => l >= -1 && l <= 1).map(l => ({ l, d: haz(l).d })).filter(q => q.d > 2.5).sort((a, b) => b.d - a.d)[0]; if (o && o.d > h.d && p.lt >= 1) this.input(o.l < p.lane ? 'left' : 'right'); else if (h.k.top < 2 && h.d < this.speed * .22) this.input('jump'); }
  }
}
