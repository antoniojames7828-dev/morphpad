"""The harbour of Last Don, second version: an arcade street running to a clock tower, with the quay and the sea beside it.
Metres. Houses stand along x=-7 and face +x; the water begins at x=6.9; the street runs towards -y."""
from harbour import *
from mathutils import noise
X0,X1,Y0,Y1=-7.0,6.95,-40.0,7.0
def M2():
    M=mats(); 
    for k,c in dict(a=(.47,.33,.21),b=(.44,.25,.16),c=(.46,.40,.29),d=(.38,.30,.24),e=(.50,.38,.25)).items(): M['plaster#'+k]=mat('plaster#'+k,c,.9)
    M['limestone']=mat('stone#lime',(.36,.315,.245),.85); M['paint#green']=mat('shutter#g',(.055,.105,.085),.65); M['paint#brown']=mat('shutter#b',(.12,.07,.045),.65); M['paint#blue']=mat('shutter#u',(.07,.11,.15),.65)
    M['jeep']=mat('blue#jeep',(.030,.034,.034),.42,.3); M['navy']=mat('blue#navy',(.085,.098,.105),.45,.2); M['navyd']=mat('blue#navyd',(.030,.036,.040),.5,.2); M['canvas']=mat('cover#awning',(.16,.045,.035),.8); M['white2']=mat('glow#head',(1,.93,.80),.5); M['pink']=mat('glow#pink',(1,.18,.36),.5); M['mint']=mat('glow#mint',(.20,1,.62),.5); M['dial']=mat('glow#dial',(1,.86,.62),.5); M['bulb']=mat('glow#bulb',(1,.66,.32),.5); M['window']=mat('glow#window',(1,.62,.28),.5)
    return M
def put(parts,name,T): o=join(parts,name); o.data.transform(T); return o
def wall(name,w,H,holes,m,depth=.35,x=0):
    """A wall with real openings: holes are (y0,y1,z0,z1)."""
    holes=[tuple(round(v,3) for v in h) for h in holes]; w,H=round(w,3),round(H,3); ys=sorted({0,w,*[v for h in holes for v in h[:2]]}); zs=sorted({0,H,*[v for h in holes for v in h[2:]]}); bm=bmesh.new(); V={}
    def v(a,y,z): return V.setdefault((a,round(y,4),round(z,4)),None) or V.__setitem__((a,round(y,4),round(z,4)),bm.verts.new((a,y,z))) or V[(a,round(y,4),round(z,4))]
    for i in range(len(ys)-1):
        for j in range(len(zs)-1):
            y,z=(ys[i]+ys[i+1])/2,(zs[j]+zs[j+1])/2
            if any(h[0]<y<h[1] and h[2]<z<h[3] for h in holes): continue
            bm.faces.new((v(x,ys[i],zs[j]),v(x,ys[i+1],zs[j]),v(x,ys[i+1],zs[j+1]),v(x,ys[i],zs[j+1])))
    for a,b,c,d in holes:
        q=[(a,c),(b,c),(b,d),(a,d)]
        for k in range(4): p,r=q[k],q[(k+1)%4]; bm.faces.new([bm.verts.new(t) for t in((x,*p),(x-depth,*p),(x-depth,*r),(x,*r))])
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); me.materials.append(m); return o
def window(P,y,z,w,h,M,rng,near,paint,lit=None,x=0):
    lit=rng.random()<.34 if lit is None else lit; P.append(box('pane',(x-.20,y,z+h/2),(.02,w,h),M['window'] if lit else M['glassd']))
    for a,b,ww,hh in((0,0,.05,h),(0,h*.16,w,.045),(-w/2+.03,0,.06,h),(w/2-.03,0,.06,h),(0,h/2-.03,w,.06)): P.append(box('mun',(x-.18,y+a,z+h/2+b),(.04,ww,hh),M['wood']))
    P.append(box('sill',(x+.05,y,z-.05),(.20,w+.26,.09),M['limestone'],.014 if near else 0,2)); P.append(box('lintel',(x+.03,y,z+h+.09),(.09,w+.24,.18),M['limestone'],.012 if near else 0,1))
    for s in(-1,1): P.append(box('jambw',(x+.02,y+s*(w/2+.06),z+h/2),(.07,.12,h),M['limestone'],.01 if near else 0,1))
    for s in(-1,1):
        ang=rng.choice((3,6,12,30)) if near else rng.choice((4,10)); R=Matrix.Translation((x+.07,y+s*(w/2+.02),z))@Matrix.Rotation(math.radians(-s*ang),4,'Z')@(Matrix.Identity(4) if s>0 else Matrix.Scale(-1,4,(0,1,0)))
        sh=[box('sf',(0,a,h/2),(.045,.055,h),paint) for a in(.03,w/2-.03)]+[box('sf',(0,w/4,b),(.045,w/2,.06),paint) for b in(.03,h/2,h-.03)]
        sh+=[box('sl',(0,w/4,.085+i*.06),(.012,w/2-.1,.06),paint,0,1,rot=Matrix.Rotation(.65,3,'Y')) for i in range(int((h-.14)/.06))] if near else [box('sl',(0,w/4,h/2),(.02,w/2-.08,h-.1),paint)]
        j=join(sh,'shutterleaf'); j.data.transform(R); 
        if s<0: j.data.flip_normals()
        P.append(j)
def balcony(P,y,z,w,M,near,x=0):
    P.append(box('bslab',(x+.42,y,z-.07),(.9,w,.14),M['limestone'],.02,2)); 
    for s in(-.36,.36): P.append(slab('corbel',[(0,-.10),(.6,-.10),(.5,-.2),(.12,-.42),(0,-.46)],.16,M['limestone'],.015,1,map=lambda f,u:(f,u))); q=P.pop(); q=apply(q); q.data.transform(Matrix.Translation((x,y+s*w,z))@Matrix.Rotation(math.radians(-90),4,'Z')); P.append(q)
    P.append(box('rail',(x+.84,y,z+.95),(.04,w,.035),M['steel'])); P.append(box('rail',(x+.84,y,z+.08),(.03,w,.025),M['steel']))
    for s in(-1,1): P.append(box('rail',(x+.42,y+s*w/2,z+.95),(.86,.035,.035),M['steel']))
    n=int(w/(.12 if near else .24))
    for i in range(n+1): P.append(cyl('bar',(x+.84,y-w/2+w*i/n,z),(x+.84,y-w/2+w*i/n,z+.95),.009,M['steel'],5 if near else 4))
    for s in(-1,1):
        for i in range(1,5 if near else 3): a=i/(5 if near else 3); P.append(cyl('bar',(x+.84*a,y+s*w/2,z),(x+.84*a,y+s*w/2,z+.95),.009,M['steel'],4))
def roof(P,w,H,M,near,x=0):
    P.append(box('cornice',(x+.12,w/2,H),(.42,w+.12,.18),M['limestone'],.03,2)); P.append(box('cornice',(x+.05,w/2,H-.2),(.22,w+.04,.14),M['limestone'],.02,1))
    if not near:
        P.append(box('tiles',(x-.95,w/2,H+.50),(2.9,w+.1,.10),M['roof'],0,1,rot=Matrix.Rotation(math.radians(20),3,'Y'))); return
    bm=bmesh.new(); n=int(w/.19)
    for i in range(n):
        y=(i+.5)*w/n
        for row in range(5):
            xx=x+.42-row*.33; z=H+.11+row*.125; a=[[bm.verts.new((xx+dx,y+math.cos(t*math.pi/4)*.09*(1-.12*e),z+dz+math.sin(t*math.pi/4)*.075*(1-.12*e))) for t in range(5)] for e,(dx,dz) in enumerate(((0,0),(-.40,.172)))]
            for t in range(4): bm.faces.new((a[0][t],a[0][t+1],a[1][t+1],a[1][t]))
    P.append(link('tiles',bm,M['roof'])); P.append(box('under',(x-.5,w/2,H+.27),(1.9,w,.04),M['roof'],0,1,rot=Matrix.Rotation(math.radians(20.5),3,'Y'))); P.append(cyl('gutter',(x+.48,0,H+.06),(x+.48,w,H+.06),.06,M['steel'],8))
def base(P,a,b,M,rng,near,x=0,rows=2):
    n=max(1,round((b-a)/.8))
    for r in range(rows):
        c=[a]+sorted(a+(b-a)*(i+.5*(r%2)+rng.uniform(-.08,.08))/n for i in range(1,n))+[b]
        for l,h in zip(c,c[1:]):
            if h-l>.06: P.append(box('ashlar',(x+.03+rng.uniform(0,.014),(l+h)/2,.20+r*.40),(.09,h-l-.012,.388),M['limestone'],.014 if near else 0,2))
def house(M,w,H,paint,colour,seed,near,T,name,shop=None,floors=None,cols=None):
    """A narrow town house, front on x=0 from y=0 to w."""
    rng=random.Random(seed); P=[]; floors=floors or round(H/3.1); cols=cols or max(1,round(w/2.3)); fh=H/floors; holes=[]; wins=[]; door=rng.randrange(cols)
    for f in range(floors):
        for c in range(cols):
            y=w*(c+.5)/cols; ww,hh=(1.0,1.55) if f else (1.0,1.5); z=f*fh+(.95 if f else 1.1); tall=f and rng.random()<.34
            if f==0 and c==door: holes.append((y-.6,y+.6,0,2.35)); P.append(box('door2',(-.22,y,1.17),(.06,1.2,2.35),paint)); [P.append(box('panel2',(-.18,y,zz),(.03,.85,.72),paint,.012 if near else 0,1)) for zz in(.55,1.5)]; [P.append(box('jamb',(.03,y+s*.72,1.2),(.10,.22,2.4),M['limestone'],.014 if near else 0,1)) for s in(-1,1)]; P.append(box('jamb',(.04,y,2.5),(.12,1.7,.26),M['limestone'],.014 if near else 0,1)); continue
            if f==0 and shop and abs(c-door)>=1: holes.append((y-1.0,y+1.0,.55,2.5)); P.append(box('pane',(-.2,y,1.5),(.02,2.0,1.95),M['window'])); [P.append(box('mun',(-.17,y+a,1.5),(.05,.06,1.95),M['wood'])) for a in(-.95,-.3,.3,.95)]; P.append(box('awning',(.62,y,2.72),(1.35,2.5,.03),M['canvas'],0,1,rot=Matrix.Rotation(math.radians(22),3,'Y'))); P.append(box('valance',(1.24,y,2.38),(.02,2.5,.20),M['canvas'])); continue
            if tall: z-=.55; hh+=.55; balcony(P,y,z-.02,1.9,M,near)
            holes.append((y-ww/2,y+ww/2,z,z+hh)); wins.append((y,z,ww,hh))
    P.append(wall('wallp',w,H,holes,M['plaster#'+colour])); 
    for y,z,ww,hh in wins: window(P,y,z,ww,hh,M,rng,near,paint)
    ys=[0]+[v for h in sorted(holes) if h[2]==0 for v in h[:2]]+[w]
    for a,b in zip(ys[::2],ys[1::2]): base(P,a,b,M,rng,near)
    P.append(box('band',(.04,w/2,fh+.28),(.10,w,.14),M['limestone'],.015,1)); roof(P,w,H,M,near)
    for y in(.1,w-.1):
        for i in range(int(H/.55)): P.append(box('quoin',(.02,y+(.06 if y<1 else -.06)*(i%2),.3+i*.55),(.07,.30+.12*(i%2),.50),M['limestone'],.012 if near else 0,1))
    if near or rng.random()<.5: yy=w-.35; P.append(tube('pipe',[(.48,yy,H),(.42,yy,H-.3),(.12,yy,H-.7),(.11,yy,1.2),(.12,yy,.2)],.042,M['rust'],6))
    P.append(box('side',(-3,.0,H/2),(6,.02,H),M['plaster#'+colour])); P.append(box('side',(-3,w,H/2),(6,.02,H),M['plaster#'+colour])); return put(P,name,T)
def arcade(M,T,bays=5,bw=3.1,H=9.6):
    """The palazzo: a deep stone portico with round arches, lanterns inside, and two floors above."""
    rng=random.Random(5); P=[]; w=bays*bw; r=1.12; spring=2.25; G=4.15; D=2.7; bm=bmesh.new()
    # front with arches, as one outline per bay
    for k in range(bays):
        y0=k*bw; c=y0+bw/2; arc=[(c-r*math.cos(a*math.pi/16),spring+r*math.sin(a*math.pi/16)) for a in range(17)]; left=[(y0,0),(c-r,0)]; n=len(arc)
        for x,flip in((0,False),(-.62,True)):
            f=lambda q:[bm.verts.new((x,*p)) for p in(q[::-1] if flip else q)]
            bm.faces.new(f([(y0,0),(c-r,0),(c-r,spring),(y0,spring)])); bm.faces.new(f([(c+r,0),(y0+bw,0),(y0+bw,spring),(c+r,spring)]))
            for i in range(16):
                a,b=arc[i],arc[i+1]; ta=(y0+bw*i/16,G); tb=(y0+bw*(i+1)/16,G); pa=(y0,spring) if i==0 else None
                bm.faces.new(f([a,b,tb,ta]))
            bm.faces.new(f([(y0,spring),arc[0],(y0,G)])); bm.faces.new(f([arc[-1],(y0+bw,spring),(y0+bw,G)]))
        ring=[(c-r,0)]+arc+[(c+r,0)]
        for a,b in zip(ring,ring[1:]): bm.faces.new([bm.verts.new(q) for q in((0,*a),(-.62,*a),(-.62,*b),(0,*b))])
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0005); o=link('arcwall',bm,M['limestone'],smooth=False); P.append(o)
    for k in range(bays):
        c=k*bw+bw/2
        for i in range(13): a=math.pi*(i+.5)/13; P.append(box('voussoir',(.045+(.03 if i==6 else 0),c-math.cos(a)*(r+.19),spring+math.sin(a)*(r+.19)),(.12,.38+(.08 if i==6 else 0),math.pi*(r+.19)/13-.012),M['limestone'],.016,1,rot=Matrix.Rotation(math.pi-a,3,'X')))
    for k in range(bays+1):   # piers with blocks, a foot and a capital
        y=k*bw
        for i in range(5): d=rng.uniform(0,.02); P.append(box('pier',(.04+d,y,.42+i*.44),(.14,.74-.03*(i%2),.428),M['limestone'],.018,1))
        P.append(box('pierfoot',(.07,y,.10),(.24,.90,.20),M['limestone'],.02,2)); P.append(box('capital',(.08,y,spring+.06),(.22,.92,.16),M['limestone'],.025,2)); P.append(box('capital',(.06,y,spring-.06),(.16,.84,.08),M['limestone'],.02,2))
    P.append(box('porchback',(-D,w/2,G/2),(.1,w,G),M['plaster#d'])); P.append(box('porchtop',(-D/2-.3,w/2,G),(D-.5,w,.10),M['plaster#c']))
    for k in range(bays):
        c=k*bw+bw/2
        if k%2==0: P.append(box('door2',(-D+.07,c,1.3),(.08,1.3,2.6),M['paint#green'],.01,1)); [P.append(box('panel2',(-D+.12,c+a,zz),(.03,.48,.95),M['paint#green'],.014,1)) for a in(-.31,.31) for zz in(.66,1.85)]; P.append(box('jamb',(-D+.07,c,2.72),(.14,1.75,.24),M['limestone'],.014,1)); [P.append(box('jamb',(-D+.07,c+s*.76,1.3),(.14,.22,2.6),M['limestone'],.014,1)) for s in(-1,1)]
        else: P.append(box('pane',(-D+.06,c,1.75),(.02,1.3,1.5),M['window'])); [P.append(box('mun',(-D+.08,c+a,1.75+b),(.05,ww,hh),M['wood'])) for a,b,ww,hh in((0,0,.05,1.5),(0,.2,1.3,.05),(-.63,0,.07,1.5),(.63,0,.07,1.5),(0,.73,1.3,.07))]; P.append(box('sill',(-D+.12,c,.95),(.2,1.55,.1),M['limestone'],.014,1))
        P.append(tube('rib',[(-.62,k*bw+.02,G-.9),(-1.3,k*bw+.02,G-.35),(-D+.05,k*bw+.02,G-.9)],.07,M['limestone'],6))
    P.append(box('porchend',(-D/2-.3,0,G/2),(D,.06,G),M['plaster#d'])); P.append(box('porchend',(-D/2-.3,w,G/2),(D,.06,G),M['plaster#d'])); P.append(box('string',(.08,w/2,G+.05),(.26,w+.1,.20),M['limestone'],.03,2))
    holes=[];wins=[]
    for f in range(2):
        for k in range(bays): c=k*bw+bw/2; z=(.25 if f==0 else 3.15); hh=2.15 if f==0 else 1.5; holes.append((c-.55,c+.55,z,z+hh)); wins.append((c,z,1.1,hh,f==0 and k%2==1))
    U=[wall('wallp',w,H-G,holes,M['plaster#a'])]; 
    for c,z,ww,hh,b in wins: window(U,c,z,ww,hh,M,rng,True,M['paint#green']); b and balcony(U,c,z-.02,2.1,M,True)
    roof(U,w,H-G,M,True); U.append(box('band',(.04,w/2,2.85),(.10,w,.16),M['limestone'],.015,1))
    for y in(.14,w-.14):
        for i in range(int((H-G)/.5)): U.append(box('quoin',(.02,y,.28+i*.5),(.08,.34+.14*(i%2),.47),M['limestone'],.012,1))
    u=join(U,'upper'); u.data.transform(Matrix.Translation((0,0,G))); P.append(u); P.append(box('side',(-3,0,H/2),(6,.02,H),M['plaster#a'])); return put(P,'arcade',T)
def lantern(P,x,y,z,n,M,s=1):
    """A wrought-iron wall lantern; returns where its light is."""
    n=Vector(n); b=Vector((x,y,z)); e=b+n*.62*s; P.append(tube('warm',[b+Vector((0,0,.05)),b+n*.3*s+Vector((0,0,.20)),e+Vector((0,0,.13))],.013*s,M['steel'],6)); P.append(tube('warm',[b+Vector((0,0,-.28)),b+n*.16*s+Vector((0,0,-.1)),b+n*.34*s+Vector((0,0,.15))],.010*s,M['steel'],5)); P.append(box('wplate',b+n*.01,(.05,.10,.44),M['steel'],.008,1))
    c=e-Vector((0,0,.16)); P.append(cyl('lcap',c+Vector((0,0,.14)),c+Vector((0,0,.28)),.17*s,M['steel'],6,r2=.03)); P.append(cyl('lbase',c-Vector((0,0,.20)),c-Vector((0,0,.15)),.085*s,M['steel'],6)); 
    for i in range(6): a=i*math.pi/3; P.append(cyl('lbar',c+Vector((math.cos(a)*.085,math.sin(a)*.085,-.16)),c+Vector((math.cos(a)*.145,math.sin(a)*.145,.14)),.007,M['steel'],4))
    P.append(cyl('lglass',c-Vector((0,0,.13)),c+Vector((0,0,.11)),.05*s,M['bulb'],8,r2=.07*s)); return tuple(c)
def tower(M,T):
    P=[]; w=4.4; H=17.5; A=P.append; A(box('shaft',(0,0,H/2),(w,w,H),M['plaster#c']))
    for i in range(int(H/.62)):
        for sx in(-1,1):
            for sy in(-1,1): A(box('quoin',(sx*(w/2-.20+.04),sy*(w/2-.20+.04),.3+i*.62),(.48+.16*(i%2),.64-.16*(i%2),.58),M['limestone']))
    for z in(6.2,11.4,17.5): A(box('string',(0,0,z),(w+.55,w+.55,.26),M['limestone'],.04,1)); A(box('string',(0,0,z-.24),(w+.3,w+.3,.2),M['limestone'],.03,1))
    for a in range(4):   # dials on all sides
        R=Matrix.Rotation(a*math.pi/2,4,'Z'); d=[cyl('dial',(w/2+.02,0,14.4),(w/2+.07,0,14.4),1.22,M['dial'],40),]; d.append(tube('dialrim',[(w/2+.08,1.3*math.cos(t*math.pi/10),14.4+1.3*math.sin(t*math.pi/10)) for t in range(20)],.11,M['limestone'],8,True))
        for h in range(12): t=h*math.pi/6; d.append(box('tick',(w/2+.09,math.sin(t)*1.02,14.4+math.cos(t)*1.02),(.03,.07,.20 if h%3 else .30),M['rubber'],0,1,rot=Matrix.Rotation(-t,3,'X')))
        for t,l,ww in((1.02,.62,.10),(-.9,.92,.07)): d.append(box('hand',(w/2+.11,math.sin(t)*l/2,14.4+math.cos(t)*l/2),(.03,ww,l),M['rubber'],0,1,rot=Matrix.Rotation(-t,3,'X')))
        d.append(box('slit',(w/2+.01,0,8.9),(.04,.5,1.5),M['glassd'])); d.append(box('jamb',(w/2+.03,0,8.05),(.12,.9,.14),M['limestone'])); q=join(d,'face'); q.data.transform(R); A(q)
    B_=H+.1; bh=4.2   # belfry
    for sx in(-1,1):
        for sy in(-1,1): A(box('bpier',(sx*1.62,sy*1.62,B_+bh/2),(.85,.85,bh),M['limestone'],.03,1))
    for a in range(4):
        q=[slab('barch',[(-1.3,bh-.0),(-1.3,bh-1.75)]+[(-1.2*math.cos(t*math.pi/12),bh-1.75+1.2*math.sin(t*math.pi/12)) for t in range(13)]+[(1.3,bh-1.75),(1.3,bh)],.5,M['limestone'],0,1,x=1.72)]; q=join(q,'ba'); q.data.transform(Matrix.Rotation(a*math.pi/2,4,'Z')@Matrix.Translation((0,0,B_))); A(q)
    bm=bmesh.new(); prof=[(.18,.55),(.62,.5),(.72,.15),(.85,-.25),(1.02,-.5),(0,-.46)]; A(cyl('bell',(0,0,B_+1.4),(0,0,B_+2.5),.68,M['rust'],20,r2=.36,bevel=.08,seg=2)); A(box('string',(0,0,B_+bh+.1),(4.9,4.9,.28),M['limestone'],.05,2)); bm.free()
    bm=bmesh.new(); n=28; rr=[]   # the dome
    for k in range(9): a=k/8*math.pi/2; rr.append([bm.verts.new((2.05*math.cos(a)**.8*math.cos(t*math.tau/n),2.05*math.cos(a)**.8*math.sin(t*math.tau/n),B_+bh+.5+2.3*math.sin(a))) for t in range(n)] if k<8 else [bm.verts.new((0,0,B_+bh+2.85))])
    for a,b in zip(rr,rr[1:]):
        for i in range(n): j=(i+1)%n; bm.faces.new((a[i],a[j],b[j],b[i]) if len(b)>1 else (a[i],a[j],b[0]))
    A(link('dome',bm,M['roof'])); A(cyl('drum',(0,0,B_+bh+.2),(0,0,B_+bh+.55),2.15,M['limestone'],28)); A(cyl('lanternt',(0,0,B_+bh+2.7),(0,0,B_+bh+3.7),.42,M['limestone'],12)); A(cyl('cap',(0,0,B_+bh+3.7),(0,0,B_+bh+4.5),.5,M['roof'],12,r2=.03)); A(cyl('rod',(0,0,B_+bh+4.4),(0,0,B_+bh+5.5),.035,M['steel'],5)); return put(P,'tower',T)
def jeep(M,T,name):
    """A square off-roader of our own design."""
    P=[]; A=P.append; J=M['jeep']; F=lambda f,u:(f,u); w=1.72
    def prof(n,pts,ww,m,b=.03,x=0): o=apply(slab(n,pts,ww,m,b,3,x=x,map=lambda f,u:(-f,u))); return o
    A(prof('lower',[(-2.05,.62),(2.02,.62),(2.06,.80),(2.02,1.13),(.72,1.20),(.70,1.22),(-2.05,1.22)],w,J,.05)); A(prof('cabinb',[(-2.03,1.2),(.62,1.2),(.28,1.84),(.20,1.88),(-1.98,1.90),(-2.03,1.84)],w-.10,J,.05))
    for s in(-1,1):   # glass, doors, arches, lamps
        for pts in([(-.02,1.30),(.50,1.30),(.24,1.76),(-.02,1.78)],[(-1.0,1.30),(-.10,1.30),(-.10,1.78),(-1.0,1.79)],[(-1.92,1.32),(-1.12,1.32),(-1.12,1.79),(-1.92,1.79)]): A(prof('glassj',pts,.012,M['glassd'],.0,x=s*(w/2-.046)))
        for f in(.58,-.06,-1.05): A(box('seam',(s*(w/2+.001),-f,.98),(.006,.012,.55),M['rubber']))
        for f in(-.18,-1.14): A(box('handle',(s*(w/2+.012),-f,1.10),(.02,.14,.025),M['rubber'],.005,1))
        for f in(1.32,-1.36):
            A(cyl('tyre',(s*.64,-f,.40),(s*.90,-f,.40),.40,M['rubber'],26,bevel=.05,seg=2)); A(cyl('rim',(s*.86,-f,.40),(s*.912,-f,.40),.225,M['steel'],18,bevel=.02)); [A(box('spoke',(s*.918,-f+math.cos(a)*.11,.40+math.sin(a)*.11),(.02,.05,.05),M['rubber'])) for a in(0,1.05,2.1,3.14,4.19,5.24)]
            for i in range(24): a=i*math.tau/24; A(box('tread',(s*.77,-f+math.cos(a)*.402,.40+math.sin(a)*.402),(.25,.045,.028),M['rubber'],0,1,rot=Matrix.Rotation(a+math.pi/2,3,'X')))
            arc=[(f+.56*math.cos(t*math.pi/8),.40+.56*math.sin(t*math.pi/8)) for t in range(9)]; A(prof('fender',arc+[(f-.47,.40)]+[(f-.47*math.cos(t*math.pi/8),.40+.47*math.sin(t*math.pi/8)) for t in range(1,9)],.20,M['rubber'],.012,x=s*(w/2)))
        A(cyl('lampr',(s*.62,-2.03,.96),(s*.62,-2.085,.96),.125,M['steel'],20,bevel=.008)); A(cyl('head',(s*.62,-2.08,.96),(s*.62,-2.095,.96),.10,M['white2'],18)); A(box('turn',(s*.62,-2.06,.76),(.16,.03,.05),M['bulb'])); A(box('tail',(s*.74,2.06,1.0),(.10,.03,.20),M['red'])); A(box('mirror',(s*(w/2+.10),-.52,1.38),(.16,.09,.16),M['rubber'],.02,2)); A(tube('step',[(s*.90,-.75,.50),(s*.93,0,.46),(s*.90,.75,.50)],.035,M['steel'],6))
    A(box('wind',(0,-.475,1.545),(1.44,.012,.52),M['glassd'],0,1,rot=Matrix.Rotation(math.radians(-28),3,'X'))); [A(box('grille',(0+i*.085,-2.055,.95),(.04,.03,.24),M['rubber'])) for i in range(-5,6)]
    A(box('bumper',(0,-2.16,.60),(1.70,.16,.20),M['rubber'],.03,2)); A(box('bumper',(0,2.14,.62),(1.66,.14,.18),M['rubber'],.03,2)); [A(tube('bull',[(s*.42,-2.20,.66),(s*.42,-2.26,1.02),(s*.36,-2.25,1.10),(0,-2.25,1.12)],.028,M['steel'],6)) for s in(-1,1)]; A(box('winch',(0,-2.24,.64),(.50,.14,.14),M['steel'],.02,1))
    A(cyl('spare',(0,2.10,1.18),(0,2.33,1.18),.39,M['rubber'],24,bevel=.05,seg=2)); A(cyl('sparerim',(0,2.32,1.18),(0,2.35,1.18),.21,M['steel'],16))
    for s in(-1,1): A(box('rack',(s*.66,.72,2.03),(.035,2.3,.035),M['steel'])); [A(box('rackf',(s*.66,y,1.97),(.03,.03,.14),M['steel'])) for y in(-.35,.7,1.75)]
    [A(box('rackc',(0,-.42+i*.33,2.03),(1.34,.03,.025),M['steel'])) for i in range(8)]; A(box('case',(-.25,.5,2.16),(.55,.9,.24),M['cover'],.03,2)); A(cyl('can',(.4,1.2,2.06),(.4,1.2,2.42),.13,M['rust'],12,bevel=.02)); A(box('wiper',(.2,-.50,1.44),(.5,.01,.015),M['rubber'],0,1,rot=Matrix.Rotation(.3,3,'Y'))); A(box('snork',(.84,-.62,1.55),(.07,.08,.72),M['rubber'],.02,1)); A(box('under',(0,0,.52),(1.2,3.7,.22),M['rubber'])); return put(P,name,T)
def patrol(M,T):
    """A grey patrol boat: sharp bow, wheelhouse screen, radar arch, two outboards. Bow towards -y."""
    P=[]; A=P.append; L=8.6; n=26; bm=bmesh.new(); st=[]
    def sec(t):   # t: stern 0 to bow 1
        y=L/2-L*t; b=1.34*(1-max(0,(t-.45)/.55)**2.3)+.0; top=.98+.38*t**2; ch=.34+.62*max(0,t-.35)**1.7; keel=-.46+1.28*max(0,t-.62)**1.9*2.3
        return y,max(.015,b),top,min(ch,top-.06),min(keel,ch-.02)
    for i in range(n+1):
        t=i/n; y,b,top,ch,ke=sec(t); rk=-.55*t**3; st.append([bm.verts.new((s*w,y+rk*f,z)) for s,w,z,f in((-1,b,top,1),(-1,b*.985,(top+ch)/2+.06,.75),(-1,b*.80,ch,.45),(-1,b*.74,ch-.03,.42),(0,0,ke,0),(1,b*.74,ch-.03,.42),(1,b*.80,ch,.45),(1,b*.985,(top+ch)/2+.06,.75),(1,b,top,1))])
    for a,b in zip(st,st[1:]): [bm.faces.new((a[k],a[k+1],b[k+1],b[k])) for k in range(8)]
    bm.faces.new(st[0]); A(link('hull',bm,M['navyd'],angle=30)); dk=bmesh.new(); dr=[]
    for i in range(n+1): t=i/n; y,b,top,_,_=sec(t); rk=-.55*t**3; z=top-.05 if t>.60 else top-.42; dr.append([dk.verts.new((s*b*.97,y+rk,z)) for s in(-1,1)])
    for a,b in zip(dr,dr[1:]): dk.faces.new((a[0],a[1],b[1],b[0]))
    A(link('deck',dk,M['navy'],smooth=False)); rails=[[(s*sec(i/n)[1],sec(i/n)[0]-.55*(i/n)**3,sec(i/n)[2]) for i in range(0,n+1)] for s in(-1,1)]
    for r in rails: A(tube('gunwale',r[::2],.055,M['rubber'],8)); A(tube('rubstrake',[(x*1.0,y,z-.20) for x,y,z in r[:22:3]],.03,M['rubber'],6)); rr=[(x*.93,y,z+.42) for x,y,z in r[13::3]]; A(tube('bowrail',rr,.018,M['steel'],6)); [A(cyl('stan',(x*.95,y,z),(x*.93,y,z+.42),.013,M['steel'],5)) for x,y,z in r[13::3]]
    A(slabx('fore',[(-1.02,1.02),(-2.55,1.16),(-2.9,1.22),(-1.7,1.50),(-1.02,1.60)],1.7,M['navy'],.08)); A(slabx('dash',[(-1.05,.55),(-1.05,1.62),(-.55,1.62),(-.35,1.2),(-.35,.55)],1.9,M['navyd'],.05))
    wy=-1.35;  # raked screen in five panes
    pts=[(-.98,-.30),(-.90,-.95),(-.42,-1.42),(.42,-1.42),(.90,-.95),(.98,-.30)]
    for (x0,y0),(x1,y1) in zip(pts,pts[1:]):
        q=[Vector((x0,y0,1.60)),Vector((x1,y1,1.60)),Vector((x1*.86,y1+.52,2.22)),Vector((x0*.86,y0+.52 if abs(y0)>.5 else y0+.15,2.22))]; 
        if abs(y1)<.5: q[2]=Vector((x1*.86,y1+.15,2.22))
        bm=bmesh.new(); bm.faces.new([bm.verts.new(p) for p in q]); A(link('glassb',bm,M['glassd'],smooth=False)); [A(tube('frame',[q[i],(q[i]+q[j])/2,q[j]],.028,M['navyd'],6)) for i,j in((0,1),(1,2),(2,3),(3,0))]
    for s in(-1,1): A(tube('arch',[(s*1.02,1.55,.95),(s*1.0,1.75,1.9),(s*.86,1.55,2.62),(s*.45,1.45,2.78),(0,1.45,2.80)],.05,M['navyd'],8)); A(tube('arch',[(s*1.02,2.25,.95),(s*1.0,2.2,1.8),(s*.86,1.75,2.58)],.04,M['navyd'],8)); A(box('seat',(s*.45,.35,1.05),(.56,.55,.75),M['rubber'],.06,3)); A(box('seatb',(s*.45,.62,1.62),(.54,.14,.72),M['rubber'],.06,3)); A(box('motor',(s*.42,4.55,1.05),(.46,.62,.62),M['rubber'],.10,3)); A(box('motorl',(s*.42,4.62,.45),(.16,.34,.9),M['navyd'],.04,2)); A(cyl('fender2',(s*1.36,1.2,.28),(s*1.36,1.2,.82),.12,M['rubber'],12,bevel=.05,seg=2)); A(cyl('fender2',(s*1.30,-1.6,.34),(s*1.30,-1.6,.88),.12,M['rubber'],12,bevel=.05,seg=2))
    A(cyl('radar',(0,1.45,2.84),(0,1.45,3.04),.30,M['white'],20,bevel=.05,seg=2)); A(cyl('beacon',(.5,1.45,2.80),(.5,1.45,2.94),.05,M['white2'],10)); A(tube('whip',[(-.7,1.5,2.6),(-.72,1.6,3.6),(-.70,1.8,4.7)],.009,M['rubber'],5)); A(box('hatch',(0,-2.3,1.30),(.62,.55,.06),M['navyd'],.02,2)); A(cyl('cleat',(-.12,-3.5,1.34),(.12,-3.5,1.34),.03,M['steel'],8)); A(box('locker',(0,3.1,.86),(1.9,.7,.5),M['navy'],.05,2)); return put(P,'boat1',T)
def slabx(n,pts,w,m,b): return apply(slab(n,pts,w,m,b,3,map=lambda f,u:(f,u)))
def strings(o,M,a,b,sag,n,L):
    """A string of bulbs between two points."""
    a,b=Vector(a),Vector(b); f=lambda t:a.lerp(b,t)-Vector((0,0,sag*4*t*(1-t))); o.append(tube('cable',[f(i/8) for i in range(9)],.008,M['rubber'],4))
    for i in range(n): p=f((i+.5)/n); o.append(cyl('socket',p,p-Vector((0,0,.05)),.014,M['rubber'],5)); bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=1,radius=.036); bmesh.ops.translate(bm,vec=p-Vector((0,0,.078)),verts=bm.verts); o.append(link('bulbs',bm,M['bulb'])); L.append(tuple(p-Vector((0,0,.08))))
def build():
    M=M2(); o=[]; A=o.append; at=lambda x,y,r=0:Matrix.Translation((x,y,0))@Matrix.Rotation(math.radians(r),4,'Z'); lights=dict(lamp=[],lantern=[],bulb=[],head=[],neon=[])
    A(grid('ground',X0-3.0,6.05,-14,Y1+3,2,3,M['ground'])); A(grid('groundF',X0-3.0,6.05,Y0-6,-14,2,3,M['ground']))
    for i in range(36): A(box('copestone',(6.50,Y1+1-(i+.5)*1.35,-.25),(.92,1.338,.56),M['quay'],.035,3))
    A(box('quaywall',(6.60,-17,-2.0),(.66,50,3.0),M['stone'])); [A(box('fender',(7.0,y,-.95),(.14,.28,1.6),M['rubber'],.03,2)) for y in(-9.3,-4,1.5,5.2,-14,-19)]
    A(arcade(M,at(X0,-8.9)))                                            # y -8.9 .. 6.6
    spec=[(5.2,10.8,'paint#brown','b',11,1,'cafe'),(4.4,8.6,'paint#green','c',12,0,None),(5.6,12.2,'paint#blue','e',13,0,'shop'),(4.6,9.4,'paint#brown','d',14,0,None),(5.4,11.0,'paint#green','a',15,0,None)]; y=-8.95
    for w,H,pt,c,s,nr,shop in spec: y-=w; A(house(M,w,H,M[pt],c,s,bool(nr),at(X0,y),'houseN' if nr else 'houseF',shop))
    # the far end of the street: houses across, and the tower standing before them
    x=-7.5
    for w,H,pt,c,s in((5.0,9.2,'paint#green','c',21),(4.6,11.6,'paint#brown','a',22),(5.2,8.8,'paint#blue','d',23)): A(house(M,w,H,M[pt],c,s,False,at(x,-36.6,90)@Matrix.Translation((0,-w,0)),'houseF')); x+=w
    A(tower(M,at(1.9,-31.5)))
    Y=Y1; A(box('endw',(-3.6,Y+.3,2.9),(7.4,.6,5.8),M['plaster#c'])); rng=random.Random(3); P=[]; base(P,0,7.3,M,rng,True,0,3); e=put(P,'endbase',at(0,Y-.0,-90)@Matrix.Translation((0,0,0))); e.data.transform(Matrix.Translation((-7.2,0,0))); A(e); A(box('sidec',(-3.6,Y-.02,5.8),(7.6,.5,.16),M['limestone'],.03,2))
    A(box('quaywall',(3.1,Y+.28,.50),(6.1,.44,1.0),M['quay'],.02,1)); [A(box('copestone',(.55+i*1.02,Y+.28,1.06),(1.01,.58,.16),M['quay'],.03,2)) for i in range(6)]
    for xx in(-5.2,-2.2): A(box('wind',(xx,Y-.005,2.6),(.95,.04,1.35),M['glassd'])); A(box('wsill',(xx,Y-.06,1.88),(1.2,.2,.1),M['limestone'],.014,2)); [A(cyl('ibar',(xx-.4+k*.2,Y-.07,1.9),(xx-.4+k*.2,Y-.07,3.3),.011,M['rust'],6)) for k in range(5)]; [A(box('lintel',(xx,Y-.03,zz),(1.2,.09,.16),M['limestone'],.012,1)) for zz in(3.36,)]
    A(jeep(M,at(-3.1,-13.4,187),'jeep')); A(jeep(M,at(.9,-16.6,172),'jeep2')); A(patrol(M,Matrix.Translation((8.75,-4.6,-.80)))); boat(o,M,(9.7,5.6,-.70),186); o[-1].name='boat2'
    crate(o,(-5.6,5.4,0),(1.2,1.0,1.0),8,M); crate(o,(-5.65,5.42,1.02),(.95,.8,.72),-11,M); crate(o,(-4.3,6.2,0),(1.05,.9,.85),22,M); crate(o,(1.9,-.9,0),(1.25,1.0,.95),-17,M); crate(o,(2.35,-1.95,0),(.9,.9,.72),12,M); crate(o,(-2.6,-7.6,0),(1.3,1.0,.95),31,M); crate(o,(3.6,-9.4,0),(1.2,1.0,1.0),-8,M); pass
    for xx,yy,m in((-1.5,-8.4,'wood'),(4.5,-9.9,'blue'),(4.1,5.9,'blue'),(4.75,5.5,'rust'),(-5.9,-9.9,'rust')): barrel(o,xx,yy,M[m],M)
    for yy in(3.4,-1.6,-8.2,-14,-20): bollard(o,6.45,yy,M)
    A(tube('moor1',[(6.3,-1.6,.24),(7.0,-2.0,.05),(7.9,-2.1,.20),(8.55,-1.0,.34)],.021,M['rope'],8)); A(tube('moor2',[(6.32,-8.2,.24),(7.0,-8.5,.02),(7.9,-8.9,.35),(8.7,-8.95,.56)],.021,M['rope'],8)); [A(tube('coil',[(5.0+(.34-.05*k)*math.cos(t*.785),-5.6+(.34-.05*k)*math.sin(t*.785),.03+.036*k) for t in range(8)],.022,M['rope'],8,True)) for k in range(4)]; nets(o,M,4.7,1.9)
    A(cyl('manhole',(-2.2,-2.6,-.02),(-2.2,-2.6,.010),.34,M['rust'],32,bevel=.005)); A(box('railt',(4.4,-15,.004),(.06,46,.016),M['steel'])); A(box('railt',(3.3,-15,.004),(.06,46,.016),M['steel']))
    for yy in(1.2,-10.8,-22): lights['lamp'].append(lamp_post(o,5.75,yy,M,-1,4.9))
    for k in(1,2,3,4): lights['lantern'].append(lantern(o,X0+.16,-8.9+k*3.1,3.35,(1,0,0),M))
    lights['lantern'].append(lantern(o,X0+.12,-12.2,3.3,(1,0,0),M)); lights['lantern'].append(lantern(o,X0+.12,-20.8,3.3,(1,0,0),M)); lights['lantern'].append(lantern(o,-3.7,Y-.1,4.1,(0,-1,0),M)); lights['porch']=[(-8.4,-8.9+k*3.1+1.55,3.35) for k in range(5)]
    for p in lights['porch']: o.append(cyl('plamp',p,(p[0],p[1],p[2]-.16),.07,M['bulb'],8,r2=.09)); o.append(cyl('pcord',p,(p[0],p[1],4.1),.008,M['rubber'],4))
    B_=lights['bulb']; strings(o,M,(-6.9,2.2,6.0),(5.75,1.2,4.9),.95,20,B_); strings(o,M,(-6.9,-5.6,6.1),(5.75,-10.8,4.95),1.0,22,B_); strings(o,M,(5.75,1.2,4.9),(5.75,-10.8,4.95),.8,18,B_); strings(o,M,(-6.9,-12.6,6.0),(5.75,-10.8,4.9),.9,18,B_); strings(o,M,(5.75,-10.8,4.9),(5.75,-22,4.9),.8,16,B_); strings(o,M,(-6.9,-21,6.2),(5.75,-22,4.9),.9,16,B_)
    for (yy,z,m,ww) in((-14.6,3.35,'pink',1.0),(-23.3,3.3,'mint',.9)):   # two small neon signs, only lines
        q=[]; [q.append(tube('neon',[(X0+.55,yy+ww*a,z+b),(X0+.55,yy+ww*(a+c)/2,z+(b+d)/2+e),(X0+.55,yy+ww*c,z+d)],.018,M[m],6)) for a,b,c,d,e in((-.5,0,.5,0,.16),(-.5,-.12,.5,-.12,-.12),(-.3,-.04,.3,-.04,.03))]; o+=q; o.append(box('signb',(X0+.50,yy,z-.02),(.05,ww*1.25,.46),M['rubber'],.02,1)); lights['neon'].append((X0+.75,yy,z,m))
    for (cx,cy,r) in((-3.1,-13.4,187),(.9,-16.6,172)):
        for s in(-.62,.62): q=Matrix.Translation((cx,cy,0))@Matrix.Rotation(math.radians(r),4,'Z')@Vector((s,-2.13,.96)); d=Matrix.Rotation(math.radians(r),3,'Z')@Vector((0,-1,0)); lights['head'].append((*q,*d))
    return o,M,lights
if __name__=='__main__':
    import json; reset(); o,M,L=build(); dg=bpy.context.evaluated_depsgraph_get(); by={}
    for x in o: n=sum(len(p.vertices)-2 for p in x.evaluated_get(dg).data.polygons); k=x.name.split('.')[0]; by[k]=by.get(k,0)+n
    print('tris',sum(by.values()),sorted(by.items(),key=lambda a:-a[1])[:16]); json.dump(L,open('/tmp/art/out/town.json','w')); bpy.ops.wm.save_as_mainfile(filepath='/tmp/art/out/town_raw.blend')
