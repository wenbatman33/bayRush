"""Retarget CMU mocap (BVH) onto a Microsoft Rocketbox avatar and export a GLB.
usage: python build_character.py <raw_dir> <Avatar_Name> <out.glb> <hero|ped> [texsize]
"""
import bpy, sys, os, glob, numpy as np
from mathutils import Matrix, Quaternion, Vector
sys.path.insert(0, os.path.dirname(__file__))
from bvh import load, fk
raw, name, out, mode = sys.argv[1:5]; TEX = int(sys.argv[5]) if len(sys.argv) > 5 else 1024
C = np.array([[1,0,0],[0,0,-1],[0,1,0]], float)          # BVH Y-up -> Blender Z-up
# clip: file, start, end (120 fps), options
CLIPS = dict(   # CMU subject 134 is a real skateboarder (goofy: right foot forward, left foot pushes)
  ride=('134_02',196,260,'pingpong travel'), ride2=('134_12',0,92,'pingpong travel'), ride3=('134_13',0,116,'pingpong travel'), push=('134_02',40,170,'travel'), carveL=('134_07',206,238,'pingpong travel'), carveR=('134_08',176,216,'pingpong travel'),
  duck=('134_01',170,300,'travel'), jump=('134_05',200,322,'travel'), fall=('90_18',68,168,''))
if mode == 'ped': CLIPS = dict(walk=('16_15',None,None,'loop'), idle=('90_16',0,220,'pingpong'))
MAP = {'Spine':'Hips','Spine1':'LowerBack','Spine2':'Spine1','Neck':'Neck','Head':'Head',
 **{f'{s} {t}':f'{S}{b}' for s,S in(('L','Left'),('R','Right')) for t,b in(('Clavicle','Shoulder'),('UpperArm','Arm'),('Forearm','ForeArm'),('Hand','Hand'),('Thigh','UpLeg'),('Calf','Leg'),('Foot','Foot'),('Toe0','ToeBase'))}}
ALIGN = {'UpperArm':('Forearm','ForeArm'),'Forearm':('Hand','Hand'),'Thigh':('Calf','Leg'),'Calf':('Foot','Foot')}

bpy.ops.wm.read_factory_settings(use_empty=True)
base = glob.glob(f'{raw}/av/Assets/Avatars/*/{name}')[0]
bpy.ops.import_scene.fbx(filepath=f'{base}/Export/{name}.fbx')
arm = next(o for o in bpy.data.objects if o.type=='ARMATURE')
for o in list(bpy.data.objects):
    if o.type=='EMPTY': bpy.data.objects.remove(o)
mesh = next(o for o in bpy.data.objects if o.type=='MESH')
for a in list(bpy.data.actions): bpy.data.actions.remove(a)
STEP = 2 if mode=='hero' else 4   # 60 fps for the player, 30 for pedestrians
bpy.context.scene.render.fps = 120//STEP
if arm.animation_data: arm.animation_data_clear()

# ---- materials
def img(kind, part):
    f = glob.glob(f'{base}/Textures/*_{part}_{kind}.tga')
    if not f: return None
    im = bpy.data.images.load(f[0]); s = TEX if part=='body' else max(512,TEX//2)
    im.scale(s, s); return im
for m in mesh.data.materials:
    part = 'head' if 'head' in m.name else 'opacity' if 'opac' in m.name else 'body'
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(b.outputs[0], o.inputs[0])
    b.inputs['Roughness'].default_value = .62 if part=='head' else .82; b.inputs['Metallic'].default_value = 0
    ci = img('color', part)
    if ci:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = ci; nt.links.new(t.outputs[0], b.inputs['Base Color'])
        if part=='opacity': nt.links.new(t.outputs[1], b.inputs['Alpha'])
    ni = img('normal', part)
    if ni:
        ni.colorspace_settings.name='Non-Color'; t = nt.nodes.new('ShaderNodeTexImage'); t.image = ni
        n = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t.outputs[0], n.inputs['Color']); nt.links.new(n.outputs[0], b.inputs['Normal'])
    m.name = part

if mode == 'hero':
    import build_garments; build_garments.build(mesh, arm)

# ---- rest data (world space)
W = arm.matrix_world.copy(); Wr = np.array(W.to_quaternion().to_matrix()); bones = arm.data.bones
def bn(k): return 'Bip01 '+k
rest = {b.name: np.array(b.matrix_local.to_3x3()) for b in bones}
restW = {k: Wr@v for k,v in rest.items()}; headW = {b.name: np.array(W@b.head_local) for b in bones}
legT = np.linalg.norm(headW[bn('L Thigh')]-headW[bn('L Calf')])+np.linalg.norm(headW[bn('L Calf')]-headW[bn('L Foot')])
def between(a,b): return np.array(Vector(a).rotation_difference(Vector(b)).to_matrix())
order = [b.name for b in bones if b.name.replace('Bip01 ','') in MAP]
pb = arm.pose.bones
for p in pb: p.rotation_mode='QUATERNION'

def sample(f):
    J,ft,D = load(f'{raw}/mc/{f}.bvh'); P,R = fk(J,D); ix = {j['n']:i for i,j in enumerate(J)}
    return ix, P@C.T, np.einsum('ij,nmjk,kl->nmil',C,R,C.T)
arm.animation_data_create()
for clip,(f,s,e,opt) in CLIPS.items():
    ix,P,R = sample(f); P0,R0 = P[0],R[0]; P,R = P[1:],R[1:]
    if s is None:      # best matching stride cycle
        best=(1e9,); N=len(P); L=(60,105) if clip=='run' else (110,150)
        feat=lambda t:(P[t]-P[t,0]).ravel()
        for a in range(20,N-L[0]-5,2):
            for b in range(a+L[0],min(N-4,a+L[1])):
                d=np.linalg.norm(feat(a)-feat(b))+np.linalg.norm((feat(a+3)-feat(a))-(feat(b+3)-feat(b)))*2
                if d<best[0]: best=(d,a,b)
        _,s,e=best
    e=min(e,len(P)-1)
    k = legT/(np.linalg.norm(P0[ix['LeftUpLeg']]-P0[ix['LeftLeg']])+np.linalg.norm(P0[ix['LeftLeg']]-P0[ix['LeftFoot']]))
    # heading: travel direction for locomotion, hip facing otherwise -> rotate to -Y
    d = P[min(len(P)-1,e),0]-P[s,0]; d[2]=0
    if 'travel' not in opt and (np.linalg.norm(d)*k < .8 or clip in('fall','idle')):
        d = np.cross(P[s,ix['LeftUpLeg']]-P[s,ix['RightUpLeg']],[0,0,1.]); d[2]=0
    if clip in('push','duck','jump'): d=P[s+40,0]-P[s,0]; d[2]=0   # heading at the start of the move
    d/=np.linalg.norm(d); ang=np.arctan2(-1,0)-np.arctan2(d[1],d[0]); ca,sa=np.cos(ang),np.sin(ang); Y=np.array([[ca,-sa,0],[sa,ca,0],[0,0,1]])
    # rest pose heading (CMU T-pose faces +Z => -Y after conversion)
    feet=[ix[n] for n in('LeftToeBase','RightToeBase','LeftFoot','RightFoot','LeftToeBase_end','RightToeBase_end')]
    floor=np.percentile(P[:,feet,2].min(1),4)
    T=np.arange(s,e+1e-6,(e-s)/max(1,round((e-s)/STEP))); T=np.round(T).astype(int)
    hz=(P[T,0,2]-floor)*k
    if opt=='air':
        low=(P[T][:,feet,2].min(1)-floor)*k; low=np.clip(low-.03,0,None); low=np.convolve(np.pad(low,2,'edge'),np.ones(5)/5,'valid'); hz=hz-low
    A={}
    for t,sname in MAP.items():
        key=t.split()[-1]
        if key in ALIGN and ' ' in t:
            side,S=(t[0],'Left' if t[0]=='L' else 'Right'); c,sc=ALIGN[key]
            A[t]=between(headW[bn(f'{side} {c}')]-headW[bn(t)], P0[ix[S+sc]]-P0[ix[sname]])
        else: A[t]=np.eye(3)
    act=bpy.data.actions.new(clip); arm.animation_data.action=act; prev={}
    ankle=headW[bn('L Foot')][2]; hip0=headW[bn('L Thigh')][2]
    srcAnk=(P0[ix['LeftFoot'],2]-P0[feet,2].min())*k
    frames=[]
    for fi,t in enumerate(T):
        pose={}
        for b in bones:
            nme=b.name; key=nme.replace('Bip01 ',''); par=b.parent
            if key=='Pelvis': pose[nme]=Y@R[t,0]@R0[0].T@restW[nme]
            elif key in MAP: j=ix[MAP[key]]; pose[nme]=Y@R[t,j]@R0[j].T@A[key]@restW[nme]
            else: pose[nme]=pose[par.name]@restW[par.name].T@restW[nme]
        frames.append((pose,hz[fi]))
    n=len(frames)
    def key(fr,pose,h):
        for b in bones:
            nme=b.name;k2=nme.replace('Bip01 ','')
            if not(k2=='Pelvis' or k2 in MAP): continue
            p=pb[nme]
            if b.parent: loc=(restW[b.parent.name].T@restW[nme]).T@(pose[b.parent.name].T@pose[nme])
            else: loc=restW[nme].T@pose[nme]
            q=Matrix(loc).to_quaternion()
            if nme in prev and prev[nme].dot(q)<0: q.negate()
            prev[nme]=q.copy(); p.rotation_quaternion=q; p.keyframe_insert('rotation_quaternion',frame=fr)
            if k2=='Pelvis':
                dz=h+(ankle-srcAnk)-hip0
                off=restW[nme].T@np.array([0,0,dz])/W.to_scale()[0]
                p.location=off; p.keyframe_insert('location',frame=fr)
    if opt=='loop':
        m=6      # cross-fade the tail into the head so the cycle closes
        for i in range(m):
            w=(i+1)/(m+1)*.5; 
            a,ha=frames[n-m+i]; 
        for fi in range(n):
            pose,h=frames[fi]
            u=fi/(n-1); err={}
            w=u-.5       # distribute the closing error linearly over the cycle
            f0,h0=frames[0]; f1,h1=frames[-1]; np_={}
            for nme in pose:
                dq=Matrix(f0[nme]@f1[nme].T).to_quaternion()
                wq=Quaternion().slerp(dq,abs(w)) if w>0 else Quaternion().slerp(dq.inverted(),abs(w))
                np_[nme]=np.array(wq.to_matrix())@pose[nme]
            key(fi,np_,h+(h0-h1)*w)
    elif 'pingpong' in opt:
        for fi in range(2*n-1):
            i=fi if fi<n else 2*n-2-fi; key(fi,*frames[i])
    else:
        for fi in range(n): key(fi,*frames[fi])
    tr=arm.animation_data.nla_tracks.new(); tr.name=clip; tr.strips.new(clip,0,act); arm.animation_data.action=None
    spd=np.linalg.norm((P[e,0]-P[s,0])[:2])*k/((e-s)/120)
    print(f'CLIP {clip} {f} {s}-{e} frames={n} dur={(n-1)*STEP/120:.2f}s speed={spd:.2f}m/s hz={hz.min():.2f}..{hz.max():.2f}')
for p in pb: p.rotation_quaternion=(1,0,0,0); p.location=(0,0,0)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_animation_mode='NLA_TRACKS',export_image_format='WEBP',export_image_quality=86,export_tangents=False,export_yup=True,export_skins=True,export_def_bones=False,export_optimize_animation_size=True)
print('OUT',out,os.path.getsize(out)//1024,'KB')
