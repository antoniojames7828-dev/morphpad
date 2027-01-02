"""The soldier's uniform and gear, in the posed stance. Saves a .blend to texture."""
from pose import *
from shapes import *
import gun as G, numpy as np, time
from mathutils.bvhtree import BVHTree
from mathutils import noise
import random
random.seed(4)
def posed(walkable=False): 
    vs,faces,uvs,fuv=load(); W=vertex_weights(len(vs)); rest=[conv(v) for v in vs]
    p,gm,g=stance(vs,W,walkable); thumbs(p,g); gm=lower(p,gm,DOWN); 
    p.rot('neck02',(1,0,0),2)
    pv=p.skin(vs,W); inv=[[q.x*10,q.z*10,-q.y*10] for q in pv]
    return inv,faces,uvs,fuv,W,rest,p,gm
def rows(ob,f):
    for v in ob.data.vertices: f(v)
def mod(ob,t,**k):
    m=ob.modifiers.new(t,t)
    for a,b in k.items(): setattr(m,a,b)
    return m
def inflate(ob,d):
    n=[v.normal.copy() for v in ob.data.vertices]
    for v,q in zip(ob.data.vertices,n): v.co+=q*(d(v) if callable(d) else d)
    ob.data.update()
def smooth(ob,k,keep=None):
    bm=bmesh.new(); bm.from_mesh(ob.data); vs=[v for v in bm.verts if not(keep and keep(v))]
    for _ in range(k): bmesh.ops.smooth_vert(bm,verts=vs,factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    bm.to_mesh(ob.data); bm.free(); ob.data.update()
def cloth(ob,body,pin,frames=34,shrink=-.07,**kw):
    g=ob.vertex_groups.new(name='pin'); 
    for v in ob.data.vertices:
        w=pin(v); 
        if w>0: g.add([v.index],w,'REPLACE')
    m=mod(ob,'CLOTH'); s=m.settings; s.quality=7; s.mass=.25; s.air_damping=2; s.vertex_group_mass='pin'; s.pin_stiffness=1
    s.tension_stiffness=s.compression_stiffness=kw.get('stiff',22); s.shear_stiffness=8; s.bending_stiffness=kw.get('bend',.35); s.shrink_min=shrink
    m.collision_settings.distance_min=.004; m.collision_settings.use_self_collision=False; m.collision_settings.collision_quality=3
    m.point_cache.frame_start=1; m.point_cache.frame_end=frames
    sc=bpy.context.scene
    for f in range(1,frames+1): sc.frame_set(f)
    return apply(ob)
def transfer(ob,src):
    """Skin weights from the nearest point of the body."""
    bvh=BVHTree.FromObject(src,bpy.context.evaluated_depsgraph_get()); names={g.index:g.name for g in src.vertex_groups}
    for g in list(ob.vertex_groups): ob.vertex_groups.remove(g)
    for v in ob.data.vertices:
        loc,n,i,d=bvh.find_nearest(v.co); vs=src.data.polygons[i].vertices; tot={}
        ws=[1/(1e-4+(src.data.vertices[k].co-loc).length) for k in vs]; t=sum(ws)
        for k,w in zip(vs,ws):
            for e in src.data.vertices[k].groups: tot[names[e.group]]=tot.get(names[e.group],0)+e.weight*w/t
        for b,w in sorted(tot.items(),key=lambda a:-a[1])[:4]:
            (ob.vertex_groups.get(b) or ob.vertex_groups.new(name=b)).add([v.index],w,'REPLACE')
def panel(name,bvh,frame,pts_w,pts_h,nu,nv,off,thick,mat,bevel=.004,shape=None,smoothing=4,far=.5):
    """A padded panel that follows the body. frame(u,v)->(origin, direction) of a ray towards the body."""
    bm=bmesh.new(); rowsv=[]
    for j in range(nv+1):
        r=[]
        for i in range(nu+1):
            u=pts_w[0]+(pts_w[1]-pts_w[0])*i/nu; v=pts_h[0]+(pts_h[1]-pts_h[0])*j/nv
            if shape: u=shape(u,v)
            o,d=frame(u,v); hit=bvh.ray_cast(o,d,far)
            q=hit[0]-d*off if hit[0] else o+d*(far*.5); r.append(bm.verts.new(q))
        rowsv.append(r)
    for j in range(nv):
        for i in range(nu): bm.faces.new((rowsv[j][i],rowsv[j][i+1],rowsv[j+1][i+1],rowsv[j+1][i]))
    for _ in range(smoothing): bmesh.ops.smooth_vert(bm,verts=bm.verts,factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    ob=link(name,bm,mat); mod(ob,'SOLIDIFY',thickness=thick,offset=1 if kwflip(ob,frame) else -1,use_even_offset=True); b=mod(ob,'BEVEL',width=bevel,segments=3,limit_method='ANGLE',angle_limit=math.radians(50))
    return apply(ob)
def kwflip(ob,frame):
    p=ob.data.polygons[len(ob.data.polygons)//2]; o,d=frame(0,0); return p.normal.dot(d)<0
def at(bvh,o,d,far=.6):
    h=bvh.ray_cast(Vector(o),Vector(d).normalized(),far); return h[0],h[1]
def pouch(name,c,n,size,mat,mat2,up=Vector((0,0,1)),flap=.35,bulge=.006):
    """A sewn pouch: soft box with a flap, seams and a buckle; c is where it sits on the body, n points outward."""
    n=Vector(n).normalized(); x=up.cross(n).normalized(); u=n.cross(x); R=Matrix((x,n,u)).transposed()
    w,d,h=size; bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.subdivide_edges(bm,edges=bm.edges,cuts=4,use_grid_fill=True)
    for v in bm.verts:
        a,b,e=v.co; k=(1-(2*a)**4)*(1-(2*e)**4); v.co=Vector((a*w,b*d+(bulge*k if b>.4 else 0),e*h))+Vector((0,0,0))
        v.co+=Vector((random.uniform(-1,1),random.uniform(-1,1),random.uniform(-1,1)))*.0012
    body=link(name,bm,mat,.006,3); fl=box(name+'f',(0,.0035+bulge*.4,h*(.5-flap/2)+.003),(w*1.05,d*1.06,h*flap),mat,.005,3); s=box(name+'s',(0,d*.5+.0065+bulge*.5,h*(.5-flap)),(.022,.004,h*.34),mat2,.0012,2); bk=box(name+'b',(0,d*.5+.010+bulge*.5,h*(.5-flap)-.004),(.028,.006,.020),mat2,.002,2)
    o=join([body,fl,s,bk],name); o.data.transform(Matrix.Translation(Vector(c)+n*d*.48)@R.to_4x4()); return o
def main():
    t0=time.time(); reset(); vs,faces,uvs,fuv,W,rest,p,gm=posed()
    C=dict(cloth=mat('uniform',(.085,.095,.092),.85),trouser=mat('trouser',(.072,.078,.075),.86),vest=mat('vest',(.028,.030,.031),.88),web=mat('web',(.022,.023,.024),.9),pouch=mat('pouch',(.105,.088,.060),.88),glove=mat('glove',(.030,.030,.030),.8),knit=mat('knit',(.022,.023,.025),.95),skin=mat('skin',(.42,.27,.20),.5),boot=mat('boot',(.045,.036,.028),.62),sole=mat('sole',(.012,.012,.012),.9),helmet=mat('helmet',(.072,.078,.070),.68),metal=mat('metal',(.05,.05,.055),.45,.8),lens=mat('lens',(.012,.014,.018),.08),plastic=mat('plastic',(.018,.019,.02),.55))
    body=mesh('body',vs,faces,fuv,uvs,W,lambda g,f:g=='body')
    hull=mesh('hull',vs,faces,fuv,uvs,W,lambda g,f:g in('body',))   # collides with the cloth
    mod(hull,'COLLISION'); hull.collision.thickness_outer=.004; hull.collision.cloth_friction=12
    rz=lambda f:sum(rest[i].z for i in f)/len(f); rx=lambda f:abs(sum(rest[i].x for i in f)/len(f))
    arm=lambda f:sum(sum(w for b,w in W[i].items() if re.match('upperarm|lowerarm|wrist|finger',b)) for i in f)/len(f)
    def garment(name,want,inf,levels,m):
        o=mesh(name,vs,faces,fuv,uvs,W,want); src=list(o['source']); inflate(o,inf); mod(o,'SUBSURF',levels=levels,render_levels=levels)
        ra=o.data.attributes.new('rest','FLOAT_VECTOR','POINT')
        for k,i in enumerate(src): ra.data[k].vector=rest[i]
        o=apply(o); o.data.materials.clear(); o.data.materials.append(m); return o
    R=lambda o:[Vector(d.vector) for d in o.data.attributes['rest'].data]
    sc=bpy.context.scene; sc.frame_start=1; sc.frame_end=60
    # trousers: pinned at the waist and where they go into the boots, with spare length between
    tr=garment('trousers',lambda g,f:g=='helper-tights' and rz(f)<1.10 and rz(f)>.215 and arm(f)<.3,lambda v:.014,2,C['trouser']); r=R(tr)
    for v,q in zip(tr.data.vertices,r):
        k=max(0,1-abs(q.z-.27)/.07); v.co+=v.normal*(.016*k)+Vector((0,0,-.012*k)); n=noise.noise(v.co*9); v.co+=v.normal*n*.006
    tr=cloth(tr,hull,lambda v:1 if r[v.index].z>1.06 or r[v.index].z<.235 else 0,34,-.085); print('trousers',len(tr.data.vertices),round(time.time()-t0))
    ja=garment('jacket',lambda g,f:g=='helper-tights' and (arm(f)>=.3 or rz(f)>.97),lambda v:.013,2,C['cloth']); r=R(ja); wr={n:p.H('wrist.'+n) for n in 'LR'}
    cuff=lambda v:min((v.co-wr['L']).length,(v.co-wr['R']).length)
    for v in ja.data.vertices: v.co+=v.normal*noise.noise(v.co*9+Vector((5,0,0)))*.006
    cz=max(q.z for q in r); start=[cuff(v) for v in ja.data.vertices]
    ja=cloth(ja,hull,lambda v:1 if start[v.index]<.045 or r[v.index].z>cz-.03 or r[v.index].z<1.0 else 0,34,-.085); print('jacket',len(ja.data.vertices),round(time.time()-t0))
    def crop(o,bad):
        a=o.data.attributes['rest'].data; bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[v for v in bm.verts if bad(Vector(a[v.index].vector))],context='VERTS'); bm.to_mesh(o.data); bm.free()
    crop(tr,lambda q:q.z<.238)
    O=[tr,ja]; A=O.append
    # collar, cuffs, hands, head
    hz=lambda f:sum(sum(w for b,w in W[i].items() if re.match('wrist|finger',b)) for i in f)/len(f)
    gl=mesh('gloves',vs,faces,fuv,uvs,W,lambda g,f:g=='body' and hz(f)>.25); inflate(gl,.0022); gl.data.materials.append(C['glove']); mod(gl,'SUBSURF',levels=1); A(apply(gl))
    for s in 'LR':
        k=[p.H(f'finger{f}-1.{s}') for f in(2,3,4,5)]; m=(k[0]+k[3])/2; back=(p.H('wrist.'+s)-p.H('finger3-1.'+s)).cross(k[3]-k[0]).normalized(); th=p.H('finger1-2.'+s)-p.H('wrist.'+s)
        if back.dot(th)>0: back=-back
        ac=(k[3]-k[0]).normalized()
        for q in []: A(box('knuckle',(0,0,0),(.019,.019,.008),C['plastic'],.0035,3)); O[-1].matrix_world=Matrix.Translation(q+back*.0135)@Matrix((ac,back.cross(ac),back)).transposed().to_4x4()
        w=p.H('wrist.'+s); d=(w-p.H('lowerarm01.'+s)).normalized(); A(cyl('cuff',w-d*.050,w-d*.006,.0435,C['cloth'],28,r2=.0385,bevel=.004,seg=2)); A(cyl('strap',w-d*.004,w+d*.018,.0365,C['web'],28,bevel=.003,seg=2))
    hd=lambda f:sum(sum(w for b,w in W[i].items() if re.match('head|neck0[23]',b)) for i in f)/len(f)
    eye=[p.G['head']@conv(vs0) for vs0 in ()]
    ba=mesh('balaclava',vs,faces,fuv,uvs,W,lambda g,f:g=='body' and hd(f)>.35); H=p.G['head']; HI=H.inverted(); top=rest_eye(rest,faces)
    loc=[HI@v.co for v in ba.data.vertices]; holes=lambda q:abs(q.z-top.z)<.021 and abs(q.x)<.060 and q.y<top.y+.045
    src=list(ba['source']); bm=bmesh.new(); bm.from_mesh(ba.data); 
    face=bm.copy(); bmesh.ops.delete(bm,geom=[f for f in bm.faces if holes(rest[src[f.verts[0].index]])],context='FACES'); bmesh.ops.delete(face,geom=[f for f in face.faces if not(-.026<rest[src[f.verts[0].index]].z-top.z<.014 and abs(rest[src[f.verts[0].index]].x)<.072 and rest[src[f.verts[0].index]].y<top.y+.06)],context='FACES')
    fm=bpy.data.meshes.new('face'); face.to_mesh(fm); fo=bpy.data.objects.new('face',fm); bpy.context.collection.objects.link(fo); fm.materials.append(C['skin']); A(fo)
    bm.to_mesh(ba.data); bm.free(); kz=[rest[i] for i in src] if len(ba.data.vertices)==len(src) else [HI@v.co for v in ba.data.vertices]; inflate(ba,lambda v:.0035-.011*max(0,min(1,((HI@v.co).z-top.z-.022)/.02))); smooth(ba,3); ba.data.materials.append(C['knit']); mod(ba,'SUBSURF',levels=1); A(apply(ba))
    gear(O,p,C,ja,tr,rest,top,H)
    boots(O,p,C,vs,faces,fuv,uvs,W,rest)
    gun,glass,GM=G.build()
    for o in(gun,glass): o.data.transform(gm)
    body.hide_render=hull.hide_render=True; bpy.context.view_layer.update()
    for o in O:
        if o.name in bpy.data.objects: pass
    parts=[apply(o) for o in O]
    for o in parts: transfer(o,body)
    print('dressed',len(parts),sum(len(o.data.polygons) for o in parts),round(time.time()-t0))
    json.dump(dict(bones={n:[list(p.H(n)),list(p.T(n)),p.par[n]] for n in p.head},gun=[list(r) for r in gm]),open('/tmp/art/out/pose.json','w'))
    bpy.ops.wm.save_as_mainfile(filepath='/tmp/art/out/dressed.blend')
def rest_eye(rest,faces):
    ids={i for g,f in faces if g=='helper-l-eye' for i in f}; c=Vector((0,0,0))
    for i in ids: c+=rest[i]
    return c/len(ids)
def gear(O,p,C,ja,tr,rest,eye,H,apex=False):
    A=O.append; dg=bpy.context.evaluated_depsgraph_get(); dg.update(); bj=BVHTree.FromObject(ja,dg); bt=BVHTree.FromObject(tr,dg)
    # torso axes: x to his left, f forward, u up
    u=(p.H('spine01')-p.H('spine04')).normalized(); x=p.H('upperarm01.L')-p.H('upperarm01.R'); x=(x-u*x.dot(u)).normalized(); f=u.cross(x)*-1
    if f.y>0: f=-f
    ch=(p.H('spine02')+p.H('spine01'))/2; 
    front=lambda a,b:(ch+x*a+u*b+f*.45,-f); back=lambda a,b:(ch+x*a+u*b-f*.45,f)
    taper=lambda a,b:a*(1-.34*max(0,(b-.02)/.10)) if b>.02 else a
    A(panel('platef',bj,front,(-.150,.150),(-.215,.135),12,14,.006,.030,C['vest'],.009,taper,9)); A(panel('plateb',bj,back,(-.150,.150),(-.215,.150),12,14,.006,.028,C['vest'],.009,taper,9))
    dg.update(); 
    def scan(*obs): return [BVHTree.FromObject(o,bpy.context.evaluated_depsgraph_get()) for o in obs]
    bf,bb=scan(O[-2],O[-1])
    for s in(-1,1):   # cummerbund and shoulder straps
        def side(a,b,s=s): ang=a; d=(x*s*math.cos(ang)+f*math.sin(ang)); return (ch+u*b+d*.42,-d)
        A(panel('cummer',bj,side,(-1.0,1.0),(-.205,-.065),14,5,.008,.014,C['vest'],.004,None,5))
        for b in(-.17,-.135,-.10): A(panel('molle',bj,side,(-.9,.9),(b-.011,b+.011),14,1,.0225,.004,C['web'],.001,None,2))
        pts=[]
        for t in range(9):
            a=math.pi*(t/8); o=ch+u*.07+x*s*.098; d=f*math.cos(a)+u*math.sin(a)*1.0; h=bj.ray_cast(o+d*.5,-d,.6); pts.append((h[0] or o+d*.14)+d*.014)
        bm=bmesh.new(); L=[bm.verts.new(q-x*.026) for q in pts]; R=[bm.verts.new(q+x*.026) for q in pts]
        for i in range(8): bm.faces.new((L[i],R[i],R[i+1],L[i+1]))
        o=link('strap',bm,C['vest']); mod(o,'SUBSURF',levels=2); mod(o,'SOLIDIFY',thickness=.016,offset=0); mod(o,'BEVEL',width=.004,segments=2); A(apply(o))
    for b in(-.045,-.012,.021,.054,.087):   # rows of webbing on the plates
        if b>-.03: A(panel('mf',bf,front,(-.125*(1 if b<.03 else .8),.125*(1 if b<.03 else .8)),(b-.011,b+.011),10,1,.0005,.0035,C['web'],.001,None,0))
        A(panel('mb',bb,back,(-.125,.125),(b-.011,b+.011),10,1,.0005,.0035,C['web'],.001,None,0))
    for a in(-.088,0,.088):   # magazines
        h=bf.ray_cast(*front(a,-.125),.6)
        if h[0]: A(pouch('mag',h[0],f*1+(x*a*1.2),(.078,.034,.145),C['pouch'],C['web'],u))
    if apex:   # six shotgun shells in loops on the chest
        h=bf.ray_cast(*front(.052,.045),.6); A(panel('shellband',bf,front,(-.005,.118),(.014,.060),8,4,.001,.006,C['web'],.0015,None,0))
        for i in range(6):
            q=bf.ray_cast(*front(.006+.0205*i,.04),.6)[0]
            if q: q=q+f*.018; A(cyl('shell',q-u*.022,q+u*.030,.0092,C['shell'],14,bevel=.0015)); A(cyl('brass',q-u*.034,q-u*.020,.0098,C['brass'],14,bevel=.001))
    h=bf.ray_cast(*front(.055,.045),.6); apex or A(pouch('admin',h[0],f,(.118,.022,.075),C['vest'],C['web'],u,.28))
    h=bf.ray_cast(*front(-.075,.055),.6); A(box('patch',(0,0,0),(.07,.004,.045),C['cloth'],.002,2)); O[-1].matrix_world=Matrix.Translation(h[0]+f*.003)@Matrix((x,f,u)).transposed().to_4x4()
    # radio on his left side with an antenna, tourniquet, pack on the back
    d=(x*.86+f*.5).normalized(); h=bj.ray_cast(ch-u*.09+d*.45,-d,.6)[0]; A(pouch('radio',h+d*.012,d,(.062,.034,.125),C['vest'],C['web'],u,.2)); c=h+d*.032
    A(box('radiobody',(0,0,0),(.054,.030,.05),C['plastic'],.004,3)); O[-1].matrix_world=Matrix.Translation(c+u*.075)@Matrix((u.cross(d),d,u)).transposed().to_4x4()
    A(tube('antenna',[c+u*.095+x*.012,c+u*.17+x*.016,c+u*.26-f*.03+x*.02,c+u*.335-f*.075+x*.022],.0036,C['plastic'],8)); A(cyl('knobr',c+u*.098-x*.008,c+u*.114-x*.008,.008,C['plastic'],14,bevel=.0015))
    h=bb.ray_cast(*back(0,-.045),.6)[0]; A(pouch('pack',h-f*.0,-f,(.245,.095,.30),C['pouch'],C['web'],u,.30,.016)); h2=h-f*.100
    A(pouch('packpocket',h2-u*.060-f*.006,-f,(.18,.035,.13),C['pouch'],C['web'],u,.3)); A(cyl('roll',h-u*.178-f*.05-x*.13,h-u*.178-f*.05+x*.13,.040,C['trouser'],24,bevel=.01,seg=3))
    for s in(-1,1): A(cyl('rollstrap',h-u*.178-f*.05+x*s*.08-x*.01,h-u*.178-f*.05+x*s*.08+x*.01,.0425,C['web'],24,bevel=.002))
    # belt, holster and dump pouch
    w=p.H('spine05')-u*.005; ring=lambda a,b:(w+Vector((math.cos(a),math.sin(a),0))*.45+Vector((0,0,b)),-Vector((math.cos(a),math.sin(a),0)))
    both=BVHTree.FromPolygons([v.co.copy() for o in(ja,tr) for v in o.data.vertices],[tuple(i+off for i in q.vertices) for o,off in((ja,0),(tr,len(ja.data.vertices))) for q in o.data.polygons])
    A(panel('belt',both,ring,(0,math.tau),(-.022,.022),48,2,.005,.008,C['web'],.0015,None,3)); A(box('buckle',(0,0,0),(.055,.014,.05),C['metal'],.004,3)); h=both.ray_cast(*ring(math.atan2(f.y,f.x),0),.6)[0]; O[-1].matrix_world=Matrix.Translation(h+f*.016)@Matrix((x,f,u)).transposed().to_4x4()
    for ang,size,m in((.55,(.085,.045,.12),'pouch'),(2.1,(.10,.055,.13),'pouch'),(-.42,(.07,.04,.10),'vest')):
        d=(x*math.cos(ang)+f*-math.sin(ang)) ; o,dd=ring(math.atan2(d.y,d.x),-.03); q=both.ray_cast(o,dd,.6)[0]
        if q: A(pouch('beltpouch',q-dd*.008,-dd,size,C[m],C['web'],Vector((0,0,1)),.4))
    kn=p.H('lowerleg01.R'); hp=p.H('upperleg01.R'); ax=(hp-kn).normalized(); d=(-x+f*.15); d=(d-ax*d.dot(ax)).normalized(); m=hp*.56+kn*.44; h=bt.ray_cast(m+d*.4,-d,.6)[0]
    R=Matrix((ax.cross(d),d,ax)).transposed().to_4x4(); A(slabbed('holster',[(-.030,.075),(.045,.075),(.050,.030),(.030,-.085),(-.018,-.085),(-.030,.0)],.036,C['plastic'],Matrix.Translation(h+d*.016)@R)); A(slabbed('pistolgrip',[(-.050,.135),(.046,.135),(.046,.07),(-.010,.07),(-.030,.10)],.026,C['metal'],Matrix.Translation(h+d*.018)@R))
    for k in(.05,-.045):
        c=m+ax*k; A(panel('legstrap',bt,lambda a,b,c=c:(c+(d*math.cos(a)+ax.cross(d)*math.sin(a))*.118+ax*b,-(d*math.cos(a)+ax.cross(d)*math.sin(a))),(0,math.tau),(-.017,.017),26,1,.009,.005,C['web'],.001,None,3,far=.115))
    for s in 'LR':   # knee pads
        k=p.H('lowerleg01.'+s); a=(p.H('upperleg01.'+s)-p.H('foot.'+s)).normalized(); fw=p.T('foot.'+s)-p.H('foot.'+s); fw=(fw-a*fw.dot(a)).normalized(); sd=a.cross(fw)
        fr=lambda q,b,k=k,fw=fw,sd=sd,a=a:(k+a*b+(fw*math.cos(q)+sd*math.sin(q))*.105,-(fw*math.cos(q)+sd*math.sin(q)))
        A(panel('kneesoft',bt,fr,(-1.05,1.05),(-.085,.095),10,10,.004,.014,C['web'],.005,None,5,far=.1)); A(panel('kneecap',bt,fr,(-.72,.72),(-.06,.075),10,10,.018,.010,C['plastic'],.006,lambda q,b:q*(1-.45*(abs(b-.005)/.075)**3),5,far=.1))
        for b in(-.066,.072): A(panel('kneestrap',bt,fr,(0,math.tau),(b-.012,b+.012),26,1,.009,.0045,C['web'],.001,None,3,far=.1))
    helmet(O,C,eye,H,apex)
def slabbed(n,pts,w,m,M):
    o=apply(slab(n,pts,w,m,.006,3,map=lambda f,u:(f,u))); o.data.transform(M@Matrix.Rotation(math.radians(90),4,'Z')); return o
def helmet(O,C,eye,H,apex=False):
    """High-cut helmet, goggles and headset, built on the unposed head and then moved with it."""
    got=[]; A=got.append; c=Vector((0,eye.y+.098,eye.z+.030)); r=Vector((.095,.118,.122))
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=56,v_segments=36,radius=1)
    for v in bm.verts:
        q=v.co; q.x*=r.x*(1+.03*q.y); q.y*=r.y; q.z*=r.z
    def low(q):
        t=q.y/r.y; return .004+.0*t if t<-.62 else (.004+.040*min(1,(t+.62)/.3) if t<.05 else .044-.090*min(1,(t-.05)/.55))
    for v in bm.verts:
        l=low(v.co)
        if v.co.z<l and v.co.z>l-.02: v.co.z=l
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z<low(v.co)-.0005],context='VERTS'); bmesh.ops.translate(bm,vec=c,verts=bm.verts)
    o=link('shell',bm,C['helmet']); smooth(o,1); mod(o,'SOLIDIFY',thickness=.009,offset=1); mod(o,'BEVEL',width=.003,segments=2,limit_method='ANGLE',angle_limit=1.0); A(apply(o))
    bv=BVHTree.FromObject(got[0],bpy.context.evaluated_depsgraph_get())
    def on(d,off=0): d=Vector(d).normalized(); h=bv.ray_cast(c+d*.4,-d,.5)[0] or c+d*.11; return h+d*off
    bm=bmesh.new(); edge=[v.co.copy() for v in got[0].data.vertices]
    rim=[]
    for i in range(44):
        a=i/44*math.tau; d=Vector((math.sin(a),-math.cos(a),0)); q=Vector((d.x*r.x,d.y*r.y,0)); q.z=low(Vector((0,q.y,0))); k=math.sqrt(max(0,1-(q.z/r.z)**2)); rim.append(c+Vector((q.x*k*1.045,q.y*k*1.04,q.z)))
    A(tube('rim',rim,.0045,C['web'],8,True))
    for s in(-1,1):
        pts=[on((s,-.50,.30),.004),on((s,-.05,.42),.005),on((s,.45,.34),.004)]; A(tube('rail',pts,.0075,C['plastic'],8)); A(tube('rail2',[q+Vector((0,0,-.016)) for q in pts],.005,C['plastic'],8))
        e=Vector((s*.086,eye.y+.104,eye.z-.022)); A(cyl('cup',e,e+Vector((s*.024,0,0)),.036,C['plastic'],26,r2=.030,bevel=.006,seg=3)); A(cyl('cupi',e-Vector((s*.008,0,0)),e+Vector((s*.004,0,0)),.039,C['web'],26,bevel=.004,seg=2)); A(tube('cupband',[e+Vector((s*.016,0,.03)),e+Vector((s*.020,.004,.060)),on((s,.1,.42),.004)],.004,C['metal'],6))
        A(tube('chin',[on((s,-.35,.16),-.006),Vector((s*.078,eye.y+.05,eye.z-.045)),Vector((s*.045,eye.y+.018,eye.z-.108)),Vector((0,eye.y+.012,eye.z-.122))],.0048,C['web'],6)); A(tube('chin2',[on((s,.55,.0),-.004),Vector((s*.076,eye.y+.110,eye.z-.065)),Vector((s*.045,eye.y+.018,eye.z-.108))],.0042,C['web'],6))
    m=Vector((.046,eye.y-.030,eye.z-.075)); e=Vector((.100,eye.y+.085,eye.z-.040)); A(tube('boom',[e,Vector((.090,eye.y+.02,eye.z-.066)),m],.0028,C['plastic'],6)); A(cyl('mic',m,m+Vector((-.016,-.005,-.002)),.0065,C['web'],12,bevel=.002))
    d=Vector((0,-1,.62)); q=on(d,.006); A(box('shroud',(0,0,0),(.046,.014,.044),C['metal'],.004,2)); n=d.normalized(); got[-1].matrix_world=Matrix.Translation(q)@Matrix((Vector((1,0,0)),n,Vector((1,0,0)).cross(n))).transposed().to_4x4()
    A(panel('velcro',bv,lambda a,b:(c+Vector((a*.4,b*.4,.35)),Vector((0,0,-1))),(-.10,.10),(-.06,.16),6,6,.001,.002,C['web'],.0008,None,0))
    b=c+Vector((0,.145,.045)); A(box('battery',b,(.075,.028,.045),C['vest'],.006,3))
    # wraparound glasses
    for name,x0,x1,z0,z1,th,mm in () if apex else (('lens',-1.12,1.12,-.027,.022,.0022,'lens'),('browbar',-1.14,1.14,.018,.0265,.005,'plastic')):
        bm=bmesh.new(); g=[]
        for j in range(3):
            row=[]
            for i in range(29):
                a=x0+(x1-x0)*i/28; z=z0+(z1-z0)*j/2; dip=.007*max(0,1-abs(a)/.16) if j==0 and name=='lens' else 0; nar=(1-.35*abs(a)**3) if name=='lens' else 1
                row.append(bm.verts.new((math.sin(a)*.081,eye.y+.046-math.cos(a)*.083,eye.z+z*nar+dip+.002)))
            g.append(row)
        for j in range(2):
            for i in range(28): bm.faces.new((g[j][i],g[j][i+1],g[j+1][i+1],g[j+1][i]))
        o=link(name,bm,C[mm]); mod(o,'SOLIDIFY',thickness=th,offset=0); A(apply(o))
    for s in() if apex else (-1,1): A(box('temple',(s*.0735,eye.y+.062,eye.z+.018),(.003,.075,.010),C['plastic'],.001,2))
    for o in got:
        o=apply(o); o.data.transform(H); O.append(o)
def boots(O,p,C,vs,faces,fuv,uvs,W,rest):
    A=O.append; rz=lambda f:sum(rest[i].z for i in f)/len(f)
    for s,sg in(('L',1),('R',-1)):
        o=mesh('boot'+s,vs,faces,fuv,uvs,W,lambda g,f:g=='helper-tights' and rz(f)<.265 and sum(rest[i].x for i in f)*sg>0); src=list(o['source'])
        G=p.G['foot.'+s]; 
        inflate(o,lambda v:.0085+.006*max(0,min(1,(rest[src[v.index]].z-.10)/.1))); mod(o,'SUBSURF',levels=2)
        o.data.materials.append(C['boot']); o=apply(o)
        floor=min(v.co.z for v in o.data.vertices)
        for v in o.data.vertices: v.co.z=max(v.co.z,.020)
        A(o)
        import itertools
        pts=[Vector((v.co.x,v.co.y)) for v in o.data.vertices if v.co.z<.055]
        from mathutils.geometry import convex_hull_2d
        hull=[pts[i] for i in convex_hull_2d(pts)]; cen=sum(hull,Vector((0,0)))/len(hull)
        def lay(name,z0,z1,g,m):
            bm=bmesh.new(); a=[bm.verts.new((*(cen+(q-cen)*(1+g)),z0)) for q in hull]; b=[bm.verts.new((*(cen+(q-cen)*(1+g)),z1)) for q in hull]; n=len(hull); bm.faces.new(a[::-1]); bm.faces.new(b)
            for i in range(n): bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i]))
            bmesh.ops.recalc_face_normals(bm,faces=bm.faces); return link(name,bm,m,.005,3,angle=50)
        A(lay('sole',0,.026,.035,C['sole'])); A(lay('welt',.024,.033,.02,C['boot']))
        # laces across the front
        an=p.H('foot.'+s); to=p.T('foot.'+s); leg=(p.H('lowerleg01.'+s)-an).normalized(); bv=BVHTree.FromObject(o,bpy.context.evaluated_depsgraph_get()); fw=Vector((to.x-an.x,to.y-an.y,0)).normalized(); sd=Vector((0,0,1)).cross(fw)
        for k in range(7):
            t=k/6; c=an+fw*(.085*(1-t)-.01*t)+Vector((0,0,1))*(-.005+.135*t)+leg*.0; d=(fw*(.35+.65*t)+Vector((0,0,1))*(1-t)*.8).normalized()
            q=[]
            for a in(-.034,0,.034):
                h=bv.ray_cast(c+sd*a+d*.3,-d,.5)[0]; q.append((h or c+d*.05)+d*.0035)
            A(tube('lace',q,.0026,C['web'],6))
if __name__=='__main__': main()
