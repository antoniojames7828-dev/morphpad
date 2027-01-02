"""Surfaces for the soldier and rifle, and baking them into small texture sets."""
import bpy, math, json, sys, time, os
from human import *
from shapes import *
OUT='/tmp/art/out/'
def nodes(m): return m.node_tree.nodes,m.node_tree.links,m.node_tree.nodes['Principled BSDF']
def surface(m,kind):
    N,L,b=nodes(m); base=tuple(b.inputs['Base Color'].default_value); r0=b.inputs['Roughness'].default_value
    co=N.new('ShaderNodeTexCoord').outputs['Object']
    def noise(scale,detail=6,rough=.6,dist=0): n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail; n.inputs['Roughness'].default_value=rough; n.inputs['Distortion'].default_value=dist; L.new(co,n.inputs['Vector']); return n.outputs['Fac'] if 'Fac' in n.outputs else n.outputs[0]
    def ramp(f,a,b_): r=N.new('ShaderNodeMapRange'); r.inputs[1].default_value=a; r.inputs[2].default_value=b_; L.new(f,r.inputs[0]); return r.outputs[0]
    def mix(f,a,c): x=N.new('ShaderNodeMix'); x.data_type='RGBA'; 
    def mixc(f,a,c):
        x=N.new('ShaderNodeMix'); x.data_type='RGBA'; L.new(f,x.inputs[0])
        for s,v in((x.inputs[6],a),(x.inputs[7],c)): 
            if isinstance(v,tuple): s.default_value=v
            else: L.new(v,s)
        return x.outputs[2]
    def math_(op,a,c):
        x=N.new('ShaderNodeMath'); x.operation=op
        for s,v in zip(x.inputs,(a,c)):
            if isinstance(v,(int,float)): s.default_value=v
            else: L.new(v,s)
        return x.outputs[0]
    sc=lambda k:tuple(min(1,c*k) for c in base[:3])+(1,)
    col=mixc(ramp(noise(7),.3,.7),sc(.72),sc(1.22)); col=mixc(math_('MULTIPLY',ramp(noise(38),.45,.75),.35),col,sc(1.5))
    if m.name in('uniform','trouser') and base[0]>.15:   # the allied squad's own field pattern
        col=mixc(ramp(noise(4.6,3,.55,1.3),.50,.52),col,(.088,.096,.048,1)); col=mixc(ramp(noise(7.5,3,.5,1.7),.585,.60),col,(.072,.043,.022,1)); col=mixc(ramp(noise(13,2,.5,2.2),.64,.652),col,(.27,.235,.16,1)); col=mixc(ramp(noise(21,2,.5,1.5),.69,.70),col,(.026,.022,.014,1))
    elif m.name in('uniform','trouser'):   # MorphPad's own harbour camouflage
        col=mixc(ramp(noise(5.5,3,.55,1.2),.53,.545),col,(.040,.047,.050,1)); col=mixc(ramp(noise(8.5,3,.5,1.6),.60,.612),col,(.128,.122,.098,1)); col=mixc(ramp(noise(16,2,.5,2),.66,.67),col,(.020,.023,.024,1))
    rough=math_('ADD',r0-.06,math_('MULTIPLY',noise(22),.14)); bump=None; strength=.12
    geo=N.new('ShaderNodeNewGeometry').outputs['Pointiness']
    if kind in('cloth','web','knit'):
        scale={'cloth':900,'web':700,'knit':420}[kind]; w=[]
        for axis in('X','Z'):
            t=N.new('ShaderNodeTexWave'); t.bands_direction=axis; t.inputs['Scale'].default_value=scale/6.28/ (3 if kind!='cloth' else 2.6); t.inputs['Distortion'].default_value=.6; L.new(co,t.inputs['Vector']); w.append(t.outputs[1])
        bump=math_('MULTIPLY',w[0],w[1]); strength=.14 if kind=='cloth' else .2; col=mixc(math_('MULTIPLY',bump,.3),col,sc(1.45))
        # seams and raised folds are rubbed lighter
        col=mixc(math_('MULTIPLY',ramp(geo,.505,.56),.45),col,sc(1.9)); rough=math_('ADD',rough,0)
    elif kind=='hard':
        col=mixc(math_('MULTIPLY',ramp(math_('ADD',geo,math_('MULTIPLY',noise(60),.05)),.56,.62),.6),col,(.16,.16,.155,1)); bump=noise(420,2); strength=.05
    elif kind=='metal':
        e=ramp(math_('ADD',geo,math_('MULTIPLY',noise(75),.07)),.57,.66); col=mixc(math_('MULTIPLY',e,.75),col,(.33,.33,.34,1)); rough=math_('SUBTRACT',rough,math_('MULTIPLY',e,.14)); bump=noise(600,2); strength=.03
    elif kind=='leather': bump=noise(260,4); strength=.18; col=mixc(math_('MULTIPLY',ramp(geo,.51,.57),.5),col,sc(2.2))
    elif kind=='skin': bump=noise(500,3); strength=.06
    if kind in('cloth','web','leather','hard'):   # harbour mud, mostly low on the legs
        z=N.new('ShaderNodeSeparateXYZ'); L.new(co,z.inputs[0]); low=N.new('ShaderNodeMapRange'); low.inputs[1].default_value=.75; low.inputs[2].default_value=0; L.new(z.outputs[2],low.inputs[0])
        d=math_('MULTIPLY',ramp(math_('ADD',noise(13,8,.7),math_('MULTIPLY',low.outputs[0],.26)),.58,.80),.62); col=mixc(d,col,(.058,.047,.034,1))
    L.new(col,b.inputs['Base Color']); L.new(rough,b.inputs['Roughness'])
    if bump:
        bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=strength*3; bp.inputs['Distance'].default_value=.0006; L.new(bump,bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal'])
KIND=dict(uniform='cloth',trouser='cloth',vest='cloth',web='web',pouch='cloth',glove='leather',shirt='cloth',shell='plain',brass='metal',knit='knit',skin='skin',boot='leather',sole='hard',helmet='hard',metal='metal',lens='plain',plastic='hard',g_steel='metal',g_body='metal',g_poly='hard',g_tan='hard',g_rubber='plain',g_dark='plain',g_brass='metal')
def dress_materials():
    for m in bpy.data.materials:
        if m.name in KIND and not m.get('done'): surface(m,KIND[m.name]); m['done']=1
def unwrap(o,margin=.004,angle=66):
    for x in bpy.context.view_layer.objects: x.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active=o
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name='UVMap'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(angle),island_margin=margin,area_weight=0,correct_aspect=True,scale_to_bounds=False); bpy.ops.uv.pack_islands(margin=margin,rotate=True) ; bpy.ops.object.mode_set(mode='OBJECT')
def bake(low,high,name,size,passes=('color','normal','rough','metal','ao'),extr=.004,dist=.010,samples=24):
    """Bakes high (or low itself) onto low's UVs. Returns the image paths."""
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.use_denoising=False
    made={}
    targets=[low.data.materials[i] for i in range(len(low.data.materials))]
    for ps in passes:
        im=bpy.data.images.new(f'{name}_{ps}',size,size,float_buffer=False); im.colorspace_settings.name='sRGB' if ps=='color' else 'Non-Color'
        undo=[]; src=high.data.materials if high else low.data.materials
        if ps in('color','metal','rough'):   # read a plain input as light
            for m in {m for m in src}:
                N,L,b=nodes(m); e=N.new('ShaderNodeEmission'); o=N['Material Output']; key={'color':'Base Color','metal':'Metallic','rough':'Roughness'}[ps]; i=b.inputs[key]
                if i.is_linked: L.new(i.links[0].from_socket,e.inputs[0])
                else: v=i.default_value; e.inputs[0].default_value=tuple(v) if ps=='color' else (v,v,v,1)
                L.new(e.outputs[0],o.inputs[0]); undo.append((m,b,o,e))
        for m in targets:
            t=m.node_tree.nodes.new('ShaderNodeTexImage'); t.image=im; t.name='BAKE'; m.node_tree.nodes.active=t
        for x in bpy.context.view_layer.objects: x.select_set(False)
        if high: high.select_set(True); high.hide_render=False
        low.select_set(True); low.hide_render=False; bpy.context.view_layer.objects.active=low
        s.cycles.samples=samples if ps=='ao' else (4 if ps!='normal' else 6); t0=time.time()
        bpy.ops.object.bake(type={'normal':'NORMAL','ao':'AO'}.get(ps,'EMIT'),use_selected_to_active=bool(high),cage_extrusion=extr if high else 0,max_ray_distance=dist if high else 0,margin=8,margin_type='EXTEND',use_clear=True,normal_space='TANGENT')
        im.filepath_raw=f'{OUT}{name}_{ps}.png'; im.file_format='PNG'; im.save(); made[ps]=im.filepath_raw; print(name,ps,round(time.time()-t0),flush=True)
        for m,b,o,e in undo: m.node_tree.links.new(b.outputs[0],o.inputs[0]); m.node_tree.nodes.remove(e)
        for m in targets: m.node_tree.nodes.remove(m.node_tree.nodes['BAKE'])
    return made
def pack(name,size,ao=1.0,wet=1.0):
    """Base colour with a little baked shade, and one ORM texture, as WebP."""
    import numpy as np; from PIL import Image
    g=lambda k:np.asarray(Image.open(f'{OUT}{name}_{k}.png').convert('RGB'),dtype=np.float32)/255
    a=g('ao')[...,:1]; c=g('color')*(1-.35*(1-a)); orm=np.concatenate([a,np.clip(g('rough')[...,:1]*wet,.04,1),g('metal')[...,:1]],-1)
    for k,x,q in(('base',c,88),('orm',orm,86),('nrm',g('normal'),90)):
        im=Image.fromarray((np.clip(x,0,1)*255+.5).astype('uint8')); 
        if im.size[0]!=size: im=im.resize((size,size),Image.LANCZOS)
        im.save(f'{OUT}{name}_{k}.webp',quality=q,method=6)
def textured(name,tex):
    m=bpy.data.materials.new(name); m.use_nodes=True; N,L,b=nodes(m)
    def img(k,cs):
        t=N.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(f'{OUT}{tex}_{k}.webp'); t.image.colorspace_settings.name=cs; return t
    L.new(img('base','sRGB').outputs[0],b.inputs['Base Color']); o=img('orm','Non-Color'); sp=N.new('ShaderNodeSeparateColor'); L.new(o.outputs[0],sp.inputs[0]); L.new(sp.outputs[1],b.inputs['Roughness']); L.new(sp.outputs[2],b.inputs['Metallic'])
    nm=N.new('ShaderNodeNormalMap'); L.new(img('nrm','Non-Color').outputs[0],nm.inputs['Color']); L.new(nm.outputs[0],b.inputs['Normal'])
    return m
