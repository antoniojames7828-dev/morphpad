"""The finished Apex for the game: skeleton, three parts in two sizes, and all movements."""
import clips, bpy, json, os, numpy as np
from human import *
from mathutils import Quaternion
OUT='/tmp/art/out/'; C,info,fall=clips.build(); fall('fall','90_18',62,262,0); rig=clips.rig
bpy.ops.wm.open_mainfile(filepath=OUT+'apex_low.blend'); P=json.load(open(OUT+'apex_pose.json'))
arm=bpy.data.armatures.new('rig'); rg=bpy.data.objects.new('rig',arm); bpy.context.collection.objects.link(rg); bpy.context.view_layer.objects.active=rg; bpy.ops.object.mode_set(mode='EDIT')
for n,(h,t,p) in P['bones'].items(): e=arm.edit_bones.new(n); e.head=h; e.tail=t
for n,(h,t,p) in P['bones'].items():
    if p: arm.edit_bones[n].parent=arm.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT')
R={b.name:b.matrix_local.to_3x3() for b in arm.bones}; par={b.name:b.parent.name if b.parent else None for b in arm.bones}; order=[b.name for b in arm.bones]; order=sorted(order,key=lambda n:len([1 for _ in iter(lambda c=[n]: (c.__setitem__(0,par[c[0]]) or c[0]),None)]))
rg.animation_data_create()
for pb in rg.pose.bones: pb.rotation_mode='QUATERNION'
def M3(a): return Matrix(a.tolist())
for name,fr in C.items():
    act=bpy.data.actions.new(name); rg.animation_data.action=act; loop=name in('walk','run','crouchwalk'); fr2=fr+([fr[0]] if loop else [])
    last={}
    for i,(D,pos) in enumerate(fr2):
        full={}
        for n in order:
            p=par[n]; full[n]=M3(D[n]) if n in D else (full[p] if p else Matrix.Identity(3)); q=(R[n].inverted()@(full[p].inverted() if p else Matrix.Identity(3))@full[n]@R[n]).to_quaternion()
            if n in last: q.make_compatible(last[n])
            last[n]=q.copy(); pb=rg.pose.bones[n]; 
            pb.rotation_quaternion=q; pb.keyframe_insert('rotation_quaternion',frame=i)
        if name=='fall': hip=P['bones']['root'][0][2]+pos[2]; pos=pos+np.array([0,0,.095*min(1,max(0,(.8-hip)/.7))])
        pb=rg.pose.bones['root']; pb.location=R['root'].inverted()@Vector(pos.tolist()); pb.keyframe_insert('location',frame=i)
    act.use_fake_user=True; rg.animation_data.action=None; tr=rg.animation_data.nla_tracks.new(); tr.name=name; st=tr.strips.new(name,0,act); tr.mute=True
for pb in rg.pose.bones: pb.rotation_quaternion=(1,0,0,0); pb.location=(0,0,0)
gm=Matrix(P['gun']); obs=[bpy.data.objects[k+i] for i in'01' for k in('body','arms','head')]; fp=bpy.data.objects['arms0'].copy(); fp.data=fp.data.copy(); fp.name='arms'; bpy.context.collection.objects.link(fp)
for o in obs: o.parent=rg; m=o.modifiers.new('a','ARMATURE'); m.object=rg
def put(name,bone): e=bpy.data.objects.new(name,None); bpy.context.collection.objects.link(e); e.parent=rg; e.parent_type='BONE'; e.parent_bone=bone; bpy.context.view_layer.update(); e.matrix_world=gm; return e
hold=put('hold','wrist.R'); gun=bpy.data.objects['gun']; glass=bpy.data.objects['glass']; fp.vertex_groups.clear(); fp.data.transform(gm.inverted())
from bake import textured
gun.data.materials.clear(); gun.data.materials.append(textured('m_gun','gun')); gun.data.polygons.foreach_set('material_index',[0]*len(gun.data.polygons))
for o in(gun,): o.modifiers.new('t','TRIANGULATE')
c=gun.copy(); c.data=gun.data.copy(); c.name='gun1'; bpy.context.collection.objects.link(c); m=c.modifiers.new('d','DECIMATE'); m.ratio=.26; m.delimit={'UV'}
def export(path,obs,anim):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.hide_viewport=False; o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path,use_selection=True,export_format='GLB',export_image_format='WEBP',export_image_quality=90,export_yup=True,export_apply=not anim,export_animations=anim,export_animation_mode='NLA_TRACKS',export_force_sampling=False,export_optimize_animation_size=True,export_tangents=True,export_skins=True,export_morph=False); print(path,os.path.getsize(path)//1024,'KB')
export(OUT+'apex.glb',[rg,hold]+obs,True); export(OUT+'weapon.glb',[gun,glass,c,fp],False); json.dump(dict(speed={k:float(v) for k,v in info.items()},frames={k:len(v) for k,v in C.items()}),open(OUT+'apex_moves.json','w')); bpy.ops.wm.save_as_mainfile(filepath=OUT+'apex_final.blend')
