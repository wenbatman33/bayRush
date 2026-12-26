"""把 design/hero/hero_highres.glb（單一網格）修色、減面、算骨架權重，輸出給 tools/rig_hero.mjs 組裝。
用法：Blender -b -P tools/build_hero.py -- <輸出暫存夾>
座標：原模型高 1 單位、臉朝 -Y、角色左側為 +X；輸出時放大 S 倍並轉成 glTF 的 Y 朝上。
"""
import bpy, bmesh, sys, os, json, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
OUT = sys.argv[-1]; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.makedirs(OUT, exist_ok=True)
S = 1.8; LOD = dict(hi=90000, mid=36000)
# ---- 關節位置（量自正面、側面特寫）；R 側鏡射
J = {'Pelvis': (0,.02,.497), 'Spine': (0,.022,.560), 'Spine1': (0,.026,.640), 'Spine2': (0,.030,.720), 'Neck': (0,.034,.830), 'Head': (0,.025,.870)}
SIDE = {'Clavicle': (.022,.034,.803), 'UpperArm': (.095,.035,.772), 'Forearm': (.177,.030,.648), 'Hand': (.241,.024,.556),
 'Thigh': (.052,.022,.485), 'Calf': (.078,.022,.275), 'Foot': (.098,.040,.078), 'Toe0': (.108,-.040,.015),
 'Finger0': (.238,.004,.545), 'Finger01': (.233,-.010,.520), 'Finger02': (.232,-.016,.506), 'Finger1': (.258,.003,.522), 'Finger11': (.268,-.002,.505), 'Finger12': (.273,-.004,.490),
 'Finger2': (.262,.0145,.522), 'Finger21': (.274,.0145,.502), 'Finger22': (.280,.015,.486), 'Finger3': (.264,.028,.522), 'Finger31': (.275,.031,.505), 'Finger32': (.280,.033,.489),
 'Finger4': (.262,.041,.524), 'Finger41': (.270,.046,.509), 'Finger42': (.274,.049,.496)}
TIP = {'Finger02': (.232,-.022,.484), 'Finger12': (.279,-.006,.477), 'Finger22': (.284,.015,.468), 'Finger32': (.283,.034,.471), 'Finger42': (.278,.051,.478), 'Toe0': (.112,-.095,.015)}
NEXT = {'Clavicle': 'UpperArm', 'UpperArm': 'Forearm', 'Forearm': 'Hand', 'Hand': 'Finger2', 'Thigh': 'Calf', 'Calf': 'Foot', 'Foot': 'Toe0', **{f'Finger{i}': f'Finger{i}1' for i in range(5)}, **{f'Finger{i}1': f'Finger{i}2' for i in range(5)}}
seg = {'Pelvis': (J['Pelvis'], J['Spine']), 'Spine': (J['Spine'], J['Spine1']), 'Spine1': (J['Spine1'], J['Spine2']), 'Spine2': (J['Spine2'], J['Neck']), 'Neck': (J['Neck'], J['Head']), 'Head': (J['Head'], (0,.02,.985))}
for sd, m in (('L ', 1), ('R ', -1)):
    f = lambda p: (p[0]*m, p[1], p[2])
    for k, p in SIDE.items(): J[sd+k] = f(p); seg[sd+k] = (f(p), f(SIDE[NEXT[k]] if k in NEXT else TIP[k]))
names = list(seg)
sm = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=f'{ROOT}/design/hero/hero_highres.glb')
src = next(o for o in bpy.data.objects if o.type == 'MESH')
bm = bmesh.new(); bm.from_mesh(src.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bm.to_mesh(src.data); bm.free()   # 貼圖接縫處先焊起來，減面才不會裂開

# ---- 逐頂點取貼圖顏色
def image(n): return next(i for i in bpy.data.images if n in i.name)
base = image('basecolor'); W = base.size[0]; px = np.empty(W*W*4, np.float32); base.pixels.foreach_get(px); px = px.reshape(W, W, 4)
def arrays(me):
    n = len(me.vertices); P = np.empty(n*3, np.float32); me.vertices.foreach_get('co', P); N = np.empty(n*3, np.float32); me.vertices.foreach_get('normal', N)
    li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); uv = np.empty(len(me.loops)*2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv)
    return P.reshape(-1, 3), N.reshape(-1, 3), li, uv.reshape(-1, 2)
def colour(P, li, uv):
    c = np.zeros((len(P), 3)); k = np.zeros(len(P)); ij = np.clip((uv*W).astype(int), 0, W-1); np.add.at(c, li, px[ij[:, 1], ij[:, 0], :3]); np.add.at(k, li, 1); return c/np.maximum(k, 1)[:, None]
P, N, li, uv = arrays(src.data); C = colour(P, li, uv); R, G, B = C.T
skin = (R > .42) & (R-B > .14) & (R > G*1.12); teal = (G >= R*1.04) & (G > .12)

# ---- 修色：薄薄的髮尖被染成膚色 → 染回髮色；領口邊緣的膚色 → 衣服色
tree = BVHTree.FromPolygons([tuple(p) for p in P], [tuple(p.vertices) for p in src.data.polygons])
x, y, z = P.T; ax = abs(x); cand = np.where(((R-B > .1) & (z > .845)) | (skin & (z > .80) & (z <= .845)))[0]; thick = np.full(len(P), 9.)
for i in cand:
    d = -Vector(N[i]); h = tree.ray_cast(Vector(P[i])+d*2e-4, d); thick[i] = h[3] if h[0] else 9
ear = (y > .004) & (y < .034) & (z > .878) & (z < .912) & (ax > .033); face = (y < -.005) & (ax < .036) & (z < .9) | (ax < .03) & (z < .9) & (y < .0)
warm = R > .3
hairfix = warm & (thick < .012) & (z > .848) & ~ear & ~face; hairfix |= warm & (z > .912) & (ax > .045)
collar = skin & (thick < .008) & (z > .80) & (z <= .838) & (np.hypot(x, y-.03) > .034)
print('FIX hair', hairfix.sum(), 'collar', collar.sum())
tri = np.array([p.loop_indices[:] for p in src.data.polygons]); vt = li[tri]
rgb = px[..., :3].copy(); hairC = np.median(C[(z > .93) & (R < .3)], 0); teeC = np.median(C[teal & (z > .7) & (z < .8)], 0)
def raster(T):      # 把三角形畫成 UV 遮罩，外擴 2 像素蓋過接縫，再柔化邊緣
    a = np.zeros((W, W), np.float32)
    for t in uv[T]*W:
        lo = np.clip(np.floor(t.min(0)).astype(int)-1, 0, W-1); hi = np.clip(np.ceil(t.max(0)).astype(int)+1, 0, W-1); gx, gy = np.meshgrid(np.arange(lo[0], hi[0]+1)+.5, np.arange(lo[1], hi[1]+1)+.5); (ax_, ay), (bx, by), (cx, cy) = t
        den = (by-cy)*(ax_-cx)+(cx-bx)*(ay-cy)
        if abs(den) < 1e-9: continue
        u0 = ((by-cy)*(gx-cx)+(cx-bx)*(gy-cy))/den; v0 = ((cy-ay)*(gx-cx)+(ax_-cx)*(gy-cy))/den; e = 1.2/max(np.sqrt(abs(den)), 1.); a[lo[1]:hi[1]+1, lo[0]:hi[0]+1][(u0 > -e) & (v0 > -e) & (u0+v0 < 1+e)] = 1
    roll = lambda q, k, ax: np.roll(q, k, ax)
    for ax in (0, 1): a = np.maximum.reduce([roll(a, k, ax) for k in (-1, 0, 1)])
    for ax in (0, 1, 0, 1): a = (roll(a, -1, ax)+2*a+roll(a, 1, ax))/4
    return a[..., None]
for mask, tint, soft in ((hairfix, hairC, True), (collar, teeC, False)):
    a = raster(tri[mask[vt].any(1)]); on = a[..., 0] > .5; lum = rgb.mean(-1, keepdims=True); br = lum[on & (rgb[..., 0] > .42)]; ref = br.mean() if br.size else 1
    if soft: a = a*np.clip((rgb[..., :1]-.3)/.12, 0, 1)      # 已經是深色的髮絲不動，只把膚色壓成髮色並保留明暗
    rgb = rgb*(1-a)+np.clip(lum/ref, .6, 1.35)*tint.astype(np.float32)*a
def save(n, q):
    h = q.shape[0]; im = bpy.data.images.new(n, h, h); im.pixels.foreach_set(np.concatenate([np.clip(q, 0, 1), np.ones((h, h, 1), np.float32)], -1).astype(np.float32).ravel()); im.filepath_raw = f'{OUT}/{n}.png'; im.file_format = 'PNG'; im.save()
half = lambda q: q.reshape(q.shape[0]//2, 2, q.shape[1]//2, 2, 3).mean((1, 3))
def raw(n): im = image(n); q = np.empty(W*W*4, np.float32); im.pixels.foreach_get(q); return q.reshape(W, W, 4)[..., :3]
nm, rm = raw('normal'), raw('_rm'); save('hi_base', rgb); save('mid_base', half(rgb)); save('hi_normal', nm); save('mid_normal', half(nm)); save('hi_rm', half(rm)); save('mid_rm', half(half(rm)))

# ---- 骨架權重：在乾淨的體素外殼上算熱擴散，再轉移到每個精細度
px2 = src.copy(); px2.data = src.data.copy(); bpy.context.collection.objects.link(px2); bpy.context.view_layer.objects.active = px2
bpy.ops.object.select_all(action='DESELECT'); px2.select_set(True); md = px2.modifiers.new('v', 'REMESH'); md.mode = 'VOXEL'; md.voxel_size = .0036; bpy.ops.object.modifier_apply(modifier='v'); K = 20      # 放大後才算得出熱擴散
bm = bmesh.new(); bm.from_mesh(px2.data); bm.verts.ensure_lookup_table(); lab = [-1]*len(bm.verts); parts = []      # 只留最外層的殼，內部空腔會讓解算失敗
for v in bm.verts:
    if lab[v.index] >= 0: continue
    st = [v]; lab[v.index] = len(parts); grp = [v]
    while st:
        for e in st.pop().link_edges:
            for q in e.verts:
                if lab[q.index] < 0: lab[q.index] = len(parts); st.append(q); grp.append(q)
    parts.append(grp)
big = max(range(len(parts)), key=lambda i: len(parts[i])); print('PARTS', sorted(map(len, parts), reverse=True)[:6]); bmesh.ops.delete(bm, geom=[v for v in bm.verts if lab[v.index] != big], context='VERTS'); bm.to_mesh(px2.data); bm.free()
for v in px2.data.vertices: v.co *= K
arm = bpy.data.objects.new('a', bpy.data.armatures.new('a')); bpy.context.collection.objects.link(arm); bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
for k, (a, b) in seg.items(): e = arm.data.edit_bones.new(k); e.head = Vector(a)*K; e.tail = Vector(b)*K
bpy.ops.object.mode_set(mode='OBJECT'); px2.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = arm; bpy.ops.object.parent_set(type='ARMATURE_AUTO')
n = len(px2.data.vertices); PW = np.zeros((n, len(names)), np.float32); gi = {g.index: names.index(g.name) for g in px2.vertex_groups}
for v in px2.data.vertices:
    for g in v.groups: PW[v.index, gi[g.group]] = g.weight
print('PROXY', n, 'unweighted', int((PW.sum(1) < .01).sum()))
kd = KDTree(n)
for v in px2.data.vertices: kd.insert(v.co/K, v.index)
kd.balance(); col = lambda *q: [names.index(s+k) for s in ('L ', 'R ') for k in q]
ARMS = col('UpperArm', 'Forearm', 'Hand', *[k for k in SIDE if 'Finger' in k]); LOW = col('Forearm', 'Hand', *[k for k in SIDE if 'Finger' in k]); HEAD = names.index('Head'); NECK = names.index('Neck')

def weights(P, C):
    w = np.zeros((len(P), len(names)), np.float32)
    for i, p in enumerate(P):
        for _, j, d in kd.find_n(p, 4): w[i] += PW[j]/(d+1e-4)
    x, y, z = P.T; ax = abs(x); R, G, B = C.T; armz = (ax > .125) & (z < .72) & (ax > .125+(.70-z)*.3)      # 手臂與垂下的衣襬互不影響
    body = ~armz & (z < .70); w[np.ix_(body, LOW)] = 0; other = [i for i in range(len(names)) if i not in ARMS]; far = armz & (z < .63); w[np.ix_(far, other)] = 0
    for sd in (0, 1): bad = (x < -.004) if sd == 0 else (x > .004); w[np.ix_(bad, [names.index(('L ' if sd == 0 else 'R ')+k) for k in SIDE if k not in ('Thigh',)])] = 0
    hair = (R < .33) & (R > B*1.15) & (z > .842); head = np.maximum(sm(.856, .874, z), np.maximum(hair*1., sm(-.004, -.018, y)*sm(.838, .846, z)))[:, None]; h1 = np.zeros_like(w); h1[:, HEAD] = 1
    # 袖子整片跟著上臂，袖裡的手臂也是：手肘彎曲時皮膚才不會從袖口上緣穿出來
    tee = (G >= R*1.04) & (G > .1)
    for s_ in ('L ', 'R '):
        u, f = names.index(s_+'UpperArm'), names.index(s_+'Forearm'); m = (ax > .115) & (z > .636) & ((x > 0) == (s_ == 'L ')) & (tee | (z > .658)); w[m, u] += w[m, f]; w[m, f] = 0
    w /= np.maximum(w.sum(1, keepdims=True), 1e-6); w = w*(1-head)+h1*head
    shoe = z < .083; ft = col('Foot', 'Toe0'); q = w[shoe]; k = np.zeros(len(names)); k[ft] = 1; q = q*k; zero = q.sum(1) < .02; q[zero, :] = 0; q[zero & (x[shoe] > 0), names.index('L Foot')] = 1; q[zero & (x[shoe] <= 0), names.index('R Foot')] = 1; w[shoe] = q
    top = np.argsort(-w, 1)[:, :4]; tw = np.take_along_axis(w, top, 1); tw[tw < .01] = 0; tw /= np.maximum(tw.sum(1, keepdims=True), 1e-6); return top.astype(np.uint8), tw.astype(np.float32)
def sway(P, C):      # x：布料鬆動量，y：頭髮飄動量
    x, y, z = P.T; ax = abs(x); R, G, B = C.T; tee = (G >= R*1.04) & (G > .1) & (z > .46); hem = tee*(ax < .125)*sm(.66, .47, z); slv = tee*(ax > .11)*sm(.76, .66, z)*.2
    pant = ~tee & (z < .47) & (z > .1) & (B >= R*.95); leg = pant*sm(.44, .2, z)*sm(.085, .13, z)*.5
    hr = (R < .33) & (R > B*1.15) & (z > .845); r = np.sqrt(x**2+(y-.02)**2+(z-.92)**2); return np.stack([np.maximum(np.maximum(hem, slv), leg), hr*sm(.05, .085, r)], 1).astype(np.float32)

info = dict(scale=S, names=names, joints=J, tips={k: seg[k][1] for k in names}, lod={})
for lod, target in LOD.items():
    o = src.copy(); o.data = src.data.copy(); bpy.context.collection.objects.link(o); bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True)
    g = o.vertex_groups.new(name='d'); keep = np.where((P[:, 2] > .85) & (P[:, 1] < .0) & (abs(P[:, 0]) < .04) | (abs(P[:, 0]) > .22) & (P[:, 2] < .56))[0]; g.add([int(i) for i in np.setdiff1d(np.arange(len(P)), keep)], 1, 'REPLACE'); g.add([int(i) for i in keep], .25, 'REPLACE')   # 臉與手指多留一些面
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = target/len(o.data.polygons); m.vertex_group = 'd'; m.vertex_group_factor = .6; m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
    p, nr, l, u = arrays(o.data); c = colour(p, l, u); ji, jw = weights(p, c); sw = sway(p, c)
    key = np.concatenate([l[:, None].astype(np.float64), np.round(u*65536)], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); vi = l[first]; idx = inv.reshape(-1).astype(np.uint32)
    y_up = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1).astype(np.float32); U = u[first].copy(); U[:, 1] = 1-U[:, 1]
    for nme, a in dict(pos=y_up(p[vi])*S, nor=y_up(nr[vi]), uv=U.astype(np.float32), joi=ji[vi], wei=jw[vi], sway=sw[vi], idx=idx).items(): np.ascontiguousarray(a).tofile(f'{OUT}/{lod}_{nme}.bin')
    face = (p[:, 2] > .85) & (p[:, 1] < 0) & (abs(p[:, 0]) < .04); info['lod'][lod] = dict(verts=len(vi), tris=len(idx)//3); print('LOD', lod, info['lod'][lod], 'face verts', int(face.sum()), 'sway', sw.mean(0))
json.dump(info, open(f'{OUT}/info.json', 'w'))
