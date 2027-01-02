import bpy, bmesh, math
from mathutils import Vector, Matrix
def link(name,bm,mat=None,bevel=0,seg=2,smooth=True,angle=35):
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob)
    if mat: me.materials.append(mat)
    for p in me.polygons: p.use_smooth=smooth
    if bevel:
        m=ob.modifiers.new('b','BEVEL'); m.width=bevel; m.segments=seg; m.limit_method='ANGLE'; m.angle_limit=math.radians(angle); m.harden_normals=True
    return ob
import random as _r
def board_uv(bm,s):
    """Texture in metres with the grain along the longest side, shifted so no two boards match."""
    uv=bm.loops.layers.uv.new('tile'); L=max(range(3),key=lambda i:s[i]); o=(_r.random()*7,_r.random()*7)
    for f in bm.faces:
        n=max(range(3),key=lambda i:abs(f.normal[i])); rest=[i for i in range(3) if i!=n]; a=L if L in rest else rest[0]; b=[i for i in rest if i!=a][0]
        for l in f.loops: l[uv].uv=(l.vert.co[a]+o[0],l.vert.co[b]+o[1]+n*.31)
def box(name,c,s,mat=None,bevel=0,seg=2,rot=None):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=s,verts=bm.verts); bm.normal_update(); board_uv(bm,s)
    if rot is not None: bmesh.ops.transform(bm,matrix=rot.to_4x4(),verts=bm.verts)
    bmesh.ops.translate(bm,vec=c,verts=bm.verts); return link(name,bm,mat,bevel,seg)
def cyl(name,a,b,r,mat=None,n=20,r2=None,bevel=0,seg=1,caps=True):
    a=Vector(a);b=Vector(b);d=b-a; bm=bmesh.new()
    bmesh.ops.create_cone(bm,cap_ends=caps,segments=n,radius1=r,radius2=r if r2 is None else r2,depth=d.length)
    bmesh.ops.transform(bm,matrix=Matrix.Translation((a+b)/2)@d.to_track_quat('Z','Y').to_matrix().to_4x4(),verts=bm.verts)
    return link(name,bm,mat,bevel,seg)
def slab(name,pts,w,mat=None,bevel=0,seg=2,x=0,map=lambda f,u:(-f,u)):
    """A 2D outline (forward, up), extruded to width w around x."""
    bm=bmesh.new(); rows=[]
    for sx in(-w/2,w/2): rows.append([bm.verts.new((x+sx,*map(f,u))) for f,u in pts])
    n=len(pts); bm.faces.new(rows[0]); bm.faces.new(rows[1][::-1])
    for i in range(n): bm.faces.new((rows[0][i],rows[0][(i+1)%n],rows[1][(i+1)%n],rows[1][i]))
    return link(name,bm,mat,bevel,seg)
def tube(name,pts,r,mat=None,n=8,cyclic=False,flat=None):
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=max(1,n//4); cu.resolution_u=6; cu.use_fill_caps=True
    s=cu.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1); s.use_cyclic_u=cyclic
    for p,q in zip(s.bezier_points,pts): p.co=q; p.handle_left_type=p.handle_right_type='AUTO'
    ob=bpy.data.objects.new(name,cu); bpy.context.collection.objects.link(ob)
    if mat: cu.materials.append(mat)
    return to_mesh(ob)
def to_mesh(ob):
    dg=bpy.context.evaluated_depsgraph_get(); dg.update(); me=bpy.data.meshes.new_from_object(ob.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg)
    n=ob.name; mw=ob.matrix_world.copy(); new=bpy.data.objects.new(n,me); 
    for c in ob.users_collection: c.objects.link(new)
    new.matrix_world=mw
    for g in ob.vertex_groups: new.vertex_groups.new(name=g.name)
    bpy.data.objects.remove(ob); new.name=n; return new
def apply(ob):
    """Bakes modifiers and the transform into the mesh."""
    ob=to_mesh(ob); ob.data.transform(ob.matrix_world); ob.matrix_world=Matrix(); return ob
def join(obs,name):
    obs=[apply(o) for o in obs]; bpy.context.view_layer.update()
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active=obs[0]; bpy.ops.object.join(); o=bpy.context.view_layer.objects.active; o.name=name; return o
def mat(name,color,rough=.6,metal=0,**kw):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*color,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; return m
