// Every number worth tuning lives here.
export const CFG = {
  lane: 2.4,                 // lane spacing (m)
  crossing: 16,              // flat intersection length; block lengths live in world/path.js
  roadHalf: 6.1, walkOuter: 10.4,
  view: { hi: 330, lo: 220 }, // metres of road built ahead
  speed: { start: 11.5, max: 25, gain: 0.0062 },   // m/s, gained per metre
  gravity: 31, jump: 10.5, bootsJump: 14.2, laneTime: 0.17,
  slide: 0.72, coyote: 0.09, buffer: 0.14,
  stumbleWindow: 5,
  power: { magnet: 10, double: 12, boots: 10, shield: 20 },
  cam: { back: 4.35, up: 2.35, look: 7.5, fov: 61, fovMax: 76 },
  sun: { azimuth: 152, elevation: 43, color: 0xffe2b8, intensity: 5.2 },
};
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * Math.max(0, dt)));
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
