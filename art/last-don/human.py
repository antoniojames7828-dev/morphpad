"""Loads the CC0 MakeHuman body as a fit young man, with a small skeleton."""
import bpy, json, math, re
from mathutils import Vector, Matrix
D='/tmp/art/mh/makehuman/data/'
TARGETS=[('macrodetails/caucasian-male-young',1),('macrodetails/universal-male-young-averagemuscle-averageweight',.35),
 ('macrodetails/universal-male-young-maxmuscle-averageweight',.65),('macrodetails/height/male-young-averagemuscle-averageweight-maxheight',.28)]
def conv(v): return Vector((v[0]*.1,-v[2]*.1,v[1]*.1))
def load():
    vs=[];faces=[];uvs=[];fuv=[];g=None
    for l in open(D+'3dobjs/base.obj'):
        p=l.split()
        if not p: continue
        if p[0]=='v': vs.append([float(x) for x in p[1:4]])
        elif p[0]=='vt': uvs.append((float(p[1]),float(p[2])))
        elif p[0]=='g': g=p[1]
        elif p[0]=='f':
            a=[q.split('/') for q in p[1:]]
            faces.append((g,[int(q[0])-1 for q in a])); fuv.append([int(q[1])-1 for q in a])
    for name,w in TARGETS:
        for l in open(D+'targets/'+name+'.target'):
            if l[0]=='#' or not l.strip(): continue
            i,x,y,z=l.split(); i=int(i)
            vs[i][0]+=float(x)*w; vs[i][1]+=float(y)*w; vs[i][2]+=float(z)*w
    low=min(vs[i][1] for g,f in faces if g=='body' for i in f)
    for v in vs: v[1]-=low
    return vs,faces,uvs,fuv
SKEL=json.load(open(D+'rigs/default.mhskel'))
WEIGHTS=json.load(open(D+'rigs/default_weights.mhw'))['weights']
B=SKEL['bones']
def keep(n):
    return re.match(r'(root|spine0\d|neck0\d|head|clavicle|shoulder01|upperarm0\d|lowerarm0\d|wrist|finger\d-\d|pelvis|upperleg0\d|lowerleg0\d|foot)(\.|$)',n) is not None
def target(n):
    while not keep(n): n=B[n]['parent']
    return n
def joint(vs,name):
    ids=SKEL['joints'][name]; s=Vector((0,0,0))
    for i in ids: s+=conv(vs[i])
    return s/len(ids)
def rig(vs):
    arm=bpy.data.armatures.new('rig'); ob=bpy.data.objects.new('rig',arm); bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active=ob; bpy.ops.object.mode_set(mode='EDIT')
    for n in B:
        if not keep(n): continue
        e=arm.edit_bones.new(n); e.head=joint(vs,B[n]['head']); e.tail=joint(vs,B[n]['tail'])
    for n in B:
        if keep(n) and B[n]['parent']: arm.edit_bones[n].parent=arm.edit_bones[target(B[n]['parent'])]
    bpy.ops.object.mode_set(mode='OBJECT'); return ob
def vertex_weights(n):
    out=[{} for _ in range(n)]
    for b,l in WEIGHTS.items():
        t=target(b)
        for i,w in l: 
            if i<n: out[i][t]=out[i].get(t,0)+w
    return out
def mesh(name,vs,faces,fuv,uvs,weights,want,rigob=None):
    """An object from the faces that want(group, face) picks."""
    pick=[k for k,(g,f) in enumerate(faces) if want(g,f)]
    used=sorted({i for k in pick for i in faces[k][1]}); at={i:n for n,i in enumerate(used)}
    me=bpy.data.meshes.new(name); me.from_pydata([conv(vs[i]) for i in used],[],[[at[i] for i in faces[k][1]] for k in pick])
    uv=me.uv_layers.new(name='UVMap'); c=0
    for k in pick:
        for t in fuv[k]: uv.data[c].uv=uvs[t]; c+=1
    ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob)
    groups={}
    for n,i in enumerate(used):
        for b,w in weights[i].items():
            if w<.002: continue
            if b not in groups: groups[b]=ob.vertex_groups.new(name=b)
            groups[b].add([n],w,'REPLACE')
    for p in me.polygons: p.use_smooth=True
    ob['source']=used
    return ob
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def look(cam,eye,at,lens=50):
    cam.location=eye; cam.rotation_euler=(Vector(at)-Vector(eye)).to_track_quat('-Z','Y').to_euler(); cam.data.lens=lens
def studio(samples=24,size=(700,1000),engine='CYCLES'):
    s=bpy.context.scene; s.render.engine=engine; s.cycles.samples=samples; s.cycles.use_denoising=True; s.cycles.device='CPU'
    s.render.resolution_x,s.render.resolution_y=size
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.35,.4,.45,1); w.node_tree.nodes['Background'].inputs[1].default_value=.7
    l=bpy.data.lights.new('k','AREA'); l.energy=260; l.size=1.5; o=bpy.data.objects.new('k',l); bpy.context.collection.objects.link(o); look_at(o,(2.5,-3,3.5),(0,0,1.1))
    l=bpy.data.lights.new('r','AREA'); l.energy=160; l.size=1; l.color=(1,.7,.4); o=bpy.data.objects.new('r',l); bpy.context.collection.objects.link(o); look_at(o,(-2.5,2.5,2.5),(0,0,1.1))
    c=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(co); s.camera=co
    return co
def look_at(o,eye,at): o.location=eye; o.rotation_euler=(Vector(at)-Vector(eye)).to_track_quat('-Z','Y').to_euler()
def shot(path): bpy.context.scene.render.filepath=path; bpy.ops.render.render(write_still=True)
