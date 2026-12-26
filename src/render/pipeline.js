import * as THREE from 'three/webgpu';
import { Fn, Loop, clamp, dot, float, int, interleavedGradientNoise, length, mix, mrt, normalView, output, pass, renderOutput, screenCoordinate, smoothstep, uniform, uv, vec2, vec3, vec4, packNormalToRGB, unpackRGBToNormal, sample } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
// high: GTAO + bloom + speed blur + FXAA. mid: MSAA + bloom + speed blur. low: straight to screen.
export function makePipeline(renderer, scene, camera, tier) {
  const u = { speed: uniform(0), hit: uniform(0), vanish: uniform(new THREE.Vector2(.5, .56)), hero: uniform(new THREE.Vector2(.5, .4)), aspect: uniform(1) };
  if (tier === 'low') return { u, render: () => renderer.render(scene, camera) };
  const rp = new THREE.RenderPipeline(renderer), high = tier === 'high', sp = pass(scene, camera, high ? { samples: 0 } : { samples: 4 });
  let col = sp.getTextureNode('output');
  if (high) { sp.setMRT(mrt({ output, normal: packNormalToRGB(normalView) })); const nt = sp.getTextureNode('normal'); sp.getTexture('normal').type = THREE.UnsignedByteType; const nrm = sample(c => unpackRGBToNormal(nt.sample(c))); const g = ao(sp.getTextureNode('depth'), nrm, camera); g.resolutionScale = .5; g.radius.value = .55; g.thickness.value = 1; g.scale.value = 1.15; u.ao = g; }
  const aoTex = high ? u.ao.getTextureNode() : null, taps = high ? 14 : 11;
  // speed blur pulled towards the vanishing point; the runner in the middle stays sharp
  const blur = Fn(() => { const c = uv(), d = c.sub(u.vanish).toVar(), r = length(d.mul(vec2(1, .8))), h = length(c.sub(u.hero).mul(vec2(u.aspect, .62))), k = smoothstep(.1, .62, r).mul(smoothstep(.1, .27, h)).mul(u.speed).mul(.105), j = interleavedGradientNoise(screenCoordinate).sub(.5), a = vec3(0).toVar(); Loop({ start: int(0), end: int(taps), type: 'int', condition: '<' }, ({ i }) => { const t = float(i).add(j).div(taps - 1).sub(.5); a.addAssign(col.sample(c.sub(d.mul(k).mul(t))).rgb); }); return a.div(taps); });
  let c = blur(); if (high) c = c.mul(mix(float(1), aoTex.r, .85)); const b = bloom(col, high ? .2 : .16, .55, 1.05); c = c.add(b.rgb);
  const L = dot(c, vec3(.2126, .7152, .0722)); // grade: warm highlights, teal shadows, gentle contrast
  c = mix(vec3(L), c, 1.12).mul(mix(vec3(.93, .99, 1.09), vec3(1.05, 1.0, .945), smoothstep(.02, .8, L)));
  const v = length(uv().sub(.5).mul(vec2(1.05, .95))); c = c.mul(mix(float(1), float(.68), smoothstep(.38, .85, v))); c = mix(c, c.mul(vec3(1.5, .35, .25)), u.hit.mul(smoothstep(.2, .8, v)));
  const out = renderOutput(vec4(c, 1)); rp.outputColorTransform = false; rp.outputNode = high ? fxaa(out) : out;
  return { u, render: () => rp.render() };
}
