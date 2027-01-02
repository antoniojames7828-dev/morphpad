"""Apex's head: shape, skin colours, brows, beard and eyes. Works in the body's rest pose, metres, facing -Y."""
from human import *
from shapes import *
import human, numpy as np
from mathutils import noise
from PIL import Image
SHAPE=[('macrodetails/caucasian-male-young',.72),('macrodetails/caucasian-male-old',.28),('macrodetails/universal-male-young-maxmuscle-averageweight',.8),('macrodetails/universal-male-young-averagemuscle-averageweight',.2),('macrodetails/height/male-young-averagemuscle-averageweight-maxheight',.12),
 ('head/head-square',.45),('head/head-rectangular',.25),('head/head-fat-decr',.35),('chin/chin-width-incr',.5),('chin/chin-prominent-incr',.35),('chin/chin-bones-incr',.45),('chin/chin-cleft-incr',.3),('chin/chin-height-incr',.2),
 ('nose/nose-hump-incr',.3),('nose/nose-width2-incr',.15),('nose/nose-scale-vert-incr',.15),('eyebrows/eyebrows-trans-down',.55),('eyebrows/eyebrows-trans-forward',.45),('eyebrows/eyebrows-angle-down',.25),
 ('cheek/l-cheek-bones-incr',.5),('cheek/r-cheek-bones-incr',.5),('cheek/l-cheek-volume-decr',.35),('cheek/r-cheek-volume-decr',.35),('mouth/mouth-scale-horiz-incr',.25),('mouth/mouth-upperlip-volume-decr',.3),('mouth/mouth-lowerlip-volume-decr',.2),('mouth/mouth-angles-down',.15),
 ('eyes/l-eye-height2-decr',.45),('eyes/r-eye-height2-decr',.42),('eyes/l-eye-bag-incr',.3),('eyes/r-eye-bag-incr',.3),('neck/neck-scale-horiz-incr',.5),('neck/neck-scale-depth-incr',.3),('forehead/forehead-trans-backward',.15)]
import os
human.TARGETS[:]=[(n,w) for n,w in SHAPE if os.path.exists(human.D+'targets/'+n+'.target') or print('missing',n)]
def marks(vs,faces):
    """Where the eyes, mouth and nose are."""
    def mid(g): ids={i for q,f in faces if q==g for i in f}; return sum((conv(vs[i]) for i in ids),Vector())/len(ids),max((conv(vs[i])-conv(vs[j])).length for i in list(ids)[:40] for j in list(ids)[:40])/2
    L,rad=mid('helper-l-eye'); R,_=mid('helper-r-eye'); tip=min((conv(vs[i]) for g,f in faces if g=='body' for i in f if abs(conv(vs[i]).x)<.012 and conv(vs[i]).z>L.z-.07 and conv(vs[i]).z<L.z-.01),key=lambda v:v.y); up,_=mid('helper-upper-teeth'); lo,_=mid('helper-lower-teeth')
    return dict(L=L,R=R,rad=rad,nose=tip,mouth=(up+lo)/2)
SKIN=None
def skin_image():
    global SKIN
    if SKIN is None:
        a=[np.asarray(Image.open('/tmp/art/out/'+k+'_lightskinned_male_diffuse.png').convert('RGB').resize((1024,1024),Image.BICUBIC),'f')/255 for k in('young','middleage')]; SKIN=(a[0]*.45+a[1]*.55)**2.2
    return SKIN
def st(a,b,x): t=max(0,min(1,(x-a)/(b-a))); return t*t*(3-2*t)
def marks_rest(rest,faces):
    def mid(g): ids={i for q,f in faces if q==g for i in f}; P=[rest[i] for i in ids]; return sum(P,Vector())/len(P),max((a-P[0]).length for a in P)/2*1.0
    L,rad=mid('helper-l-eye'); R,_=mid('helper-r-eye'); ids=list({i for q,f in faces if q=='helper-l-eye' for i in f}); rad=max((rest[i]-L).length for i in ids); body={i for g,f in faces if g=='body' for i in f}; tip=min((rest[i] for i in body if abs(rest[i].x)<.012 and L.z-.07<rest[i].z<L.z-.01),key=lambda v:v.y); up,_=mid('helper-upper-teeth'); lo,_=mid('helper-lower-teeth'); return dict(L=L,R=R,C=(L+R)/2,rad=rad,nose=tip,mouth=(up+lo)/2)
def paint(ob,mk,plain=False):
    """Per-corner skin colour and masks: R beard, G brow, B wetness (lips)."""
    im=skin_image(); me=ob.data; uv=me.uv_layers[0].data; n=len(me.loops); col=np.ones((n,4),'f'); msk=np.zeros((n,4),'f'); msk[:,3]=1; rest=me.attributes['rest'].data; m=mk['mouth']; e=mk['L']; nz=mk['nose']; lip=Vector((0,0,m.z-.012))
    for i,l in enumerate(me.loops):
        u=uv[i].uv; c=im[min(1023,max(0,int((1-u.y)*1023))),min(1023,max(0,int(u.x*1023)))].copy()
        if plain: col[i,:3]=c*.74; continue
        q=Vector(rest[l.vertex_index].vector); ax=abs(q.x); dz=q.z-lip.z
        front=st(e.y+.045,e.y+.0,q.y)
        lx=min(1,ax/.0265); hz=.0098*(1-lx**2.0)*(1.0 if dz<0 else .82); L=st(1.2,.75,abs(dz-.0006*math.cos(lx*3.1))/max(.0008,hz))*(1 if lx<1 else 0)*st(nz.y+.032,nz.y+.020,q.y)
        # the beard runs from the sideburns down the cheek to the moustache, and stops under the jaw
        top=(nz.z-.0105-.0022*min(1,ax/.02)) if ax<.024 else None; k=min(1,max(0,(ax-.024)/.046)); line=nz.z-.0125-.011*math.sin(k*math.pi)*.9+.050*k**2.6
        beard=st((top if top else line)+.0035,(top if top else line)-.0045,q.z); beard*=1-st(.35,.9,L); beard*=1-.6*st(.0035,.001,ax)*st(lip.z+.006,lip.z+.010,q.z); beard*=1-.5*st(.014,.007,ax)*st(lip.z-.0085,lip.z-.0115,q.z)*st(lip.z-.021,lip.z-.016,q.z)
        jaw=lip.z-.060+max(0,q.y-(e.y+.01))*.62; beard*=st(jaw-.012,jaw+.006,q.z); beard*=st(e.y+.084,e.y+.070,q.y); side=st(.058,.063,ax)*st(.0785,.0745,ax)*st(e.y+.058,e.y+.064,q.y)*st(e.y+.080,e.y+.074,q.y)*st(e.z+.045,e.z+.02,q.z)*st(nz.z-.02,nz.z-.005,q.z); beard=max(beard*st(.0785,.0755,ax) if q.z>nz.z-.03 else beard,side)
        t=(ax-.0105)/.046; bz=e.z+.0150+.0062*math.sin(max(0,min(1,t))*math.pi*.66)-.006*max(0,t-.62); w=.0074*(1-.62*max(0,min(1,t))) ; brow=st(1.2,.35,abs(q.z-bz)/w)*st(-.05,.16,t)*st(1.04,.80,t)*front
        red=.5*math.exp(-((q-nz).length/.02)**2)+.35*math.exp(-((ax-.042)**2+(q.z-nz.z-.004)**2)/.00045)*front; c*=np.array([1+.10*red,1-.14*red,1-.13*red]); 
        under=math.exp(-((ax-abs(e.x))**2/.00022+(q.z-e.z+.0165)**2/.00005))*front; c*=1-.20*under; rim=math.exp(-(((ax-abs(e.x))/.0175)**2+((q.z-e.z)/.0075)**2)**2)*front; c*=np.array([1-.34*rim,1-.42*rim,1-.42*rim])
        c=c*(1-.5*L)+np.array([.36,.135,.105])*.5*L*1.15; col[i,:3]=c*.74; msk[i,:3]=(beard,brow,L)
    a=me.color_attributes.new('Skin','FLOAT_COLOR','CORNER'); a.data.foreach_set('color',col.ravel()); a=me.color_attributes.new('Mask','FLOAT_COLOR','CORNER'); a.data.foreach_set('color',msk.ravel())
def skin_material():
    m=mat('apexskin',(.5,.33,.25),.5); N,L=m.node_tree.nodes,m.node_tree.links; b=N['Principled BSDF']
    at=lambda n:(lambda x:(setattr(x,'attribute_name',n),x)[1])(N.new('ShaderNodeAttribute')); skin=at('Skin'); mask=at('Mask'); sep=N.new('ShaderNodeSeparateColor'); L.new(mask.outputs['Color'],sep.inputs[0]); rest=at('rest')
    def noi(sc,det=6,stretch=(1,1,1),ro=.6): mp=N.new('ShaderNodeVectorMath'); mp.operation='MULTIPLY'; mp.inputs[1].default_value=stretch; L.new(rest.outputs['Vector'],mp.inputs[0]); n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=sc; n.inputs['Detail'].default_value=det; n.inputs['Roughness'].default_value=ro; L.new(mp.outputs[0],n.inputs[0]); return n.outputs[0]
    def rng(f,a,c,x=0,y=1): r=N.new('ShaderNodeMapRange'); r.inputs[1].default_value=a; r.inputs[2].default_value=c; r.inputs[3].default_value=x; r.inputs[4].default_value=y; L.new(f,r.inputs[0]); return r.outputs[0]
    def mth(op,a,c=0,d=None):
        x=N.new('ShaderNodeMath'); x.operation=op
        for s,v in zip(x.inputs,(a,c,d)): 
            if v is None: continue
            if isinstance(v,(int,float)): s.default_value=v
            else: L.new(v,s)
        return x.outputs[0]
    def mix(f,a,c):
        x=N.new('ShaderNodeMix'); x.data_type='RGBA'; 
        for s,v in((x.inputs[0],f),(x.inputs[6],a),(x.inputs[7],c)):
            if isinstance(v,(tuple,float,int)): s.default_value=v
            else: L.new(v,s)
        return x.outputs[2]
    def mul(a,k): x=N.new('ShaderNodeVectorMath'); x.operation='SCALE'; L.new(a,x.inputs[0]); L.new(k,x.inputs['Scale']); return x.outputs[0]
    base=mul(skin.outputs['Color'],mth('ADD',rng(noi(55),.3,.7,.90,1.10),rng(noi(520,3),.35,.65,-.045,.045)))
    frec=rng(noi(310,2),.66,.72); base=mix(mth('MULTIPLY',frec,.16),base,(.20,.095,.06,1))
    # beard: short strands that run down, denser in the middle
    st1=noi(430,2,(1,1,.17),.5); st2=noi(700,2,(1,1,.22),.5); hair=mth('MAXIMUM',st1,st2); cover=mth('ADD',sep.outputs[0],mth('MULTIPLY',mth('SUBTRACT',hair,.55),1.7)); cover=mth('MULTIPLY',rng(cover,.38,.92),rng(sep.outputs[0],.02,.25)); hcol=mix(rng(noi(240,3,(1,1,.2)),.35,.7),(.030,.018,.011,1),(.115,.062,.032,1))
    shade=mth('MULTIPLY',sep.outputs[0],.42); base=mix(shade,base,(.13,.085,.065,1)); base=mix(mth('MULTIPLY',cover,.86),base,hcol)
    bs=noi(520,2,(.22,1,1),.5); bc=mth('MULTIPLY',rng(mth('ADD',sep.outputs[1],mth('MULTIPLY',mth('SUBTRACT',bs,.5),1.1)),.30,.80),rng(sep.outputs[1],.02,.2)); base=mix(mth('MULTIPLY',bc,.92),base,(.032,.019,.012,1))
    L.new(base,b.inputs['Base Color']); anyhair=mth('MAXIMUM',cover,bc)
    ro=mth('ADD',rng(noi(90),.3,.7,.40,.52),mth('MULTIPLY',anyhair,.18)); ro=mth('SUBTRACT',ro,mth('MULTIPLY',sep.outputs[2],.14)); L.new(ro,b.inputs['Roughness'])
    pore=N.new('ShaderNodeTexVoronoi'); pore.inputs['Scale'].default_value=900; L.new(rest.outputs['Vector'],pore.inputs['Vector']); h=mth('ADD',mth('MULTIPLY',rng(pore.outputs[0],0,.55),.30),mth('MULTIPLY',noi(260,4),.55)); crease=noi(120,3,(1,1,2.2)); h=mth('ADD',h,mth('MULTIPLY',crease,.35)); h=mth('ADD',h,mth('MULTIPLY',anyhair,1.7)); bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.55; bp.inputs['Distance'].default_value=.0007; L.new(h,bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal'])
    m['done']=1; return m
def eye_image():
    n=512; y,x=np.mgrid[0:n,0:n]/(n-1)*2-1; r=np.hypot(x,y); a=np.arctan2(y,x); rg=np.random.default_rng(3); im=np.ones((n,n,3))*np.array([.62,.58,.55])
    vein=np.zeros((n,n))
    for _ in range(26):
        t=rg.random()*6.28; w=(rg.random()-.5)*.5; path=t+w*(r-.4)+.05*np.sin(r*20+t); vein+=np.exp(-((a-path+np.pi)%(2*np.pi)-np.pi)**2/.00022)*np.clip((r-.45)*1.6,0,1)
    im-=np.clip(vein,0,1)[...,None]*np.array([.06,.26,.26]); im*=(1-.35*np.clip((r-.55)/.45,0,1))[...,None]*np.array([1,.96,.94])
    s=sum(np.sin(a*k+rg.random()*7)*rg.random() for k in range(20,90,3)); s=(s-s.min())/(s.max()-s.min()); ir=.29; t=np.clip(r/ir,0,1); iris=(np.array([.10,.165,.185])*(1-t[...,None]*.45)+np.array([.16,.10,.035])*np.exp(-((t-.42)/.16)**2)[...,None]*.7)*(.55+.9*s[...,None]); k=np.clip((ir-r)/.018,0,1)[...,None]; iris*=(1-.8*np.clip((t-.84)/.16,0,1))[...,None]; im=im*(1-k)+iris*k; k=np.clip((.105-r)/.012,0,1)[...,None]; im=im*(1-k)+.008*k
    p='/tmp/art/out/eye.png'; Image.fromarray((np.clip(im,0,1)**(1/2.2)*255).astype('uint8')).save(p); return p
def eyes(mk):
    m=mat('apexeye',(.8,.8,.8),.06); N,L=m.node_tree.nodes,m.node_tree.links; t=N.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(eye_image()); L.new(t.outputs[0],N['Principled BSDF'].inputs['Base Color']); m['done']=1; o=[]
    for s in 'LR':
        c=mk[s]; r=mk['rad']*.985; bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=28,v_segments=18,radius=1); bmesh.ops.rotate(bm,matrix=Matrix.Rotation(math.radians(90),3,'X'),verts=bm.verts); uv=bm.loops.layers.uv.new('UVMap')
        for f in bm.faces:
            for l in f.loops: q=l.vert.co; a=math.acos(max(-1,min(1,-q.y)))/math.pi*1.55; k=math.hypot(q.x,q.z) or 1; l[uv].uv=(.5+.5*min(1,a)*q.x/k,.5+.5*min(1,a)*q.z/k)
        for v in bm.verts:
            q=v.co; bulge=.075*max(0,(-q.y-.86)/.14); v.co=q*(1+bulge)*r+c+Vector((0,0,0))
        ob=link('eye'+s,bm,m); o.append(ob)
    return o
def lashes(mk,head):
    return []
def head(vs,faces,fuv,uvs,W,keepf,levels=2,rest=None,skin=None):
    posed=rest is not None; rest=rest or [conv(v) for v in vs]; mk=marks_rest(rest,faces); o=mesh('face',vs,faces,fuv,uvs,W,keepf); src=list(o['source']); a=o.data.attributes.new('rest','FLOAT_VECTOR','POINT')
    for k,i in enumerate(src): a.data[k].vector=rest[i]
    md=o.modifiers.new('s','SUBSURF'); md.levels=md.render_levels=levels; o=apply(o); paint(o,mk); mask=o.data.color_attributes['Mask'].data; br=np.zeros(len(o.data.vertices)); 
    for l in o.data.loops: br[l.vertex_index]=max(br[l.vertex_index],mask[l.index].color[0]*.0019+mask[l.index].color[1]*.0011)
    nn=[v.normal.copy() for v in o.data.vertices]; ra=o.data.attributes['rest'].data
    for v,q in zip(o.data.vertices,nn): p=Vector(ra[v.index].vector); v.co+=q*br[v.index]*(.75+.5*noise.noise(p*260)); v.co-=q*.011*st(mk['L'].z+.034,mk['L'].z+.052,p.z)*(1 if posed else 0)
    o.data.materials.clear(); o.data.materials.append(skin or skin_material()); return o,mk
