// 滑板安全帽：外殼依頭骨尺寸生成（圓頂、前緣在眉上、後緣包住枕骨），含內襯、包邊與頤帶，合併成一次 draw call。
import * as THREE from 'three/webgpu';
import { clamp, lerp, rng, smooth } from '../config.js';
import { canvasTex } from '../world/materials.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, GAP = .021, THICK = .011;
// 帽緣高度（極角，0 為頭頂）：前額高、耳上平、後腦低
export const rim = az => { const f = Math.cos(az); return f > 0 ? lerp(1.68, 1.34, smooth(0, .95, f)) : lerp(1.68, 2.12, smooth(0, .85, -f)); };
const HOLES = [[.3, .98], [-.3, .98], [.62, .48], [-.62, .48], [PI - .62, .48], [PI + .62, .48], [PI - .3, .98], [PI + .3, .98], [PI - .26, 1.42], [PI + .26, 1.42]].map(([a, p]) => V(Math.sin(p) * Math.sin(a), Math.cos(p), Math.sin(p) * Math.cos(a)));

function paint() {
  return canvasTex(1024, 512, (c, w, h) => {
    const im = c.createImageData(w, h), D = im.data, r = rng(5), base = [22, 104, 112], cream = [236, 226, 204], hot = [226, 84, 26], dark = [20, 21, 24], n = V();
    for (let y = 0; y < h; y++) { const t = y / (h * .9); for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4; let k = dark, sh = 1; if (t <= 1) { const az = x / w * 2 * PI, p = t * rim(az); n.set(Math.sin(p) * Math.sin(az), Math.cos(p), Math.sin(p) * Math.cos(az)); const s = Math.abs(n.x); k = s < .1 ? cream : s > .13 && s < .175 ? hot : base; sh = .97 + r() * .05; let d = 9; for (const q of HOLES) d = Math.min(d, Math.acos(clamp(n.dot(q), -1, 1))); if (d < .098) { k = dark; sh = lerp(.35, .9, smooth(.05, .098, d)); } else if (d < .122) sh *= .72; if (t > .955) { k = dark; sh = 1.25; } }
      D[o] = k[0] * sh; D[o + 1] = k[1] * sh; D[o + 2] = k[2] * sh; D[o + 3] = 255; } }
    c.putImageData(im, 0, 0);
    // 兩側貼紙與刮痕
    for (const u of [.25, .75]) { c.save(); c.translate(u * w, h * .6); c.scale(.62, 1); c.fillStyle = '#ece2cc'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'italic 900 74px Arial Black, Arial, sans-serif'; c.fillText('BAY RUSH', 0, 0, 330); c.fillStyle = '#e2541a'; c.fillRect(-160, 44, 320, 9); c.restore(); }
    c.lineCap = 'round'; for (let i = 0; i < 46; i++) { const x = r() * w, y = h * (.3 + r() * .54), l = 6 + r() * 26; c.strokeStyle = `rgba(225,232,228,${.06 + r() * .16})`; c.lineWidth = .6 + r() * 1.3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y + (r() - .5) * 9); c.stroke(); }
  });
}

export class Helmet {
  constructor(hair) { // hair 提供頭骨半徑查詢 on(方向, 倍率)
    const { fit, inv } = hair, pos = [], uv = [], ix = []; let ax = 0, hy = 0, zf = 0, zb = 0; for (const p of fit.pts) if (p.y > .015) { ax = Math.max(ax, Math.abs(p.x)); hy = Math.max(hy, p.y); zf = Math.max(zf, p.z); zb = Math.max(zb, -p.z); }
    const at = (az, p, off) => { const s = p > PI / 2 ? 1 - .2 * (p - PI / 2) ** 2 : Math.sin(p), c = Math.cos(az); return V((ax + off) * s * Math.sin(az), (hy + off) * Math.cos(p), ((c > 0 ? zf : zb) + off) * s * c).add(fit.c); };
    // 由頭頂到帽緣、翻過包邊、再往內側收
    const C = 72, rows = []; for (let j = 0; j <= 30; j++) rows.push([j / 30, GAP, 1 - .9 * j / 30]); rows.push([1.012, GAP - .002, .04], [1.018, GAP - THICK * .5, .04], [1.008, GAP - THICK, .04], [.9, GAP - THICK - .002, .04], [.7, GAP - THICK - .003, .04]); const R = rows.length;
    for (let i = 0; i <= C; i++) for (const [t, off, v] of rows) { const az = i / C * 2 * PI, q = at(az, t * rim(az), off); pos.push(q.x, q.y, q.z); uv.push(i / C, v); }
    for (let i = 0; i < C; i++) for (let j = 0; j < R - 1; j++) { const o = i * R + j; ix.push(o, o + 1, o + R, o + 1, o + R + 1, o + R); }
    // 頤帶：耳前、耳後兩條匯到下顎角，再繞過下巴
    const dir = (az, p) => V(Math.sin(p) * Math.sin(az), Math.cos(p), Math.sin(p) * Math.cos(az)), strap = (P, w) => { const L = new THREE.CatmullRomCurve3(P), n = 14, b = pos.length / 3; for (let i = 0; i <= n; i++) { const p = L.getPoint(i / n), T = L.getTangent(i / n), N = V().subVectors(p, fit.c).addScaledVector(T, -V().subVectors(p, fit.c).dot(T)).normalize(), S = V().crossVectors(T, N); for (const [s, o] of [[-1, 0], [-1, .003], [1, .003], [1, 0]]) { const q = p.clone().addScaledVector(S, s * w / 2).addScaledVector(N, o); pos.push(q.x, q.y, q.z); uv.push(.5, .04); } if (i) for (let k = 0; k < 3; k++) { const a = b + (i - 1) * 4 + k; ix.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); } } };
    for (const s of [-1, 1]) { const j = hair.on(dir(s * 1.32, 2.28), 1.05); strap([at(s * 1.08, rim(1.08) * .97, .004), hair.on(dir(s * 1.16, 1.95), 1.05), j], .013); strap([at(s * 2.1, rim(2.1) * .97, .004), hair.on(dir(s * 1.75, 2.15), 1.07), j], .013); strap([j, hair.on(dir(s * .95, 2.52), 1.04), hair.on(dir(s * .5, 2.6), 1.03), hair.on(dir(0, 2.62), 1.03)], .015); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    const N = g.attributes.normal; for (let j = 0; j < R; j++) { const a = V().fromBufferAttribute(N, j), b = V().fromBufferAttribute(N, C * R + j); a.add(b).normalize(); N.setXYZ(j, a.x, a.y, a.z); N.setXYZ(C * R + j, a.x, a.y, a.z); } for (let i = 0; i <= C; i++) N.setXYZ(i * R, 0, 1, 0);
    g.applyMatrix4(inv); this.mesh = new THREE.Mesh(g, new THREE.MeshStandardNodeMaterial({ map: paint(), roughness: .34, side: THREE.DoubleSide })); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; hair.head.add(this.mesh);
  }
}

// 包覆式運動墨鏡：依眼睛位置生成，鏡片反射天空，鏡腳收進安全帽下
export class Shades {
  constructor(head, eyeL, eyeR, inv) {
    const c = V().addVectors(eyeL, eyeR).multiplyScalar(.5), build = (n, f) => { const p = [], ix = []; for (let i = 0; i <= n; i++) { const row = f(i / n * 2 - 1); for (const q of row) p.push(q.x, q.y, q.z); if (i) for (let k = 0; k < row.length - 1; k++) { const w = row.length, a = (i - 1) * w + k; ix.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g.applyMatrix4(inv); };
    const W = .071, z = x => c.z + .036 - 6.6 * x * x, top = u => c.y + .0165 - .004 * u * u, bot = u => c.y - .021 + .013 * Math.exp(-((u / .17) ** 2)) + .012 * u ** 4;
    const lens = build(36, u => [0, .33, .66, 1].map(t => V(u * W, lerp(top(u), bot(u), t), z(u * W) + .004 * Math.sin(t * PI)))), brow = build(36, u => [[.0015, -.002], [.003, .002], [-.003, .0035]].map(([y, o]) => V(u * W * 1.01, top(u) + y, z(u * W) + o)));
    const mat = (color, roughness, metalness) => new THREE.MeshStandardNodeMaterial({ color, roughness, metalness, side: THREE.DoubleSide }), dark = mat(0x101114, .4, 0), add = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.castShadow = true; head.add(o); };
    add(lens, mat(0xd8641c, .1, .9)); add(brow, dark); for (const s of [-1, 1]) add(build(6, u => { const t = (u + 1) / 2; return [.006, -.004].map(y => V(s * lerp(W, W + .008, smooth(0, .5, t)), c.y + .009 + y, z(W) - t * .085)); }), dark);
  }
}
