"""Cut the avatar's T-shirt and jeans out of the body mesh, turn them into oversized garments (boxy tee, wide-leg
trousers) and remove the skin they hide. Imported by build_character.py."""
import bpy, bmesh, math
from mathutils import Vector
def build(mesh, arm):
    W=mesh.matrix_world; Wi=W.inverted(); names=[g.name.replace('Bip01 ','') for g in mesh.vertex_groups]
    bones={b.name.replace('Bip01 ',''):arm.matrix_world@b.head_local for b in arm.data.bones}
    body_i=next(i for i,m in enumerate(mesh.data.materials) if m.name.startswith('body'))
    def dom(v): 
        d={}
        for g in v.groups: k=names[g.group]; d[k]=d.get(k,0)+g.weight
        return max(d,key=d.get) if d else ''
    D=[dom(v) for v in mesh.data.vertices]; P=[W@v.co for v in mesh.data.vertices]
    sleeve=.60   # how far down the upper arm the original sleeve reaches
    def armT(p,s): a=bones[s+' UpperArm'];b=bones[s+' Forearm'];return (p-a).dot(b-a)/(b-a).length_squared
    def kind(p):
        vs=[D[i] for i in p.vertices]; c=sum((P[i] for i in p.vertices),Vector())/len(p.vertices)
        if p.material_index!=body_i: return ''
        if all(any(t in k for t in('Spine','Clavicle','UpperArm','Neck','Pelvis')) for k in vs) and c.z>.985:
            if any('Neck' in k for k in vs) and c.z>1.535: return ''
            for s in('L','R'):
                if any(k==s+' UpperArm' for k in vs) and armT(c,s)>sleeve: return ''
            return 'tee'
        if any(t in vs[0] for t in('Spine','Pelvis','Thigh','Calf')) and .10<c.z<=1.03: return 'pants'
        return ''
    K=[kind(p) for p in mesh.data.polygons]; out=[]
    def garment(name,sel):
        me=mesh.copy(); me.data=mesh.data.copy(); me.name=name; bpy.context.scene.collection.objects.link(me)
        bm=bmesh.new(); bm.from_mesh(me.data); bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if K[f.index]!=sel],context='FACES')
        bm.transform(W); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.002); bmesh.ops.triangulate(bm,faces=bm.faces)
        # keep the main shell only
        seen=set(); isl=[]
        for v in bm.verts:
            if v in seen: continue
            st=[v];c=[]; seen.add(v)
            while st:
                q=st.pop();c.append(q)
                for e in q.link_edges:
                    o=e.other_vert(q)
                    if o not in seen: seen.add(o);st.append(o)
            isl.append(c)
        isl.sort(key=len,reverse=True)
        bmesh.ops.delete(bm,geom=[v for c in isl[1:] for v in c],context='VERTS'); bmesh.ops.holes_fill(bm,edges=bm.edges,sides=7); bmesh.ops.triangulate(bm,faces=bm.faces)
        for _ in range(3):
            L=[e for e in bm.edges if e.calc_length()>.062]
            if L: bmesh.ops.subdivide_edges(bm,edges=L,cuts=1); bmesh.ops.triangulate(bm,faces=bm.faces)
        bmesh.ops.dissolve_degenerate(bm,dist=.012,edges=bm.edges); bmesh.ops.triangulate(bm,faces=bm.faces)
        for _ in range(3): bmesh.ops.smooth_vert(bm,verts=[v for v in bm.verts if not v.is_boundary],factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
        return me,bm
    def loops(bm):
        E=set(e for e in bm.edges if e.is_boundary);R=[]
        while E:
            e=E.pop();c={e};st=list(e.verts)
            while st:
                v=st.pop()
                for x in v.link_edges:
                    if x in E: E.discard(x);c.add(x);st+=x.verts
            R.append(c)
        return [r for r in R if len(r)>7]
    def grow(bm,ring,step,n,shape):
        ed=list(ring)
        for i in range(n):
            r=bmesh.ops.extrude_edge_only(bm,edges=ed); nv=[g for g in r['geom'] if isinstance(g,bmesh.types.BMVert)]; ed=[g for g in r['geom'] if isinstance(g,bmesh.types.BMEdge) and g.is_boundary and all(v in nv for v in g.verts)]
            for v in nv: shape(v,i+1)
    # ---- T-shirt
    me,bm=garment('tee','tee'); bm.normal_update()
    for ring in loops(bm):
        c=sum((e.verts[0].co for e in ring),Vector())/len(ring)
        if abs(c.x)>.15:   # sleeve: lengthen to the elbow and open it up
            s='L' if (c-bones['L UpperArm']).length<(c-bones['R UpperArm']).length else 'R'; ax=(bones[s+' Forearm']-bones[s+' UpperArm']).normalized(); o=bones[s+' UpperArm']
            pl=max((e.verts[0].co-o).dot(ax) for e in ring)
            for e in ring:
                for v in e.verts: v.co+=ax*(pl-(v.co-o).dot(ax))*.8
            grow(bm,ring,.03,3,lambda v,i:setattr(v,'co',v.co+ax*.03))
        elif c.z<1.2:      # hem: drop it over the hips
            lo=min(e.verts[0].co.z for e in ring)
            for e in ring:
                for v in e.verts: v.co.z+=(lo-v.co.z)*.85
            grow(bm,ring,.04,4,lambda v,i:setattr(v,'co',v.co+Vector((0,0,-.042))))
    bmesh.ops.triangulate(bm,faces=bm.faces); bm.normal_update(); cy=bones['Spine1'].y
    for v in bm.verts:
        p=v.co; n=v.normal.copy(); t={s:armT(p,s) for s in('L','R')}; s='L' if (p-bones['L UpperArm']).length<(p-bones['R UpperArm']).length else 'R'; ax=bones[s+' Forearm']-bones[s+' UpperArm']; a=bones[s+' UpperArm']+ax*max(0,t[s]); rad=p-a; rad-=ax*(rad.dot(ax)/ax.length_squared)
        onarm=abs(p.x)>.2 and t[s]>.12
        if onarm: # wide straight sleeve
            r=rad.length; R=.075+.03*min(1,t[s]); v.co=p+rad.normalized()*max(.012,(R-r)*min(1,(t[s]-.1)*3.5))
        else:
            q=Vector((p.x,p.y-cy,0)); th=math.atan2(q.y/.150,q.x/.198); R=Vector((math.cos(th)*.205,math.sin(th)*.152,0)).length; w=min(1,max(0,(1.38-p.z)/.16)); add=max(.015+.008*w,(R-q.length)*w+.004); v.co=p+(q.normalized()*w+n*(1-w)).normalized()*add
    for _ in range(2): bmesh.ops.smooth_vert(bm,verts=[v for v in bm.verts if not v.is_boundary and v.co.z<1.45],factor=.4,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    out.append((me,bm))
    # ---- trousers
    me,bm=garment('pants','pants')
    for ring in loops(bm):
        c=sum((e.verts[0].co for e in ring),Vector())/len(ring)
        if c.z<.4:
            for e in ring:
                for v in e.verts: v.co.z+=(.115-v.co.z)*.9
            grow(bm,ring,.03,3,lambda v,i:setattr(v,'co',v.co+Vector((0,0,-.029))))
    bmesh.ops.triangulate(bm,faces=bm.faces); bm.normal_update()
    for v in bm.verts:
        p=v.co; s='L' if (p.x>0)==(bones['L Thigh'].x>0) else 'R'; h,k,f=bones[s+' Thigh'],bones[s+' Calf'],bones[s+' Foot']
        a=h.lerp(k,min(1,max(0,(h.z-p.z)/(h.z-k.z)))) if p.z>k.z else k.lerp(f,min(1.3,(k.z-p.z)/(k.z-f.z)))
        rad=Vector((p.x-a.x,p.y-a.y,0)); w=min(1,max(0,(.84-p.z)/.16)); R=.098 if p.z>k.z else .098+.016*min(1,(k.z-p.z)/.3); push=max(.012,(R-rad.length)*w); inner=(p.x-a.x)*(1 if h.x>0 else -1)<0
        if inner: push=min(push,max(.004,abs(p.x)-.012)) if w>0 else push
        v.co=p+(rad.normalized()*w+v.normal*(1-w)).normalized()*push
    for _ in range(2): bmesh.ops.smooth_vert(bm,verts=[v for v in bm.verts if not v.is_boundary and v.co.z<.8],factor=.4,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    out.append((me,bm)); res=[]
    for me,bm in out:
        uv=bm.loops.layers.uv.active
        for f in bm.faces:
            f.smooth=True; f.material_index=0
            for l in f.loops: l[uv].uv=(math.atan2(l.vert.co.x,-l.vert.co.y)*.2,l.vert.co.z)
        bm.transform(Wi); bm.to_mesh(me.data); bm.free(); mt=bpy.data.materials.new(me.name); me.data.materials.clear(); me.data.materials.append(mt); print('GARMENT',me.name,len(me.data.vertices),len(me.data.polygons)); res.append(me)
    # ---- skin that can never be seen
    bm=bmesh.new(); bm.from_mesh(mesh.data); bm.faces.ensure_lookup_table(); kill=[]
    for f in bm.faces:
        c=sum((P[v.index] for v in f.verts),Vector())/len(f.verts)
        if K[f.index]=='pants' and .16<c.z<.98: kill.append(f)
        if K[f.index]=='tee' and c.z<1.505 and min(armT(c,'L') if c.x*bones['L UpperArm'].x>0 else 9, armT(c,'R') if c.x*bones['R UpperArm'].x>0 else 9)<.38: kill.append(f)
    bmesh.ops.delete(bm,geom=kill,context='FACES'); bm.to_mesh(mesh.data); bm.free(); return res
