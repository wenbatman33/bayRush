import './style.css';
import * as THREE from 'three/webgpu';
import { positionWorld, cameraPosition, color, fog, mix, smoothstep, float, texture, uniform, uv, densityFogFactor } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import { CFG, clamp, damp, lerp } from './config.js';
import { makeMaterials, loadTex } from './world/materials.js';
import { THEMES } from './world/themes.js';
import { Path } from './world/path.js';
import { Street } from './world/street.js';
import { People } from './world/people.js';
import { Player } from './player/player.js';
import { Game } from './game/game.js';
import { UI, bindInput } from './game/ui.js';
import { Sound } from './game/audio.js';
import { makePipeline } from './render/pipeline.js';
import { parallelPipelines } from './render/warm.js';

const qs = new URLSearchParams(location.search), ui = new UI(), canvas = document.getElementById('c'), D = THREE.MathUtils.degToRad;
// WebGPU is only used where it has been verified (desktop Chromium). Everything else runs WebGL2, and any
// WebGPU failure restarts the page once in WebGL2 instead of leaving a blank screen.
const FB = 'bayrush.nogpu', store = { get: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: k => { try { sessionStorage.setItem(k, '1'); return true; } catch { return false; } } };
let usingGPU = false, dead = false;
function trouble(e) { if (dead) return; dead = true; console.error(e); if (usingGPU && !store.get(FB) && store.set(FB)) return location.reload(); ui.fail(e?.message || String(e)); }
addEventListener('error', e => { if (!window.ready && e.error) trouble(e.error); }); addEventListener('unhandledrejection', e => { if (!window.ready) trouble(e.reason); });
async function boot() {
  const mobile = matchMedia('(pointer:coarse)').matches; let tier = qs.get('q'); try { tier ||= localStorage.getItem('bayrush.q'); } catch {} tier ||= mobile ? 'mid' : 'high';
  // a start-up that never finished (tab killed, user gave up) drops one quality level next time
  const BOOT = 'bayrush.boot'; if (!qs.has('q') && !qs.has('test')) try { if (localStorage.getItem(BOOT)) { tier = tier === 'high' ? 'mid' : 'low'; } localStorage.setItem(BOOT, '1'); } catch {}
  const wantGPU = qs.has('webgpu') || (!qs.has('webgl') && !mobile && !store.get(FB) && /Chrome\//.test(navigator.userAgent) && !!navigator.gpu); const renderer = new THREE.WebGPURenderer({ canvas, antialias: tier === 'low', forceWebGL: !wantGPU, powerPreference: 'high-performance' }); usingGPU = wantGPU; await renderer.init(); const gpu = usingGPU = !!renderer.backend.isWebGPUBackend;
  // Keep instance matrices in vertex attributes: as uniform blocks every pool gets its own array size and block name, hence its own shader.
  { const c = renderer.backend.capabilities; c.getUniformBufferLimit = () => 0; } renderer.onDeviceLost = i => trouble(new Error('GPU ' + (i?.message || 'device lost'))); if (!gpu && tier === 'high' && !qs.has('q')) tier = 'mid'; const hi = tier === 'high';
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .82; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(CFG.cam.fov, 1, .1, 3200);
  // ---- assets
  // some embedding hosts forbid fetch(blob:); without createImageBitmap the glTF loader falls back to <img>
  try { const u = URL.createObjectURL(new Blob(['x'])); await (await fetch(u)).text(); URL.revokeObjectURL(u); } catch { window.createImageBitmap = undefined; }
  let done = 0; const total = 9, step = p => p.then(v => { ui.progress(++done / total); return v; }), gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), G = f => step(gl.loadAsync(`assets/models/${f}.glb`));
  const [M, hero, props, trees, pa, pb, pc, env, sky] = await Promise.all([step(makeMaterials(hi)), G(hi ? 'hero_hi' : 'hero_mid'), G('props'), G('trees'), G('ped_a'), G('ped_b'), G('ped_c'), step(new HDRLoader().loadAsync('assets/sky/env.hdr')), step(loadTex('assets/sky/sky.webp', true))]);
  // ---- light: one low warm sun, image-based sky fill
  const az = D(CFG.sun.azimuth), el = D(CFG.sun.elevation), sunDir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); // azimuth from straight ahead, clockwise
  env.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(env).texture; scene.environmentIntensity = .62; const spin = az - (.588 - .5) * Math.PI * 2 ; scene.environmentRotation.y = -spin;
  const sun = new THREE.DirectionalLight(CFG.sun.color, CFG.sun.intensity); sun.castShadow = true; sun.shadow.mapSize.setScalar(hi ? 2048 : tier === 'mid' ? 2048 : 1024); const cam = sun.shadow.camera; const R = hi ? 30 : 24; Object.assign(cam, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 190 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; sun.shadow.radius = 2.2; scene.add(sun, sun.target);
  let csm = null; if (hi) { csm = new CSMShadowNode(sun, { cascades: 3, maxFar: 170, mode: 'custom', customSplitsCallback: (n, near, far, br) => br.push(.09, .32, 1), lightMargin: 90 }); sun.shadow.shadowNode = csm; }
  const hemi = new THREE.HemisphereLight(0xa9c8ee, 0x9a8468, .55); scene.add(hemi);
  // ---- sky dome (photographic) and aerial perspective
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2600, 48, 24, 0, Math.PI * 2, 0, Math.PI * 1130 / 2048), new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, fog: false, depthWrite: false })); const sc = texture(sky, uv()).rgb; dome.material.colorNode = mix(color(0xc3d3e2).mul(1.12), sc.pow(1.12).mul(1.5), smoothstep(.015, .2, uv().y)); dome.rotation.y = -spin; dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);
  const fogA = uniform(new THREE.Color(0xc4d2e0)), fogB = uniform(new THREE.Color(0xf0dcc0)), tc = new THREE.Color(); let mood = null; scene.fogNode = fog(mix(fogA, fogB, smoothstep(.2, 1, positionWorld.sub(cameraPosition).normalize().dot(new THREE.Vector3(sunDir.x, .1, sunDir.z).normalize()))), densityFogFactor(.0021));
  // ---- world
  let region = qs.get('region'); if (!THEMES[region]) { try { region = localStorage.getItem('bayrush.region'); } catch {} } if (!THEMES[region]) region = 'us';
  const audio = new Sound(), street = new Street(scene, M, props.scene, trees.scene, new Path(1, region), hi), player = new Player(hero, M, scene, hi), people = new People(scene, [pa, pb, pc], hi ? 9 : 5), game = new Game({ region, street, player, people, ui, audio, cam: camera });
  const post = makePipeline(renderer, scene, camera, tier); const setTier = q => { try { localStorage.setItem('bayrush.q', q); } catch {} if (!qs.has('q')) return location.reload(); const u = new URL(location.href); u.searchParams.set('q', q); location.replace(u); };
  ui.bind(game, audio, tier, setTier); bindInput(game, canvas); ui.regions(game, k => { try { localStorage.setItem('bayrush.region', k); } catch {} });
  // ---- size, dynamic resolution
  const maxPR = Math.min(devicePixelRatio, hi ? 1.75 : tier === 'mid' ? 1.6 : 1.15); let pr = maxPR; const size = () => { renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); if (csm?.mainFrustum) csm.updateFrustums(); }; size(); addEventListener('resize', size);
  // ---- camera rig
  const cp = new THREE.Vector3(), cl = new THREE.Vector3(), tp = new THREE.Vector3(), tl = new THREE.Vector3(); let duckK = 0, gy = 0, first = true, blend = 0, bob = 0;
  const rig = dt => { const p = player, portrait = innerHeight > innerWidth, C = CFG.cam, menu = game.phase === 'menu', sp = clamp((game.speed - 13) / 19); blend = damp(blend, menu ? 0 : 1, 2.6, dt); if (first) gy = p.y; gy = damp(gy, p.grounded ? p.y : Math.max(p.y - 1.4, gy > p.y ? p.y : gy), p.grounded ? 11 : 6, dt); const sl = game.path.slope(p.s + 6);
    const back = (portrait ? C.back + .5 : C.back) + sp * .35 + game.kick_ * .5 + game.boost * .15, look = C.look; const path = game.path, sb = p.s - back; let under = 0; for (const e of street.entities) if (e.kind === 'gate' && Math.abs(e.x - p.x * .72) < 1.7 && e.s - sb < 2.6 && e.s - sb > -1) under = 1; duckK = damp(duckK, under, under ? 16 : 5, dt); path.point(p.x * .72, sb, tp, gy + C.up + (portrait ? .6 : 0) - sp * .18 - sl * back * .55); tp.y = lerp(tp.y, path.h(sb) + .78, duckK); path.point(p.x * .6, p.s + look * .8, tl, gy + 1.0 + sl * look * .75); tl.lerp(cl.copy(p.root.position).setY(gy + 1), .22);
    if (blend < .995) { const t = blend * blend * (3 - 2 * blend), a = lerp(-2.45, 0, t) + (menu ? Math.sin(performance.now() * .00025) * .16 : 0), r = lerp(portrait ? 4.7 : 3.9, back, t); const off = portrait ? 0 : lerp(.95, 0, t); const c = Math.cos(a), s = Math.sin(a); const th = path.heading(p.s), ct = Math.cos(th), st = Math.sin(th), o = p.root.position, W = (v, dx, dy, db) => v.set(o.x + ct * dx - st * db, o.y + dy, o.z + st * dx + ct * db); W(cl, s * r, lerp(1.25, C.up, t), c * r); tp.lerpVectors(cl, tp, t * t * t); W(cl, off * c, lerp(portrait ? .5 : .95, 1, t), -off * s); tl.lerpVectors(cl, tl.clone(), t * t * t); }
    cp.copy(tp); if (!menu && p.grounded && !p.dead) bob += dt * game.speed * .75; const sh = game.shake * .12, n = performance.now() * .03; { const j = blend * sp * sp * (p.grounded ? .014 : .005); cp.y += (Math.sin(n * 2.9) + Math.sin(n * 4.7) * .6) * j; cp.x += Math.sin(n * 3.7) * j * .7; } cp.y += Math.sin(bob * 2) * .012 * sp + Math.sin(n * 1.7) * sh; cp.x += Math.sin(n * 2.3) * sh; camera.position.copy(cp); camera.lookAt(tl); camera.rotateZ((-p.vx * .0035 - clamp(p.kap * game.speed * game.speed * .011, -.13, .13)) * blend); const f = lerp(C.fov, C.fovMax, sp) + (portrait ? 7 : 0) + (p.grounded ? 0 : 2) + game.kick_ * 7 + game.boost * 2.5; const nf = lerp(portrait ? 46 : 36, f, blend); camera.fov = first ? nf : damp(camera.fov, nf, 5, dt); camera.updateProjectionMatrix(); first = false; };
  const aim = new THREE.Vector3(), v2 = new THREE.Vector2(); const tick = dt => { game.update(dt); rig(dt); { const t = street.theme(player.s), k = mood ? 1 - Math.exp(-1.1 * dt) : 1; mood = t; fogA.value.lerp(tc.set(t.fog[0]), k); fogB.value.lerp(tc.set(t.fog[1]), k); sun.color.lerp(tc.set(t.sun), k); sun.intensity = lerp(sun.intensity, t.sunK, k); street.vista.update(dt); street.petK.value = damp(street.petK.value, t.petals, 1.2, dt); street.petC.value.copy(camera.position).y += 1; } street.flush(player.s, game.phase === 'menu'); dome.position.copy(camera.position); game.path.point(0, player.s + (csm ? 0 : 12), sun.target.position, player.y); const tx = 2 * R / sun.shadow.mapSize.x; if (!csm) { sun.target.position.x = Math.round(sun.target.position.x / tx) * tx; sun.target.position.z = Math.round(sun.target.position.z / tx) * tx; } sun.position.copy(sun.target.position).addScaledVector(sunDir, 95); post.u.speed.value = damp(post.u.speed.value, game.phase === 'run' ? clamp((game.speed - 9) / 20, 0, 1.05) + game.boost * .3 : 0, 4, dt); if (game.phase === 'run') { camera.updateMatrixWorld(); const q = game.path.point(0, player.s + 26, aim, game.path.h(player.s + 26) + 1.2).project(camera); post.u.vanish.value.lerp(v2.set(clamp(q.x * .5 + .5, .2, .8), clamp(q.y * .5 + .5, .35, .75)), 1 - Math.exp(-6 * dt)); aim.copy(player.root.position).setY(player.y + .85).project(camera); post.u.hero.value.set(aim.x * .5 + .5, aim.y * .5 + .5); } post.u.aspect.value = Math.min(1.6, camera.aspect); post.u.hit.value = damp(post.u.hit.value, player.dead ? .5 : game.stumbleT > 4.4 ? .35 : 0, 8, dt); };
  for (let i = 0; i < 6; i++) street.update(0); tick(1 / 60); ui.status('準備場景 0%'); ui.bar(0); await new Promise(r => setTimeout(r, 40));
  { // Reveal the scene a few meshes at a time: each batch compiles its shaders and uploads its textures, then
    // yields, so the phone stays responsive and the progress shown is real.
    for (const k in street.pools) street.pools[k].warm(); const all = [], hid = []; scene.traverse(o => { if (o.isMesh) all.push([o, o.visible, o.frustumCulled]); else if (!o.visible) { hid.push(o); if (gpu) o.visible = true; } });
    // WebGPU：連同鏡頭外與尚未出現的物件一起平行編譯，並等顯示卡真的做完才放行，否則開始滑之後會凍結十幾秒。
    const drain = () => gpu ? renderer.backend.device.queue.onSubmittedWorkDone() : null, par = gpu ? parallelPipelines(renderer) : null;
    for (const a of all) { a[0].visible = false; if (gpu) a[0].frustumCulled = false; }
    const t0 = performance.now(), keep = pr; pr = .1; size(); let i = 0, n = 2, worst = 0; while (i < all.length) { const b = i, e = Math.min(all.length, i + n); for (; i < e; i++) all[i][0].visible = gpu || all[i][1]; const t = performance.now(); post.render(); const d = performance.now() - t; worst = Math.max(worst, d); for (let j = b; j < e; j++) all[j][0].visible = false; n = d > 120 ? Math.max(1, n >> 1) : d < 50 ? Math.min(24, n + 2) : n; const q = i / all.length * (gpu ? .3 : 1); ui.status(`準備場景 ${Math.round(q * 100)}%`); ui.bar(q); await new Promise(r => setTimeout(r, 0)); }
    if (par) { // 編譯完成後把全部物件真正畫一次，貼圖與緩衝也在這時上傳完
      await par.finish(k => { ui.status(`準備場景 ${Math.round(30 + k * 65)}%`); ui.bar(.3 + k * .65); }); for (const [o] of all) o.visible = true; post.render(); await drain(); }
    for (const [o, v, c] of all) { o.visible = v; o.frustumCulled = c; } for (const o of hid) o.visible = false; pr = keep; size(); window.__marks = [Math.round(performance.now() - t0), Math.round(worst), all.length]; street.flush(player.s, true); post.render(); await drain(); } ui.ready = true; ui.menu(game.best); try { localStorage.removeItem(BOOT); } catch {} document.getElementById('load').classList.add('off'); setTimeout(() => { document.getElementById('load').hidden = true; }, 600);
  document.getElementById('load').hidden = false;
  let last = performance.now(), slow = 0, fast = 0, avg = 16; const loop = now => { const raw = clamp(now - last, 0, 140); last = now; if (!raw) return; /* the first rAF stamp can predate 'last' */ avg = avg * .95 + raw * .05; if (avg > 21) slow++; else slow = 0; if (avg < 17.4) fast++; else fast = 0; if (slow > 50 && pr > .8) { pr = Math.max(.8, pr * .87); slow = 0; size(); } else if (fast > 900 && pr < maxPR) { pr = Math.min(maxPR, pr * 1.08); fast = 0; size(); }
    if (qs.has('bot')) { game.bot(); } const dt = raw / 1000, n = Math.max(1, Math.ceil(dt / .024)); // real time at any frame rate, in small steps
    for (let i = 0; i < n; i++) i < n - 1 ? game.update(dt / n) : tick(dt / n); post.render(); };
  let frames = 0; const safe = t => { if (dead) return; try { loop(t); frames++; } catch (e) { renderer.setAnimationLoop(null); trouble(e); } };
  if (!qs.has('test')) { renderer.setAnimationLoop(safe); setTimeout(() => { if (!frames && !document.hidden) trouble(new Error('畫面沒有開始更新')); }, 8000); }
  Object.assign(window, { __g: { game, player, street, renderer, scene, camera, tick, post, gpu, tier, THREE, step: (n, dt = 1 / 60, bot = true) => { for (let i = 0; i < n; i++) { if (bot) game.bot(); tick(dt); } } }, ready: true });
}
boot().catch(trouble);
