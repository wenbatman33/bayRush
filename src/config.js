// Every number worth tuning lives here.
export const CFG = {
  lane: 2.4,                 // lane spacing (m)
  crossing: 16,              // flat intersection length; block lengths live in world/path.js
  roadHalf: 6.1, walkOuter: 10.4,
  view: { hi: 330, lo: 220 }, // metres of road built ahead
  // speed climbs towards max for the whole run: v = start + (max - start) * (1 - e^(-s / ramp))
  speed: { start: 11.5, max: 30, ramp: 2300 },
  // each level opens at a distance and adds one idea; everything else (speed, spacing, bends) rises smoothly
  levels: [[0, '熱身'], [220, '高架路障'], [520, '來車'], [900, '路口橫向車'], [1400, '雙線封鎖'], [2000, '連續組合'], [2800, '急彎'], [3800, '全速'], [5200, '大師'], [7000, '傳說']],
  gravity: 31, jump: 10.5, bootsJump: 14.2, laneTime: 0.17,
  slide: 0.72, coyote: 0.09, buffer: 0.14,
  stumbleWindow: 5,
  power: { magnet: 10, double: 12, boots: 10, shield: 20 },
  cam: { back: 4.35, up: 2.35, look: 7.5, fov: 61, fovMax: 76 },
  sun: { azimuth: 152, elevation: 43, color: 0xffe2b8, intensity: 5.2 },
};
export const levelAt = s => { let l = 1; CFG.levels.forEach(([d], i) => { if (s >= d) l = i + 1; }); return l; };
export const hardness = s => 1 - Math.exp(-Math.max(0, s) / 2600); // 0 at the start, 0.5 by 1.8 km, never quite 1
export const speedAt = s => CFG.speed.start + (CFG.speed.max - CFG.speed.start) * (1 - Math.exp(-s / CFG.speed.ramp));
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * Math.max(0, dt)));
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
