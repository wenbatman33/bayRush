// Pedestrians on the pavements: a handful of skinned actors recycled along the street.
import * as THREE from 'three/webgpu';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
export class People {
  constructor(scene, gltfs, n) { this.a = Array.from({ length: n }, (_, i) => { const g = gltfs[i % gltfs.length], o = clone(g.scene); o.traverse(m => { if (m.isSkinnedMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; } }); scene.add(o); const mx = new THREE.AnimationMixer(o), idle = i % 4 === 3, c = mx.clipAction(g.animations.find(a => a.name === (idle ? 'idle' : 'walk'))); c.play(); mx.setTime(Math.random() * 2); return { o, mx, idle, s: -99, x: 0, d: 1, v: 1.25 }; }); }
  update(dt, s, path) { for (const p of this.a) { if (p.s < s - 8) { p.s = s < 1 ? 22 + Math.random() * 120 : s + 80 + Math.random() * 110; const side = Math.random() < .5 ? -1 : 1; p.x = side * (7.9 + Math.random() * 1.2); p.d = Math.random() < .5 ? 1 : -1; p.yaw = p.idle ? side * -1.2 : p.d > 0 ? Math.PI : 0; for (let i = 0; i < 12 && path.type(p.s) === 'lombard'; i++) p.s += 25; } if (!p.idle) p.s += p.d * p.v * dt; path.point(p.x, p.s, p.o.position, path.h(p.s) + (path.isCrossing(p.s) ? 0 : .16)); p.o.rotation.y = p.yaw - path.heading(p.s); p.o.visible = p.s - s < 95 && path.type(p.s) !== 'lombard'; if (p.o.visible) p.mx.update(dt); } }
  reset() { for (const p of this.a) p.s = -99; }
}
