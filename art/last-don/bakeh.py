from harbour import *; from light import *; from bake import nodes
import numpy as np, time, sys, cv2, os
OUT='/tmp/art/out/'; SIZE=2048; t0=time.time(); say=lambda *a:print(*a,round(time.time()-t0),flush=True)
FAMILY=dict(plaster='plaster',plaster2='plaster',stone='stone',quay='stone',roof='stone',ground='ground',wood='wood',shutter='wood',door='wood',hull='wood',white='wood',red='metal',blue='metal',steel='metal',rust='metal',yellow='metal',rope='soft',net='soft',rubber='soft',cover='soft',glassd='glass',glow='glow')
THIN=('tiles','shutterleaf','cable','moor','coil','wrap','arm','post','foot','shade','bulb','wsh','wb','warm','pipe','conduit','clip','ibar','mun','knob','fl','gutter','gate','tyre','wplate')
METRES=dict(plaster=3.2,stone=1.6,ground=3.0,wood=1.1,metal=1.8,soft=.35,glass=1,glow=1)
reset(); o,M,lamps=build(); json.dump(lamps,open(OUT+'lamps.json','w')); rest=[]
for x in o:
    n=x.name.split('.')[0]; x=apply(x); me=x.data; x['thin']=int(n in THIN or n.startswith('moor'))
    had='tile' in me.uv_layers; uv=me.uv_layers.get('tile') or me.uv_layers.new(name='tile')
    nv=len(me.vertices); co=np.empty(nv*3,'f'); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); nl=len(me.loops); li=np.empty(nl,'i'); me.loops.foreach_get('vertex_index',li); u=np.empty(nl*2,'f'); uv.data.foreach_get('uv',u); u=u.reshape(-1,2)
    col=np.ones((nl,4),'f')
    for p in me.polygons:
        m=me.materials[p.material_index]; fam=FAMILY[m.name]; s=list(p.loop_indices)
        if fam!='wood' or not had or abs(u[s]).max()<1e-6:
            a=max(range(3),key=lambda i:abs(p.normal[i])); c=co[li[s]]; u[s]=c[:,[1,2]] if a==0 else c[:,[0,2]] if a==1 else c[:,[0,1]]
        u[s]/=METRES[fam]; col[s,:3]=m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value[:3]
    uv.data.foreach_set('uv',u.ravel()); c=me.color_attributes.new('Col','BYTE_COLOR','CORNER'); c.data.foreach_set('color',col.ravel()); rest.append(x)
# drop faces nobody can see
for x in rest:
    bm=bmesh.new(); bm.from_mesh(x.data); bad=[f for f in bm.faces if (f.normal.z<-.9 and f.calc_center_median().z<.06 and f.calc_center_median().x<6) or (f.normal.x<-.9 and -7.06<f.calc_center_median().x<-6.9 and f.calc_center_median().y<7)]; bmesh.ops.delete(bm,geom=bad,context='FACES'); bm.to_mesh(x.data); bm.free()
def merge(obs,name):
    bpy.context.view_layer.update(); bpy.ops.object.select_all(action='DESELECT')
    for q in obs: q.select_set(True)
    bpy.context.view_layer.objects.active=obs[0]; bpy.ops.object.join(); a=bpy.context.view_layer.objects.active; a.name=name; return a
glowing=[x for x in rest if x.data.materials and all(FAMILY[m.name] in('glow',) for m in x.data.materials)]
groups=[('thin',[x for x in rest if x['thin'] and x not in glowing]),('big',[x for x in rest if not x['thin'] and x not in glowing]),('glow',glowing)]; thin,big,glow=[merge(g,n) for n,g in groups]; glow.visible_shadow=False; say('merged',len(big.data.polygons),len(thin.data.polygons))
bpy.context.view_layer.update()
# lightmap coordinates
bpy.context.view_layer.objects.active=big
for q in bpy.context.view_layer.objects: q.select_set(q==big)
lm=big.data.uv_layers.new(name='light'); big.data.uv_layers.active=lm
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(70),island_margin=0,correct_aspect=True,scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin_method='FRACTION',margin=1.5/SIZE,rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
u=np.empty(len(big.data.loops)*2,'f'); big.data.uv_layers['light'].data.foreach_get('uv',u); u=u.reshape(-1,2); area3=sum(p.area for p in big.data.polygons); area2=0
for p in big.data.polygons:
    a=u[list(p.loop_indices)]; area2+=abs(np.dot(a[:,0],np.roll(a[:,1],1))-np.dot(a[:,1],np.roll(a[:,0],1)))/2
say('light texels per metre',round(SIZE*math.sqrt(area2/area3)),'used',round(float(area2),2))
sky(.85); lights(); s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.max_bounces=5; s.cycles.diffuse_bounces=4; s.cycles.sample_clamp_indirect=6; s.cycles.caustics_reflective=False
def target(im):
    for m in big.data.materials: 
        N=m.node_tree.nodes; t=N.get('BAKE') or N.new('ShaderNodeTexImage'); t.name='BAKE'; t.image=im; uvn=N.get('BUV') or N.new('ShaderNodeUVMap'); uvn.name='BUV'; uvn.uv_map='light'; m.node_tree.links.new(uvn.outputs[0],t.inputs[0]); N.active=t
def image(kind,size,samples,**kw):
    im=bpy.data.images.new(kind,size,size,float_buffer=True); im.colorspace_settings.name='Non-Color'; target(im); s.cycles.samples=samples
    for q in bpy.context.view_layer.objects: q.select_set(q==big)
    bpy.context.view_layer.objects.active=big; bpy.ops.object.bake(margin=6,margin_type='EXTEND',use_clear=True,uv_layer='light',**kw); a=np.empty(size*size*4,'f'); im.pixels.foreach_get(a); say(kind); return a.reshape(size,size,4)[...,:3].copy()
q=float(sys.argv[1]) if len(sys.argv)>1 else 1
direct=image('direct',SIZE,int(40*q) or 1,type='DIFFUSE',pass_filter={'DIRECT'}); ind=image('indirect',SIZE//2,int(160*q) or 1,type='DIFFUSE',pass_filter={'INDIRECT'})
np.save(OUT+'parts.npy',np.concatenate([direct,cv2.resize(ind,(SIZE,SIZE))],-1).astype('f2'))
# take out lone bright specks, then smooth what is left
lum=ind.sum(-1); med=cv2.medianBlur(lum.astype('f'),5); ind=ind*np.where(lum>med*1.25+1e-4,med/np.maximum(lum,1e-6),1)[...,None]; ind=np.stack([cv2.medianBlur(ind[...,k].astype('f'),5) for k in range(3)],-1); ind=cv2.bilateralFilter(ind,7,.05,3); light=direct+cv2.resize(ind,(SIZE,SIZE),interpolation=cv2.INTER_LINEAR)
# stains: streaks running down walls, damp at the foot, dirt in corners
def stain(m):
    N,L,b=nodes(m); g=N.new('ShaderNodeNewGeometry'); mp=N.new('ShaderNodeVectorMath'); mp.operation='MULTIPLY'; mp.inputs[1].default_value=(3.2,3.2,.22); L.new(g.outputs['Position'],mp.inputs[0]); n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1; n.inputs['Detail'].default_value=7; L.new(mp.outputs[0],n.inputs[0]); n2=N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=.9; n2.inputs['Detail'].default_value=8; L.new(g.outputs['Position'],n2.inputs[0]); ao=N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value=.55; ao.samples=8; sp=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'],sp.inputs[0]); c=N.new('ShaderNodeCombineColor'); L.new(n.outputs[0],c.inputs[0]); L.new(ao.outputs['AO'] if 'AO' in ao.outputs else ao.outputs[1],c.inputs[1]); L.new(n2.outputs[0],c.inputs[2]); e=N.new('ShaderNodeEmission'); L.new(c.outputs[0],e.inputs[0]); out=N['Material Output']; L.new(e.outputs[0],out.inputs[0]); return m,b,out
undo=[stain(m) for m in big.data.materials]; st=image('stain',SIZE,8,type='EMIT')
def heights(m): N,L,b=nodes(m); g=N.new('ShaderNodeNewGeometry'); c=N.new('ShaderNodeVectorMath'); c.operation='MULTIPLY_ADD'; c.inputs[1].default_value=(0,0,.1); c.inputs[2].default_value=(0,0,.1); 
ss=lambda a,b,x:np.clip((x-a)/(b-a),0,1); streak=1-.50*ss(.50,.68,st[...,0]); corner=.55+.45*ss(.05,.85,st[...,1]); blot=.74+.42*ss(.3,.7,st[...,2]); k=(streak*corner*blot)[...,None]
for m,b,out in undo: m.node_tree.links.new(b.outputs[0],out.inputs[0])
light*=k
top=float(np.percentile(light[light.sum(-1)>0].max(-1),99.75)); say('brightest',round(top,2)); v=np.clip(light/top,0,1); v=np.where(v<=.0031308,v*12.92,1.055*v**(1/2.4)-.055)
im=(np.flipud(v)*255+np.random.default_rng(1).random(v.shape)).clip(0,255).astype('uint8')
from PIL import Image; Image.fromarray(im).save(OUT+'harbour_light.webp',quality=92,method=6); np.save(OUT+'light.npy',light.astype('f2'))
# thin things keep their light in the corners of their faces
for q_ in bpy.context.view_layer.objects: q_.select_set(q_==thin)
bpy.context.view_layer.objects.active=thin; a=thin.data.color_attributes.new('_LIGHT','FLOAT_COLOR','CORNER'); thin.data.color_attributes.active_color=a; s.cycles.samples=int(64*q) or 1; bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},target='VERTEX_COLORS'); say('thin')
n=len(thin.data.loops); d=np.empty(n*4,'f'); a.data.foreach_get('color',d); d=d.reshape(-1,4)[:,:3]/top; say('thin light',float(d.mean()))
# the light goes into spare texture coordinates, which every exporter keeps
thin.data.color_attributes.remove(a); thin.data.color_attributes.active_color=thin.data.color_attributes['Col']; l1=thin.data.uv_layers.new(name='light'); l2=thin.data.uv_layers.new(name='light2'); z=np.zeros((n,2),'f'); z[:,0]=d[:,0]; z[:,1]=1-d[:,1]; l1.data.foreach_set('uv',z.ravel()); z[:,0]=d[:,2]; z[:,1]=1; l2.data.foreach_set('uv',z.ravel())
fams={}
def family(ob):
    old=[FAMILY[m.name] for m in ob.data.materials]; names=sorted(set(old)); idx=[names.index(old[p.material_index]) for p in ob.data.polygons]; ob.data.materials.clear()
    for f in names: ob.data.materials.append(fams.setdefault(f,bpy.data.materials.new('f_'+f)))
    ob.data.polygons.foreach_set('material_index',idx)
bpy.ops.wm.save_as_mainfile(filepath=OUT+'harbour_baked.blend')
for x in(big,thin,glow): family(x); x.data.color_attributes.render_color_index=0
for x in bpy.context.view_layer.objects: x.select_set(x in(big,thin,glow))
bpy.ops.export_scene.gltf(filepath=OUT+'harbour.glb',use_selection=True,export_format='GLB',export_yup=True,export_animations=False,export_tangents=False,export_vertex_color='ACTIVE',export_active_vertex_color_when_no_material=True,export_image_format='NONE')
json.dump(dict(lamps=lamps,light=top),open(OUT+'harbour.json','w')); say('glb KB',os.path.getsize(OUT+'harbour.glb')//1024)
