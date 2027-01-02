"""The old town across the bay, rendered as one wide picture, and the storm sky above it."""
from town import *; from light import look; import numpy as np, sys
from scipy import ndimage as nd; from PIL import Image
OUT='/tmp/art/out/'
def scene():
    reset(); M=M2(); rng=random.Random(8); o=[]; bulbs=[]; cols='abcde'; pts=['paint#green','paint#brown','paint#blue']
    place=lambda az,dist,z,turn=0:Matrix.Translation((math.cos(az)*dist,math.sin(az)*dist,z))@Matrix.Rotation(az+math.pi+turn,4,'Z')
    # azimuth: -90 deg is down the street (-y), 0 is straight out to sea (+x)
    lib=[house(M,rng.uniform(5,8.5),rng.uniform(7.5,13),M[pts[k%3]],cols[k%5],40+k,False,Matrix(),'lib',None) for k in range(14)]
    dims=[(max(v.co.y for v in q.data.vertices),max(v.co.z for v in q.data.vertices)) for q in lib]
    def row(a0,a1,dist,z0,rise,gap):
        a=a0
        while a<a1:
            k=rng.randrange(14); w,h=dims[k]; da=math.degrees((w+rng.uniform(*gap))/dist); q=lib[k].copy(); bpy.context.collection.objects.link(q); z=z0+rise*(.5+.5*math.sin(a*.11+dist))*1.0+rng.uniform(-.6,.8); hmax=max(0,1-abs((a+52)/34)**3) if rise else 1; q.matrix_world=place(math.radians(a),dist+rng.uniform(-2,2),z0+rise*hmax+rng.uniform(-.8,.8),rng.uniform(-.12,.12))@Matrix.Translation((0,-w/2,0)); o.append(q); a+=da
    row(-84,-16,92,.6,0,(-.2,.6)); row(-82,-22,106,2.4,3.5,(-.2,1.5)); row(-80,-26,121,3,7.5,(0,3)); row(-76,-30,138,4,11,(0,6)); row(-70,-36,158,5,14,(2,9))
    for a,d,z,s in((-62,112,4,1.15),(-38,128,8,1.0)): t=tower(M,place(math.radians(a),d,z)@Matrix.Scale(s,4)); o.append(t)
    # the hill, and darker hills behind
    def hill(d0,d1,f,m,n=180):
        bm=bmesh.new(); R_=[]
        for i in range(n+1):
            a=math.radians(-100+205*i/n); R_.append([bm.verts.new((math.cos(a)*(d0+(d1-d0)*j/6),math.sin(a)*(d0+(d1-d0)*j/6),f(math.degrees(a),j/6))) for j in range(7)])
        for a,b in zip(R_,R_[1:]): [bm.faces.new((a[j],a[j+1],b[j+1],b[j])) for j in range(6)]
        o.append(link('hill',bm,m))
    M['earth']=mat('earth',(.035,.042,.034),.95); hill(97,175,lambda a,t:max(0,1-abs((a+52)/38)**3)*17*t+.3,M['earth']); nz=lambda a,k:noise.noise(Vector((a*.045+k,k*3.1,0)))
    hill(430,640,lambda a,t:t*(46+40*nz(a,1)+14*nz(a*3,2)),M['earth']); hill(900,1200,lambda a,t:t*(120+85*nz(a,5)+22*nz(a*3.3,6)),M['earth'])
    bm=bmesh.new(); [bm.faces.new([bm.verts.new(p) for p in((0,-700,-.85),(1500,-700,-.85),(1500,900,-.85),(0,900,-.85))])]; w=mat('sea',(.004,.008,.011),.16); N,L_=w.node_tree.nodes,w.node_tree.links; t=N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=.55; t.inputs['Detail'].default_value=5; tc=N.new('ShaderNodeNewGeometry'); L_.new(tc.outputs['Position'],t.inputs[0]); b=N.new('ShaderNodeBump'); b.inputs['Strength'].default_value=.5; b.inputs['Distance'].default_value=.5; L_.new(t.outputs[0],b.inputs['Height']); L_.new(b.outputs[0],N['Principled BSDF'].inputs['Normal']); link('sea',bm,w)
    for i in range(70):   # promenade lamps and boats in front
        a=math.radians(-84+68*i/69); bulbs.append((math.cos(a)*88,math.sin(a)*88,3.6+.6*math.cos(i*1.9),.13 if i%4 else .24))
    for k in range(16): a=math.radians(rng.uniform(-80,-18)); d=rng.uniform(62,84); q=box('dinghy',(0,0,.2),(1.7,rng.uniform(4,8),1.1),M['white'],.2,2); q.matrix_world=Matrix.Translation((math.cos(a)*d,math.sin(a)*d,-.6))@Matrix.Rotation(rng.random()*6,4,'Z'); o.append(q); m=cyl('mast',(0,0,0),(0,0,rng.uniform(5,9)),.06,M['wood'],5); m.matrix_world=q.matrix_world; o.append(m)
    def ship(a,d,L,turn):   # a grey patrol ship far out
        P=[slab('sh',[(-L/2,0),(L/2*.86,0),(L/2,L*.055),(L*.30,L*.045),(-L/2,L*.035)],L*.10,M['navy']),slab('sh',[(-L*.18,L*.035),(L*.16,L*.035),(L*.12,L*.085),(L*.02,L*.088),(-L*.02,L*.12),(-L*.10,L*.12),(-L*.16,L*.07)],L*.075,M['navy']),cyl('mast',(0,L*.05,L*.10),(0,L*.05,L*.22),L*.006,M['navyd'],6),cyl('mast',(-L*.02,L*.05,L*.17),(L*.02,L*.05,L*.17),L*.004,M['navyd'],5),box('gun',(0,-L*.27,L*.06),(L*.03,L*.05,L*.025),M['navy'])]
        q=join(P,'ship'); q.matrix_world=place(math.radians(a),d,-.85,turn); o.append(q)
        for s,z in((-.25,.05),(-.1,.10),(.05,.09),(.0,.22),(.3,.055)): v=q.matrix_world@Vector((L*.05,-L*s,L*z)); bulbs.append((*v,.16))
    ship(12,210,44,1.3); ship(-9,340,60,1.75); ship(38,420,52,1.1)
    bb=bmesh.new()
    for x,y,z,r in bulbs: k=bmesh.ops.create_icosphere(bb,subdivisions=1,radius=r); bmesh.ops.translate(bb,vec=(x,y,z),verts=k['verts'])
    link('bulbs',bb,M['bulb']); [bpy.data.objects.remove(q) for q in lib]
    for i,(x,y,z,r) in enumerate(bulbs[:70]):
        if i%2==0: l=bpy.data.lights.new('p','POINT'); l.energy=230; l.color=(1,.58,.28); l.shadow_soft_size=.3; q=bpy.data.objects.new('p',l); q.location=(x*.99,y*.99,z+.6); bpy.context.collection.objects.link(q)
    for m in bpy.data.materials:
        if m.name.startswith('glow'): b=m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=(1,.74,.42,1) if 'window' in m.name else b.inputs['Base Color'].default_value; b.inputs['Emission Strength'].default_value=dict(window=.62,bulb=15,dial=1.3).get(m.name.split('#')[-1],8)
def render(W=4096,samples=40):
    from light import sky; sky(.34); s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=samples; s.cycles.use_denoising=True; lo,hi=-1.5,19.0; A0,A1=-100,105; H=round(W/(A1-A0)*(hi-lo)); s.render.resolution_x,s.render.resolution_y=W,H
    c=bpy.data.cameras.new('c'); q=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(q); s.camera=q; c.type='PANO'; t=c if hasattr(c,'panorama_type') else c.cycles; t.panorama_type='EQUIRECTANGULAR'; t.latitude_min=math.radians(lo); t.latitude_max=math.radians(hi); mid=(A0+A1)/2; half=(A1-A0)/2; t.longitude_min=math.radians(-half); t.longitude_max=math.radians(half); c.clip_end=5000; q.location=(0,-2,1.7); q.rotation_euler=(math.radians(90),0,math.radians(mid-90))
    vl=s.view_layers[0]; vl.use_pass_z=True; s.render.film_transparent=True; im=s.render.image_settings
    if hasattr(im,'media_type'): im.media_type='MULTI_LAYER_IMAGE'
    im.file_format='OPEN_EXR_MULTILAYER'; s.view_settings.view_transform='Standard'; s.render.filepath=OUT+'shore.exr'; bpy.ops.render.render(write_still=True)
if __name__=='__main__': scene(); import time; t=time.time(); render(int(sys.argv[1]),int(sys.argv[2])); print('shore rendered',round(time.time()-t))
