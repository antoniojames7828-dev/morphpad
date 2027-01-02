"""Writes the baked harbour for the game: texture places in a fixed order, one surface per kind."""
import bpy, os
OUT='/tmp/art/out/'; FAMILY=dict(plaster='plaster',plaster2='plaster',stone='stone',quay='stone',roof='stone',ground='ground',wood='wood',shutter='wood',door='wood',hull='wood',white='wood',red='metal',blue='metal',steel='metal',rust='metal',yellow='metal',rope='soft',net='soft',rubber='soft',cover='soft',glassd='glass',glow='glow')
bpy.ops.wm.open_mainfile(filepath=OUT+'harbour_baked.blend'); fams={}
obs=[bpy.data.objects[k] for k in('big','thin','glow')]
for ob in obs:
    L=ob.data.uv_layers
    for n in [l.name for l in L if l.name not in('tile','light','light2')]: L.remove(L[n])
    print(ob.name,[l.name for l in L]); L.active=L['tile']; L['tile'].active_render=True
    old=[FAMILY[m.name] for m in ob.data.materials]; names=sorted(set(old)); idx=[names.index(old[p.material_index]) for p in ob.data.polygons]; ob.data.materials.clear()
    for f in names: ob.data.materials.append(fams.setdefault(f,bpy.data.materials.new('f_'+f)))
    ob.data.polygons.foreach_set('material_index',idx)
bpy.ops.object.select_all(action='DESELECT')
for x in obs: x.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT+'harbour.glb',use_selection=True,export_format='GLB',export_yup=True,export_animations=False,export_tangents=False,export_vertex_color='ACTIVE',export_active_vertex_color_when_no_material=True,export_image_format='NONE')
