// Instanced pools: one draw call per geometry+material across the whole street. Live instances are
// compacted and sorted front to back, so nothing behind the camera is drawn and the shadow pass
// (which only reaches the near street) can stop early.
import * as THREE from 'three/webgpu';
const WHITE = new THREE.Color(1, 1, 1);
export class Pool {
  static shadowReach = 60; static behind = 14;
  constructor(scene, parts, max, { shadow = true, tint = false, receive = true } = {}) {
    this.max = max; this.items = new Map(); this.next = 1; this.dirty = true; this.at = -1e9; this.t = new THREE.Matrix4(); this.list = [];
    this.meshes = parts.map(({ geometry, material, local, tinted }) => {
      const m = new THREE.InstancedMesh(geometry, material, max); m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = receive; m.visible = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.userData = { local, tinted: tint && tinted !== false };
      if (m.userData.tinted) { m.setColorAt(0, WHITE); m.instanceColor.setUsage(THREE.DynamicDrawUsage); }
      m.onBeforeShadow = () => { m.count = Math.max(1, this.near); }; m.onAfterShadow = () => { m.count = this.live; };
      scene.add(m); return m;
    });
  }
  add(matrix, color) { if (this.items.size >= this.max) return -1; const i = this.next++; this.items.set(i, { m: matrix, at: matrix.s ?? -matrix.elements[14], c: color ? color.clone() : WHITE }); this.dirty = true; return i; }
  set(i, matrix) { const o = this.items.get(i); if (o) { o.m = matrix; o.at = matrix.s ?? -matrix.elements[14]; this.dirty = true; } }
  remove(i) { if (this.items.delete(i)) this.dirty = true; }
  // draw one degenerate instance so the shader exists before the object is first needed
  warm() { for (const m of this.meshes) if (!this.live) { m.visible = true; m.count = 1; } this.live = Math.max(1, this.live ?? 0); this.near = Math.max(1, this.near ?? 0); this.dirty = true; }
  flush(s) {
    if (!this.dirty && Math.abs(s - this.at) < 6) return; this.dirty = false; this.at = s; const L = this.list; L.length = 0;
    for (const o of this.items.values()) { o.s = o.at - s; if (o.s > -Pool.behind) L.push(o); } L.sort((a, b) => a.s - b.s);
    this.live = L.length; this.near = 0; while (this.near < L.length && L[this.near].s < Pool.shadowReach) this.near++;
    for (const m of this.meshes) { m.visible = this.live > 0; m.count = Math.max(1, this.live); if (!this.live) continue; const { local, tinted } = m.userData;
      for (let i = 0; i < L.length; i++) { m.setMatrixAt(i, local ? this.t.multiplyMatrices(L[i].m, local) : L[i].m); if (tinted) m.setColorAt(i, L[i].c); } m.instanceMatrix.needsUpdate = true; if (tinted) m.instanceColor.needsUpdate = true; }
  }
}
