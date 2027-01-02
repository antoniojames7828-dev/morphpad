from bake import *
from mathutils import Matrix
import subprocess
t0=time.time(); bpy.ops.wm.open_mainfile(filepath=OUT+'dressed.blend'); dress_materials()
info=json.load(open(OUT+'pose.json')); gm=Matrix(info['gun'])
gun=bpy.data.objects['gun']; glass=bpy.data.objects['glass']
for o in(gun,glass): o.data.transform(gm.inverted())
parts=[o for o in bpy.data.objects if o.type=='MESH' and o.name.split('.')[0] not in('body','hull','gun','glass')]
# --- first person arms: copies of sleeves, gloves, cuffs
arms=[]
for o in parts:
    n=o.name.split('.')[0]
    if n in('gloves','cuff','strap') and not(n=='strap' and len(o.data.polygons)>0 and max((v.co.z for v in o.data.vertices))>1.50 and False) or n=='jacket':
        if n=='strap' and len({g.name for g in o.vertex_groups}&{'wrist.L','wrist.R','lowerarm02.L','lowerarm02.R'})==0: continue
        c=o.copy(); c.data=o.data.copy(); bpy.context.collection.objects.link(c)
        if n=='jacket':
            a=c.data.attributes['rest'].data; keep=[abs(a[i].vector[0])>.265 for i in range(len(c.data.vertices))]; bm=bmesh.new(); bm.from_mesh(c.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[v for v in bm.verts if not keep[v.index]],context='VERTS'); bm.to_mesh(c.data); bm.free()
        arms.append(c)
print('arm parts',[a.name for a in arms])
high=join(parts,'high'); print('high',len(high.data.polygons),[m.name for m in high.data.materials])
def lowered(h,name,tris):
    l=h.copy(); l.data=h.data.copy(); l.name=name; bpy.context.collection.objects.link(l)
    n=sum(len(p.vertices)-2 for p in l.data.polygons); mod=l.modifiers.new('d','DECIMATE'); mod.ratio=min(1,tris/n); mod.use_collapse_triangulate=True; l=apply(l); l.name=name
    for p in l.data.polygons: p.use_smooth=True
    return l
low=lowered(high,'soldier',30000); unwrap(low,.0025); print('low',len(low.data.polygons),round(time.time()-t0),flush=True)
ah=join(arms,'armshigh'); al=lowered(ah,'arms',9000); unwrap(al,.004)
for o in bpy.data.objects: o.hide_render=True
bake(low,high,'soldier',2048); high.hide_render=low.hide_render=True
bake(al,ah,'arms',1024); ah.hide_render=al.hide_render=True
unwrap(gun,.003,50); bake(gun,None,'gun',1024)
for n,s in(('soldier',2048),('arms',1024),('gun',1024)): pack(n,s,wet=.86)
# --- rig in the posed stance
arm=bpy.data.armatures.new('rig'); rg=bpy.data.objects.new('rig',arm); bpy.context.collection.objects.link(rg); bpy.context.view_layer.objects.active=rg; bpy.ops.object.mode_set(mode='EDIT')
for n,(h,t,p) in info['bones'].items(): e=arm.edit_bones.new(n); e.head=h; e.tail=t
for n,(h,t,p) in info['bones'].items():
    if p: arm.edit_bones[n].parent=arm.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT')
def finish(o,m):
    o.data.materials.clear(); o.data.materials.append(m)
    for p in o.data.polygons: p.material_index=0
    for a in [a.name for a in o.data.attributes if a.name=='rest']: o.data.attributes.remove(o.data.attributes[a])
for o,t in((low,'soldier'),(al,'arms'),(gun,'gun')): finish(o,textured('m_'+t,t))
low.parent=rg; x=low.modifiers.new('a','ARMATURE'); x.object=rg
# gun hangs on the right wrist; arms are placed relative to the gun
al.vertex_groups.clear(); al.data.transform(gm.inverted())
def put(o,bone):
    o.parent=rg; o.parent_type='BONE'; o.parent_bone=bone; bpy.context.view_layer.update(); o.matrix_world=gm
bpy.data.objects.remove(high); bpy.data.objects.remove(ah)
for o in bpy.data.objects: o.hide_render=False; o.hide_viewport=False
def export(path,obs):
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in obs: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path,use_selection=True,export_format='GLB',export_image_format='WEBP',export_image_quality=88,export_yup=True,export_apply=False,export_animations=False,export_tangents=True)
    print(path,os.path.getsize(path)//1024,'KB')
export(OUT+'weapon.glb',[gun,glass,al])
grip=bpy.data.objects.new('hold',None); bpy.context.collection.objects.link(grip); put(grip,'wrist.R')
export(OUT+'soldier.glb',[rg,low,grip]); bpy.ops.wm.save_as_mainfile(filepath=OUT+'soldier.blend'); print('total',round(time.time()-t0))
