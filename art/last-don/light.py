import bpy, json, math
from human import look
def lights(kind='all',k=1):
    """The lamps, and the grey dusk sky."""
    out=[]
    for i,(x,y,z) in enumerate(json.load(open('/tmp/art/out/lamps.json'))):
        l=bpy.data.lights.new('lamp','SPOT'); post=i<2; l.energy=(1800 if post else 400)*k; l.color=(1,.56,.24) if post else (1,.66,.36); l.spot_size=math.radians(165 if post else 160); l.spot_blend=.55; l.shadow_soft_size=.11; o=bpy.data.objects.new('lamp',l); o.location=(x,y,z-.06); bpy.context.collection.objects.link(o); out.append(o)
    l=bpy.data.lights.new('inside','AREA'); l.energy=60; l.size=.9; l.color=(1,.6,.3); o=bpy.data.objects.new('inside',l); o.location=(-7.05,-4.3,5.0); o.rotation_euler=(0,math.radians(-70),0); bpy.context.collection.objects.link(o); out.append(o)
    return out
def sky(s=.85):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; N,L=w.node_tree.nodes,w.node_tree.links; b=N['Background']; g=N.new('ShaderNodeTexGradient'); t=N.new('ShaderNodeTexCoord'); mp=N.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(0,math.radians(90),0); L.new(t.outputs['Generated'],mp.inputs[0]); 
    sx=N.new('ShaderNodeSeparateXYZ'); L.new(t.outputs['Generated'],sx.inputs[0]); r=N.new('ShaderNodeValToRGB'); mr=N.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-.05; mr.inputs[2].default_value=.8; L.new(sx.outputs[2],mr.inputs[0]); L.new(mr.outputs[0],r.inputs[0]); r.color_ramp.elements[0].color=(.20,.235,.27,1); r.color_ramp.elements[1].color=(.055,.075,.105,1); L.new(r.outputs[0],b.inputs[0]); b.inputs[1].default_value=s
