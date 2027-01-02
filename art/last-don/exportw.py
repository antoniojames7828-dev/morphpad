import bpy
OUT='/tmp/art/out/'; bpy.ops.wm.open_mainfile(filepath=OUT+'soldier.blend'); g=bpy.data.objects['gun']; arms=[o for o in bpy.data.objects if o.name.startswith('arms')][0]
for o in(g,arms): o.modifiers.new('t','TRIANGULATE'); o.parent=None
import mathutils
bpy.ops.object.select_all(action='DESELECT')
for o in(g,arms,bpy.data.objects['glass']): o.matrix_world=mathutils.Matrix(); o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT+'weapon.glb',use_selection=True,export_format='GLB',export_image_format='WEBP',export_image_quality=88,export_yup=True,export_apply=True,export_animations=False,export_tangents=True)
