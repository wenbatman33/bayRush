// Elevation of the endless street. s = metres travelled; world z = -s.
import { CFG, rng, smooth } from '../config.js';
const N = CFG.block;
export class Path {
  constructor(seed = 1) { this.seed = seed; this.blocks = []; }
  block(k) {
    k = Math.max(0, k);
    while (this.blocks.length <= k) {
      const i = this.blocks.length, r = rng(this.seed * 977 + i * 131);
      const h0 = i ? this.blocks[i - 1].h[N] : 0;
      // San Francisco rhythm: steep drops, flat crossings, the odd climb. Bias back to sea level.
      let g = i === 0 ? -0.1 : (r() < 0.64 ? -(0.12 + r() * 0.1) : 0.08 + r() * 0.08);
      if (h0 < -38) g = 0.07 + r() * 0.05; if (h0 > 22) g = -(0.12 + r() * 0.07);
      const h = new Float32Array(N + 1); h[0] = h0;
      for (let j = 1; j <= N; j++) { const u = j - 0.5; h[j] = h[j - 1] + g * smooth(CFG.crossing - 1, CFG.crossing + 11, u) * (1 - smooth(N - 11, N, u)); }
      this.blocks.push({ g, h });
    }
    return this.blocks[k];
  }
  h(s) { if (s < 0) return 0; const k = Math.floor(s / N), u = s - k * N, j = Math.floor(u), b = this.block(k); return b.h[j] + (b.h[Math.min(N, j + 1)] - b.h[j]) * (u - j); }
  slope(s) { return (this.h(s + 0.75) - this.h(s - 0.75)) / 1.5; }
}
