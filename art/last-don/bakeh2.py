"""Bakes paint and light for the harbour street, and writes it in pieces the phone can skip when they are out of sight."""
import town; from town import *; from bake import nodes; from light import sky
import numpy as np, time, sys, cv2, os, json
from PIL import Image
OUT='/tmp/art/out/'; SIZE=2048; t0=time.time(); say=lambda *a:print(*a,round(time.time()-t0),flush=True); q=float(sys.argv[1]) if len(sys.argv)>1 else 1
FAM=dict(plaster='plaster',plaster2='plaster',stone='stone',quay='stone',roof='stone',ground='ground',wood='wood',shutter='wood',door='wood',hull='wood',white='wood',red='metal',blue='metal',steel='metal',rust='metal',yellow='metal',rope='soft',net='soft',rubber='soft',cover='soft',glassd='glass',glow='glow'); fam=lambda m:FAM[m.name.split('#')[0]]
THIN=('tiles','shutterleaf','cable','moor1','moor2','coil','wrap','arm','post','foot','shade','bulb','warm','pipe','bar','ibar','mun','gutter','wplate','lcap','lbase','lbar','socket','stan','bowrail','whip','rail','pcord','plamp','rib','corbel')
METRES=dict(plaster=3.2,stone=1.6,ground=3.0,wood=1.1,metal=1.8,soft=.35,glass=1,glow=1)
reset(); o,M,L=build(); json.dump(L,open(OUT+'town.json','w')); rest=[]
def piece(n,c): 
    if n.startswith('ground'): return 'ground'
    if n.startswith('boat'): return n
    if n in('arcade',): return 'west'
    if n in('houseF','houseN','tower','jeep','jeep2') or c.y<-11.5: return 'street'
    return 'west' if c.x<-6.2 and n not in('ground','crate') else 'quay'
dens=dict(groundF=.4,ground=1.2,houseF=.42,tower=.42,houseN=.62,jeep2=.8,quaywall=.3,boat2=.6,boat1=.8)
for x in o:
    n=x.name.split('.')[0]; x=apply(x); me=x.data; c=sum((v.co for v in me.vertices),Vector())/len(me.vertices); x['piece']=piece(n,c); thin=n in THIN
    had='tile' in me.uv_layers; uv=me.uv_layers.get('tile') or me.uv_layers.new(name='tile'); nv=len(me.vertices); co=np.empty(nv*3,'f'); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); nl=len(me.loops); li=np.empty(nl,'i'); me.loops.foreach_get('vertex_index',li); u=np.empty(nl*2,'f'); uv.data.foreach_get('uv',u); u=u.reshape(-1,2); col=np.ones((nl,4),'f'); tf=np.zeros(len(me.polygons),'i')
    for p in me.polygons:
        m=me.materials[p.material_index]; f=fam(m); s=list(p.loop_indices)
        if f!='wood' or not had or abs(u[s]).max()<1e-6: a=max(range(3),key=lambda i:abs(p.normal[i])); cc=co[li[s]]; u[s]=cc[:,[1,2]] if a==0 else cc[:,[0,2]] if a==1 else cc[:,[0,1]]
        u[s]/=METRES[f]; col[s,:3]=m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value[:3]
        if m.name=='glow#window': col[s,:3]*=.16
        if m.name=='glow#dial': col[s,:3]*=.15
        small=p.area<.0016 or (n in('houseF','tower') and p.area<.02); tf[p.index]=1 if thin or small or f in('glass','glow') else 0
    uv.data.foreach_set('uv',u.ravel()); me.color_attributes.new('Col','BYTE_COLOR','CORNER').data.foreach_set('color',col.ravel()); me.attributes.new('thin','INT','FACE').data.foreach_set('value',tf); d=np.full(len(tf),dens.get(n,1.15 if n=='ground' else 1),'f'); 
    if n=='ground': pass
    me.attributes.new('dens','FLOAT','FACE').data.foreach_set('value',d); rest.append(x)
# faces nobody can see, and parts that joined pieces hide
for x in rest:
    bm=bmesh.new(); bm.from_mesh(x.data); bad=[]
    for f in bm.faces:
        c=f.calc_center_median()
        if (f.normal.z<-.9 and c.z<.06 and c.x<5.9) or c.x<-10.3 or (f.normal.x<-.9 and -7.06<c.x<-6.9): bad.append(f)
    bmesh.ops.delete(bm,geom=bad,context='FACES'); bm.to_mesh(x.data); bm.free()
def merge(obs,name):
    bpy.context.view_layer.update(); bpy.ops.object.select_all(action='DESELECT'); [x.select_set(True) for x in obs]; bpy.context.view_layer.objects.active=obs[0]; bpy.ops.object.join(); a=bpy.context.view_layer.objects.active; a.name=name; return a
P={k:[x for x in rest if x['piece']==k] for k in('west','street','quay','boat1','boat2','ground')}; whole={k:merge(v,k) for k,v in P.items()}; bigs={};thins={}
for k,x in whole.items():   # split each piece into broad faces (light picture) and fine ones (light in the corners)
    bpy.context.view_layer.update(); y=x.copy(); y.data=x.data.copy(); bpy.context.collection.objects.link(y)
    for ob,keep in((x,0),(y,1)):
        bm=bmesh.new(); bm.from_mesh(ob.data); l=bm.faces.layers.int['thin']; bmesh.ops.delete(bm,geom=[f for f in bm.faces if (f[l]==1)!=(keep==1)],context='FACES'); bm.to_mesh(ob.data); bm.free()
        for n in [u.name for u in ob.data.uv_layers if u.name!='tile']: ob.data.uv_layers.remove(ob.data.uv_layers[n])
    x.name=k; y.name=k+'_thin'; bigs[k]=x; thins[k]=y
say('pieces',{k:(len(bigs[k].data.polygons),len(thins[k].data.polygons)) for k in bigs})
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.update()
for k in [k for k,x in thins.items() if not len(x.data.polygons)]: bpy.data.objects.remove(thins.pop(k))
for x in bigs.values(): lm=x.data.uv_layers.new(name='light'); x.data.uv_layers.active=lm; x.select_set(True)
bpy.context.view_layer.objects.active=bigs['west']; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(70),island_margin=0,correct_aspect=True,scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
for x in bigs.values():
    me=x.data; u=np.empty(len(me.loops)*2,'f'); me.uv_layers['light'].data.foreach_get('uv',u); u=u.reshape(-1,2); d=np.empty(len(me.polygons),'f'); me.attributes['dens'].data.foreach_get('value',d); ls=np.empty(len(me.polygons),'i'); lt=ls.copy(); me.polygons.foreach_get('loop_start',ls); me.polygons.foreach_get('loop_total',lt); u*=np.repeat(d,lt)[:,None]; me.uv_layers['light'].data.foreach_set('uv',u.ravel())
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT') if False else None; bpy.ops.uv.pack_islands(margin_method='FRACTION',margin=1.3/SIZE,rotate=True,scale=True); bpy.ops.object.mode_set(mode='OBJECT')
a2=a3=0
me=bigs['ground'].data; u=np.empty(len(me.loops)*2,'f'); me.uv_layers['light'].data.foreach_get('uv',u); u=u.reshape(-1,2)
for p in me.polygons:
    if p.center.y>-14: w=u[list(p.loop_indices)]; a2+=abs(np.dot(w[:,0],np.roll(w[:,1],1))-np.dot(w[:,1],np.roll(w[:,0],1)))/2; a3+=p.area
say('light dots per metre on the ground',round(SIZE*math.sqrt(a2/a3)))
# light: dusk sky, every lamp, lantern and bulb
sky(1.75); s=bpy.context.scene
def lamp(kind,p,e,c,r=.1,d=(0,0,-1),size=160): l=bpy.data.lights.new('l',kind); l.energy=e; l.color=c; l.shadow_soft_size=r; x=bpy.data.objects.new('l',l); x.location=p; bpy.context.collection.objects.link(x); (kind=='SPOT') and (setattr(l,'spot_size',math.radians(size)),setattr(l,'spot_blend',.7)); x.rotation_euler=Vector(d).to_track_quat('-Z','Y').to_euler()
for p in L['lamp']: lamp('SPOT',(p[0],p[1],p[2]-.10),880,(1,.58,.27))
for p in L['lantern']: lamp('POINT',p,62,(1,.60,.30),.13)
for p in L['porch']: lamp('POINT',(p[0],p[1],p[2]-.25),46,(1,.62,.32),.1)
for p in L['bulb']: lamp('POINT',(p[0],p[1],p[2]-.06),2.6,(1,.64,.34),.05)
for p in L['head']: lamp('SPOT',p[:3],240,(1,.93,.82),.08,p[3:],58)
for p in L['neon']: lamp('POINT',p[:3],26,(1,.16,.34) if p[3]=='pink' else (.18,1,.6),.25)
for x in list(bigs.values())+list(thins.values()):
    for m in x.data.materials:
        if m and m.name.startswith('glow'): b=m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=b.inputs['Base Color'].default_value; b.inputs['Emission Strength'].default_value=1.5 if 'window' in m.name else 0
s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.max_bounces=5; s.cycles.diffuse_bounces=4; s.cycles.sample_clamp_indirect=5; s.cycles.caustics_reflective=False; s.cycles.use_light_tree=True
mats=list({m.name:m for x in bigs.values() for m in x.data.materials if m}.values())
def target(im):
    for m in mats: N=m.node_tree.nodes; t=N.get('BAKE') or N.new('ShaderNodeTexImage'); t.name='BAKE'; t.image=im; u=N.get('BUV') or N.new('ShaderNodeUVMap'); u.name='BUV'; u.uv_map='light'; m.node_tree.links.new(u.outputs[0],t.inputs[0]); N.active=t
def image(kind,size,samples,**kw):
    im=bpy.data.images.new(kind,size,size,float_buffer=True); im.colorspace_settings.name='Non-Color'; target(im); s.cycles.samples=max(1,int(samples)); bpy.ops.object.select_all(action='DESELECT'); [x.select_set(True) for x in bigs.values()]; bpy.context.view_layer.objects.active=bigs['west']; bpy.ops.object.bake(margin=6,margin_type='EXTEND',use_clear=True,uv_layer='light',**kw); a=np.empty(size*size*4,'f'); im.pixels.foreach_get(a); say(kind); return a.reshape(size,size,4)[...,:3].copy()
direct=image('direct',SIZE,56*q,type='DIFFUSE',pass_filter={'DIRECT'}); ind=image('indirect',SIZE//2,170*q,type='DIFFUSE',pass_filter={'INDIRECT'})
lum=ind.sum(-1); med=cv2.medianBlur(lum.astype('f'),5); ind=ind*np.where(lum>med*1.25+1e-4,med/np.maximum(lum,1e-6),1)[...,None]; ind=np.stack([cv2.medianBlur(ind[...,k].astype('f'),5) for k in range(3)],-1); ind=cv2.bilateralFilter(ind,7,.05,3); direct=np.stack([cv2.medianBlur(direct[...,k].astype('f'),3) for k in range(3)],-1); light=direct+cv2.resize(ind,(SIZE,SIZE),interpolation=cv2.INTER_LINEAR)
def stain(m):
    N,K,b=nodes(m); g=N.new('ShaderNodeNewGeometry'); mp=N.new('ShaderNodeVectorMath'); mp.operation='MULTIPLY'; mp.inputs[1].default_value=(3.2,3.2,.22); K.new(g.outputs['Position'],mp.inputs[0]); n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1; n.inputs['Detail'].default_value=7; K.new(mp.outputs[0],n.inputs[0]); n2=N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=.9; n2.inputs['Detail'].default_value=8; K.new(g.outputs['Position'],n2.inputs[0]); ao=N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value=.55; ao.samples=8; c=N.new('ShaderNodeCombineColor'); K.new(n.outputs[0],c.inputs[0]); K.new(ao.outputs['AO'] if 'AO' in ao.outputs else ao.outputs[1],c.inputs[1]); K.new(n2.outputs[0],c.inputs[2]); e=N.new('ShaderNodeEmission'); K.new(c.outputs[0],e.inputs[0]); out=N['Material Output']; K.new(e.outputs[0],out.inputs[0]); return m,b,out
undo=[stain(m) for m in mats]; st=image('stain',SIZE,8,type='EMIT'); [m.node_tree.links.new(b.outputs[0],out.inputs[0]) for m,b,out in undo]
ss=lambda a,b,x:np.clip((x-a)/(b-a),0,1); light*=((1-.48*ss(.50,.68,st[...,0]))*(.55+.45*ss(.05,.85,st[...,1]))*(.76+.38*ss(.3,.7,st[...,2])))[...,None]
top=float(np.percentile(light[light.sum(-1)>0].max(-1),99.6)); say('brightest',round(top,2)); v=np.clip(light/top,0,1); v=np.where(v<=.0031308,v*12.92,1.055*v**(1/2.4)-.055); Image.fromarray((np.flipud(v)*255+np.random.default_rng(1).random(v.shape)).clip(0,255).astype('uint8')).save(OUT+'harbour_light.webp',quality=92,method=6)
for k,x in thins.items():
    if not len(x.data.polygons): continue
    bpy.ops.object.select_all(action='DESELECT'); x.select_set(True); bpy.context.view_layer.objects.active=x; a=x.data.color_attributes.new('_L','FLOAT_COLOR','CORNER'); x.data.color_attributes.active_color=a; s.cycles.samples=max(1,int(60*q)); bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},target='VERTEX_COLORS'); n=len(x.data.loops); d=np.empty(n*4,'f'); a.data.foreach_get('color',d); d=np.clip(d.reshape(-1,4)[:,:3]/top,0,1); x.data.color_attributes.remove(a); x.data.color_attributes.active_color=x.data.color_attributes['Col']; l1=x.data.uv_layers.new(name='light'); l2=x.data.uv_layers.new(name='light2'); z=np.zeros((n,2),'f'); z[:,0]=d[:,0]; z[:,1]=1-d[:,1]; l1.data.foreach_set('uv',z.ravel()); z[:,0]=d[:,2]; z[:,1]=1; l2.data.foreach_set('uv',z.ravel())
say('fine parts'); bpy.ops.wm.save_as_mainfile(filepath=OUT+'harbour_baked2.blend'); fams={}
for x in list(bigs.values())+list(thins.values()):
    me=x.data; U=me.uv_layers; U.active=U['tile']; U['tile'].active_render=True; old=[fam(m) for m in me.materials]; names=sorted(set(old)); idx=np.array([names.index(old[p.material_index]) for p in me.polygons],'i'); me.materials.clear(); [me.materials.append(fams.setdefault(f,bpy.data.materials.new('f_'+f))) for f in names]; me.polygons.foreach_set('material_index',idx)
    for a in('thin','dens'): a in me.attributes and me.attributes.remove(me.attributes[a])
bpy.ops.object.select_all(action='DESELECT'); [x.select_set(True) for x in list(bigs.values())+list(thins.values()) if len(x.data.polygons)]
bpy.ops.export_scene.gltf(filepath=OUT+'harbour.glb',use_selection=True,export_format='GLB',export_yup=True,export_animations=False,export_tangents=False,export_vertex_color='ACTIVE',export_active_vertex_color_when_no_material=True,export_image_format='NONE'); json.dump(dict(light=top,lights=L),open(OUT+'harbour.json','w')); say('done KB',os.path.getsize(OUT+'harbour.glb')//1024)
