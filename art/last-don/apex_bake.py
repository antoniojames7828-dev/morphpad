from bake import *; import numpy as np
t0=time.time(); bpy.ops.wm.open_mainfile(filepath=OUT+'apex.blend'); dress_materials(); gm=Matrix(json.load(open(OUT+'apex_pose.json'))['gun'])
gun=bpy.data.objects['gun']; glass=bpy.data.objects['glass']
for o in(gun,glass): o.data.transform(gm.inverted())
parts=[o for o in bpy.data.objects if o.type=='MESH' and 'part' in o.keys()]; groups={k:[o for o in parts if o['part']==k] for k in('body','arms','head')}; print({k:len(v) for k,v in groups.items()})
def copies(obs):
    r=[]
    for o in obs: c=o.copy(); c.data=o.data.copy(); bpy.context.collection.objects.link(c); r.append(c)
    return r
def lowered(obs,name,tris):
    l=join(copies(obs),name); n=sum(len(p.vertices)-2 for p in l.data.polygons); md=l.modifiers.new('d','DECIMATE'); md.ratio=min(1,tris/n); md.use_collapse_triangulate=True; l=apply(l); l.name=name
    for p in l.data.polygons: p.use_smooth=True
    return l
lows={}
lows['body']=lowered(groups['body'],'body0',17000); unwrap(lows['body'],.0025)
lows['arms']=lowered(groups['arms'],'arms0',8500); unwrap(lows['arms'],.004)
faceo=[o for o in groups['head'] if o.name.split('.')[0]=='face']; rest=[o for o in groups['head'] if o not in faceo]
f=lowered(faceo,'facelow',7000); g=lowered(rest,'gearlow',5200); unwrap(g,.004)
for o in(f,g):
    for l in [l.name for l in o.data.uv_layers][1:]: o.data.uv_layers.remove(o.data.uv_layers[l])
    o.data.uv_layers[0].name='UVMap'
# the face keeps its own seamless layout and most of the picture; the gear shares the rest
def uvs(o): a=np.empty(len(o.data.loops)*2,'f'); o.data.uv_layers[0].data.foreach_get('uv',a); return a.reshape(-1,2)
a=uvs(f); lo=a.min(0); k=.995/(a.max(0)-lo).max(); w=(a.max(0)-lo)*k; a=(a-lo)*k
if w[0]>w[1]: a=np.stack([a[:,1],w[0]-a[:,0]],-1); w=w[::-1]
s=min(.64/w[0],1); a=a*np.array([s,1 if w[1]*1<=1 else 1/w[1]]); f.data.uv_layers[0].data.foreach_set('uv',(a+.0025).astype('f').ravel()); b=uvs(g); x0=w[0]*s+.012; b=b*np.array([1-x0,1]); b[:,0]+=x0; g.data.uv_layers[0].data.foreach_set('uv',b.astype('f').ravel()); print('face part of the head picture',np.round(w*s,2))
lows['head']=join([f,g],'head0')
for o in bpy.data.objects: o.hide_render=True
for k,size in(('head',1024),('arms',1024),('body',2048)):
    h=join(copies(groups[k]),k+'high'); bake(lows[k],h,'apex_'+k,size,extr=.0035 if k=='head' else .004,dist=.010); pack('apex_'+k,size,wet=.95 if k=='head' else .9); bpy.data.objects.remove(h); lows[k].hide_render=True
if not os.path.exists(OUT+'gun_base.webp'): raise SystemExit('gun')
for o in parts: bpy.data.objects.remove(o)
def lod(o,name,tris):
    c=copies([o])[0]; n=len(c.data.polygons); md=c.modifiers.new('d','DECIMATE'); md.ratio=tris/n; md.delimit={'UV'}; c=apply(c); c.name=name
    for p in c.data.polygons: p.use_smooth=True
    return c
for k,t in(('body',5600),('arms',2000),('head',2600)): print(k,len(lod(lows[k],k+'1',t).data.polygons))
for k in lows:
    m=textured('m_'+k,'apex_'+k)
    for o in(lows[k],bpy.data.objects[k+'1']):
        o.data.materials.clear(); o.data.materials.append(m); o.data.polygons.foreach_set('material_index',[0]*len(o.data.polygons))
        for n in [a.name for a in o.data.attributes if a.name in('rest','Skin','Mask')]: o.data.attributes.remove(o.data.attributes[n])
for o in bpy.data.objects: o.hide_render=False
bpy.ops.wm.save_as_mainfile(filepath=OUT+'apex_low.blend'); print('total',round(time.time()-t0))
