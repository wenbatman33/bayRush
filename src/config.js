// Every number worth tuning lives here.
export const CFG = {
  lane: 2.4,                 // lane spacing (m)
  crossing: 16,              // flat intersection length; block lengths live in world/path.js
  roadHalf: 6.1, walkOuter: 10.4,
  view: { hi: 340, lo: 240 }, // metres of road built ahead
  // speed climbs towards max for the whole run: v = start + (max - start) * (1 - e^(-s / ramp))
  speed: { start: 16, max: 35, ramp: 2400 },
  // each level opens at a distance and adds one idea; everything else (speed, spacing, bends) rises smoothly
  levels: [[0, '熱身'], [220, '高架路障'], [520, '來車'], [900, '路口橫向車'], [1400, '雙線封鎖'], [2000, '連續組合'], [2800, '急彎'], [3800, '全速'], [5200, '大師'], [7000, '傳說']],
  gravity: 31, jump: 10.5, bootsJump: 14.2, laneTime: 0.17,
  // 動作幅度：glide 換道追蹤速度（越大越快）；cut* 換道傾身（弧度、秒、彈簧頻率）；slide* 撐地滑行（板身轉角、身體後仰、手掌落點）；tuck 空中收腿幅度
  move: { glide: 19, glideV: .4, cutBody: .16, cutRoll: .12, cutHold: .2, cutHz: 1.6, slideYaw: -1.05, slideLean: 1.27, slideHip: .06, slideHand: [.8, .065, .24], wrist: .8, elbow: .4, tuck: .72 },
  // 自信姿態：chest 挺胸（弧度）、gaze 滑行時抬頭看路的比例、chin 抬下巴、menu* 為選單站姿
  attitude: { chest: .1, gaze: .6, chin: .05, menuChest: .16, menuChin: .1, menuGaze: .9 },
  // 手臂會避開上衣的這個橢圓（公尺：左右、前後）
  tee: { clear: [.215, .165] },
  look: { gain: 1.35, gamma: .92 }, // 主角貼圖亮度與暗部提亮（小於 1 會提亮暗部）
  // 飄動幅度（公尺）：衣襬與褲管、頭髮
  sway: { cloth: .05, hair: .022 },
  slide: 0.72, coyote: 0.09, buffer: 0.14,
  stumbleWindow: 5,
  power: { magnet: 10, double: 12, boots: 10, shield: 20 },
  cam: { back: 3.75, up: 1.8, look: 7.5, fov: 64, fovMax: 86 },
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
