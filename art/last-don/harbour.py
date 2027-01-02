"""A small corner of a rainy Mediterranean harbour at dusk. Metres; the quay is z=0, the sea is towards +X."""
from shapes import *
from human import reset,look
import random, math
random.seed(11)
ROOM=dict(x0=-11,x1=7.0,y0=-13,y1=12)
def mats():
    return dict(plaster=mat('plaster',(.47,.30,.19),.88),plaster2=mat('plaster2',(.50,.43,.32),.9),stone=mat('stone',(.24,.23,.21),.85),ground=mat('ground',(.13,.13,.125),.8),quay=mat('quay',(.28,.27,.25),.82),wood=mat('wood',(.165,.128,.092),.8),shutter=mat('shutter',(.07,.15,.14),.65),door=mat('door',(.10,.14,.15),.6,.3),roof=mat('roof',(.33,.13,.07),.85),red=mat('red',(.20,.050,.034),.55,.15),blue=mat('blue',(.045,.12,.19),.55,.15),steel=mat('steel',(.12,.12,.12),.5,.7),rust=mat('rust',(.15,.07,.035),.8,.3),rope=mat('rope',(.33,.25,.15),.95),net=mat('net',(.045,.066,.054),.95),hull=mat('hull',(.10,.22,.28),.5),white=mat('white',(.55,.54,.50),.55),rubber=mat('rubber',(.016,.016,.017),.9),yellow=mat('yellow',(.36,.22,.035),.6),glassd=mat('glassd',(.02,.03,.035),.1),glow=mat('glow',(1,.62,.28),.5),cover=mat('cover',(.055,.075,.085),.7),far=mat('far',(.10,.11,.12),.95))
def grid(name,x0,x1,y0,y1,n,m,mt,z=lambda x,y:0):
    bm=bmesh.new(); v=[[bm.verts.new((x0+(x1-x0)*i/n,y0+(y1-y0)*j/m,z(x0+(x1-x0)*i/n,y0+(y1-y0)*j/m))) for i in range(n+1)] for j in range(m+1)]
    for j in range(m):
        for i in range(n): bm.faces.new((v[j][i],v[j][i+1],v[j+1][i+1],v[j+1][i]))
    return link(name,bm,mt)
def container(o,at,yaw,m,M,L=6.06,W=2.44,H=2.59,opened=False):
    """A shipping container with real corrugation."""
    p=[]; A=p.append
    def wall(ax,fixed,a,b,n,s):   # trapezoid waves
        bm=bmesh.new(); pts=[]; step=(b-a)/n
        for i in range(n): t=a+i*step; pts+= [(t,0),(t+step*.28,0),(t+step*.5,1),(t+step*.78,1)]
        pts.append((b,0)); lo=[];hi=[]
        for t,d in pts:
            q=fixed-s*d*.036; c=(t,q) if ax=='x' else (q,t); lo.append(bm.verts.new((*c,.14))); hi.append(bm.verts.new((*c,H-.11)))
        for i in range(len(pts)-1): bm.faces.new((lo[i],lo[i+1],hi[i+1],hi[i]))
        A(link('corr',bm,m,smooth=False))
    wall('x',W/2-.02,-L/2+.08,L/2-.08,22,1); wall('x',-W/2+.02,-L/2+.08,L/2-.08,22,-1); wall('y',-L/2+.02,-W/2+.08,W/2-.08,9,-1)
    for x in(-1,1):
        for y in(-1,1): A(box('post',(x*(L/2-.05),y*(W/2-.05),H/2),(.11,.11,H),m,.012,2)); [A(box('cast',(x*(L/2-.08),y*(W/2-.08),z),(.19,.17,.12),M['steel'],.012,2)) for z in(.06,H-.06)]
    for y in(-1,1): A(box('rail',(0,y*(W/2-.03),.08),(L,.06,.15),m,.008,1)); A(box('railt',(0,y*(W/2-.03),H-.06),(L,.07,.11),m,.008,1))
    for z in(.08,H-.06): A(box('endr',(-L/2+.03,0,z),(.06,W,.13),m,.008,1)); A(box('endf',(L/2-.03,0,z),(.06,W,.13),m,.008,1))
    A(box('roofc',(0,0,H-.03),(L-.06,W-.06,.03),m))
    A(box('seal',(L/2-.045,0,H/2),(.05,.16,H-.25),M['rubber'],.008,1))
    for y in(-1,1):
        A(box('doorc',(L/2-.03,y*(W/4),H/2),(.05,W/2-.09,H-.25),m,.008,1))
        for k in(.32,.86): A(cyl('bar',(L/2+.025,y*k,.12),(L/2+.025,y*k,H-.10),.017,M['steel'],8)); A(box('handle',(L/2+.045,y*(k-.13),1.05),(.02,.30,.035),M['steel'],.005,1)); [A(box('keeper',(L/2+.02,y*k,z),(.05,.075,.05),M['steel'],.006,1)) for z in(.22,.85,1.6,H-.25)]
        for z in(.45,1.3,2.1): A(box('hinge',(L/2+.005,y*(W/2-.10),z),(.045,.11,.07),M['steel'],.006,1))
    c=join(p,'container'); c.data.transform(Matrix.Translation(at)@Matrix.Rotation(math.radians(yaw),4,'Z')); o.append(c)
def crate(o,c,s,yaw,M):
    p=[]; w,d,h=s
    for side in range(4):
        R=Matrix.Rotation(side*math.pi/2,3,'Z'); a,b=(w,d) if side%2==0 else (d,w); n=max(3,round(h/.15))
        for i in range(n): p.append(box('pl',R@Vector((0,-b/2+.012,-h/2+(i+.5)*h/n)),(a-.03,.022,h/n-.010),M['wood'],.003,1,rot=R))
        for x in(-1,1): p.append(box('pst',R@Vector((x*(a/2-.045),-b/2-.008,0)),(.085,.024,h),M['wood'],.004,1,rot=R))
        q=math.atan2(h-.18,a-.2); p.append(box('dg',R@Vector((0,-b/2-.007,0)),(math.hypot(h-.18,a-.2),.020,.075),M['wood'],.003,1,rot=R@Matrix.Rotation(-q,3,'Y')))
    n=max(3,round(d/.16))
    for i in range(n): p.append(box('lid',(0,-d/2+(i+.5)*d/n,h/2),(w+.01,d/n-.010,.024),M['wood'],.003,1))
    c0=join(p,'crate'); c0.data.transform(Matrix.Translation((c[0],c[1],c[2]+h/2+.012))@Matrix.Rotation(math.radians(yaw),4,'Z')); o.append(c0)
def barrel(o,x,y,m,M,lean=0):
    p=[cyl('b',(0,0,.01),(0,0,.88),.285,m,20,bevel=.012,seg=2)]; p+=[cyl('r',(0,0,z-.014),(0,0,z+.014),.299,m,20,bevel=.009,seg=1) for z in(.02,.30,.58,.87)]; p.append(cyl('cap',(.13,.05,.88),(.13,.05,.905),.035,M['steel'],12,bevel=.004))
    c=join(p,'barrel'); c.data.transform(Matrix.Translation((x,y,0))@Matrix.Rotation(random.random()*6,4,'Z')); o.append(c)
def bollard(o,x,y,M):
    bm=bmesh.new(); prof=[(.24,0),(.24,.05),(.17,.09),(.145,.2),(.145,.34),(.17,.40),(.24,.43),(.25,.47),(.22,.52),(.10,.55),(0,.555)]; n=26; rr=[]
    for r,z in prof: rr.append([bm.verts.new((r*math.cos(a*math.tau/n),r*math.sin(a*math.tau/n),z)) for a in range(n)] if r else [bm.verts.new((0,0,z))])
    for a,b in zip(rr,rr[1:]):
        for i in range(n):
            j=(i+1)%n; bm.faces.new((a[i],a[j],b[j],b[i]) if len(b)>1 else (a[i],a[j],b[0]))
    c=link('bollard',bm,M['rust']); c.data.transform(Matrix.Translation((x,y,0))); o.append(c)
    for k in range(3):   # mooring rope wrapped round it
        o.append(tube('wrap',[(x+.172*math.cos(t*.785),y+.172*math.sin(t*.785),.17+k*.046+t*.003) for t in range(8)],.021,M['rope'],4,True))
def lamp_post(o,x,y,M,dx=-1,h=4.6):
    o.append(cyl('post',(x,y,0),(x,y,h),.055,M['steel'],12,r2=.042)); o.append(cyl('foot',(x,y,0),(x,y,.55),.10,M['steel'],12,r2=.085,bevel=.01)); o.append(tube('arm',[(x,y,h-.05),(x+dx*.25,y,h+.28),(x+dx*.9,y,h+.30),(x+dx*1.15,y,h+.16)],.028,M['steel'],8)); o.append(cyl('shade',(x+dx*1.15,y,h+.20),(x+dx*1.15,y,h+.02),.07,M['steel'],20,r2=.25,caps=False)); o.append(cyl('bulb',(x+dx*1.15,y,h+.06),(x+dx*1.15,y,h-.02),.075,M['glow'],14,r2=.06,bevel=.02,seg=2)); return (x+dx*1.15,y,h-.03)
def wall_lamp(o,x,y,z,n,M):
    n=Vector(n); b=Vector((x,y,z)); e=b+n*.42+Vector((0,0,.10)); o.append(tube('warm',[b,b+n*.2+Vector((0,0,.14)),e],.016,M['steel'],8)); o.append(cyl('wsh',e+Vector((0,0,.03)),e-Vector((0,0,.13)),.05,M['steel'],18,r2=.17,caps=False)); o.append(cyl('wb',e-Vector((0,0,.07)),e-Vector((0,0,.15)),.05,M['glow'],12,r2=.04,bevel=.012)); o.append(box('wplate',b+n*.01,(.12,.12,.16) ,M['steel'],.01,1)); return tuple(e-Vector((0,0,.17)))
def warehouse(o,M):
    """Plastered front along x=-7, with an arched gate, shutters and a tiled eave."""
    X=-7.0; y0,y1=-13.5,7.0; H=6.6
    def arch(y,w,h,z0=0): 
        r=w/2; pts=[(y-r,z0),(y-r,z0+h-r)]+[(y-r*math.cos(a*math.pi/14),z0+h-r+r*math.sin(a*math.pi/14)) for a in range(1,14)]+[(y+r,z0+h-r),(y+r,z0)]; return pts
    holes=[arch(-4.3,3.0,3.5),arch(1.4,1.25,2.45)]; wins=[(-8.4,1.25,1.0,1.55),(4.7,1.25,1.0,1.55),(-7.6,4.25,1.0,1.5),(-4.3,4.25,1.0,1.5),(-1.1,4.25,1.0,1.5),(2.1,4.25,1.0,1.5),(5.2,4.25,1.0,1.5)]
    wall=box('wallp',(X-.25,(y0+y1)/2,H/2),(.5,y1-y0,H),M['plaster']); cut=[]
    for pts in holes: bm=bmesh.new(); a=[bm.verts.new((X-.24,y,z-.01)) for y,z in pts]; b=[bm.verts.new((X+.2,y,z-.01)) for y,z in pts]; bm.faces.new(a); bm.faces.new(b[::-1]); [bm.faces.new((a[i],a[(i+1)%len(a)],b[(i+1)%len(a)],b[i])) for i in range(len(a))]; cut.append(link('c',bm,M['plaster']))
    for y,z,w,h in wins: cut.append(box('c',(X,y,z+h/2),(.44,w,h),M['plaster']))
    for c in cut: m=wall.modifiers.new('x','BOOLEAN'); m.object=c; m.operation='DIFFERENCE'; m.solver='EXACT'
    wall=apply(wall); [bpy.data.objects.remove(c) for c in cut]; 
    for p in wall.data.polygons: p.use_smooth=False
    o.append(wall)
    o.append(box('plinth',(X+.045,(y0+y1)/2-.0,.42),(.09,y1-y0,.84),M['stone'],.015,2)) if False else None
    spans=[(y0,-5.95),(-2.65,.62),(2.18,y1)]
    for a,b in spans:
        n=max(1,round((b-a)/.85))
        for r in range(2):
            for i in range(n+(r%2)):
                s=(b-a)/n; l=max(a,a+(i-.5*(r%2))*s); h=min(b,l+s if l>a or r%2==0 else a+s/2)
                if h-l>.05: o.append(box('ashlar',(X+.035+random.uniform(0,.012),(l+h)/2,.21+r*.42),(.09,h-l-.012,.408),M['stone'],.014,2))
    for (yc,w,h) in((-4.3,3.0,3.5),(1.4,1.25,2.45)):   # stone surround
        r=w/2; n=11 if w>2 else 7
        for s in(-1,1):
            k=max(2,round((h-r)/.45))
            for i in range(k): o.append(box('jamb',(X+.03,yc+s*(r+.13+.03*(i%2)),(i+.5)*(h-r)/k),(.10,.27+.06*(i%2),(h-r)/k-.012),M['stone'],.014,2))
        for i in range(n): a=math.pi*(i+.5)/n; o.append(box('voussoir',(X+.035+(.02 if i==n//2 else 0),yc-math.cos(a)*(r+.15),h-r+math.sin(a)*(r+.15)),(.11,.31,math.pi*(r+.15)/n-.014),M['stone'],.014,2,rot=Matrix.Rotation(math.pi-a,3,'X')))
    # the gate: boarded double doors, one a little open; and the small door
    for s in(-1,1):
        p=[]; 
        for i in range(8):
            y=(i+.5)*.186; z=2.0+math.sqrt(max(0,1.5**2-(1.5-y)**2)); p.append(box('board',(0,y,z/2),(.05,.180,z-.03),M['door'],.005,1))
        for z in(.5,1.7): p.append(box('ledge',(.04,.75,z),(.04,1.42,.16),M['door'],.006,1)); p.append(box('strapi',(.065,.6,z),(.012,1.15,.07),M['rust'],.004,1)); 
        p.append(cyl('ringh',(.07,1.36,1.12),(.10,1.36,1.12),.07,M['rust'],16,bevel=.01)); d=join(p,'gate'); T=Matrix.Translation((X-.17,-4.3-s*1.5,0))@Matrix.Scale(1,4)
        d.data.transform(Matrix.Translation((X-.17,-4.3-1.5*s,0))@Matrix.Rotation(math.radians(0),4,'Z')@(Matrix.Identity(4) if s>0 else Matrix.Scale(-1,4,(0,1,0)))); 
        if s<0: d.data.flip_normals()
        o.append(d)
    o.append(box('door2',(X-.17,1.4,1.2),(.05,1.25,2.5),M['shutter'],.004,1)); 
    for z in(.55,1.45): o.append(box('panel2',(X-.14,1.4,z),(.03,.85,.70),M['shutter'],.012,2))
    o.append(cyl('knob',(X-.14,1.85,1.05),(X-.07,1.85,1.05),.03,M['rust'],12,bevel=.008))
    for k,(y,z,w,h) in enumerate(wins):
        o.append(box('pane',(X-.16,y,z+h/2),(.02,w,h),M['glow'] if k in(3,) else M['glassd'])); [o.append(box('mun',(X-.145,y+a,z+h/2+b),(.03,ww,hh),M['wood'],.004,1)) for a,b,ww,hh in((0,0,.045,h),(0,.2,w,.04),(0,-.3,w,.04),(-w/2+.03,0,.06,h),(w/2-.03,0,.06,h))]
        o.append(box('sill',(X+.06,y,z-.05),(.20,w+.22,.09),M['stone'],.014,2))
        for s in(-1,1):
            sh=[box('sf',(0,a,h/2),(.045,.055,h),M['shutter'],.004,1) for a in(.03,w/2-.03)]+[box('sf',(0,w/4,b),(.045,w/2,.06),M['shutter'],.004,1) for b in(.03,h/2,h-.03)]+[box('sl',(0,w/4,.085+i*.052),(.012,w/2-.1,.055),M['shutter'],0,1,rot=Matrix.Rotation(.65,3,'Y')) for i in range(int((h-.14)/.052))]
            j=join(sh,'shutterleaf'); ang=random.choice((4,7,14,38)); j.data.transform(Matrix.Translation((X+.05,y+s*w/2,z))@Matrix.Rotation(math.radians(-s*ang),4,'Z')@(Matrix.Identity(4) if s>0 else Matrix.Scale(-1,4,(0,1,0))))
            if s<0: j.data.flip_normals()
            o.append(j)
    o.append(box('band',(X+.05,(y0+y1)/2,3.92),(.12,y1-y0,.16),M['plaster2'],.02,2)); o.append(box('cornice',(X+.10,(y0+y1)/2,H),(.34,y1-y0+.1,.16),M['plaster2'],.03,3))
    bm=bmesh.new(); n=int((y1-y0)/.19)   # roof tiles
    for i in range(n):
        y=y0+(i+.5)*.19
        for row in range(5):
            x=X+.34-row*.33; z=H+.10+row*.135
            a=[]; 
            for e,(dx,dz) in enumerate(((0,0),(-.40,.185))): a.append([bm.verts.new((x+dx,y+math.cos(t*math.pi/5)*.088*(1-.12*e),z+dz+math.sin(t*math.pi/5)*.075*(1-.12*e))) for t in range(6)])
            for t in range(5): bm.faces.new((a[0][t],a[0][t+1],a[1][t+1],a[1][t]))
    o.append(link('tiles',bm,M['roof'])); o.append(box('under',(X-.55,(y0+y1)/2,H+.28),(1.8,y1-y0,.04),M['roof'],0,1,rot=Matrix.Rotation(math.radians(22),3,'Y')))
    o.append(cyl('gutter',(X+.40,y0,H+.06),(X+.40,y1,H+.06),.065,M['steel'],10)); 
    for y in(-1.15+.0,6.6): o.append(tube('pipe',[(X+.40,y,H),(X+.38,y,H-.25),(X+.13,y,H-.6),(X+.12,y,H-1.2),(X+.12,y,.5),(X+.14,y,.16),(X+.32,y,.09)],.045,M['rust'],8)); [o.append(box('clip',(X+.08,y,z),(.14,.15,.04),M['steel'],.005,1)) for z in(1.2,2.9,4.6)]
    # a fuse box: the lights can be cut here later
    o.append(box('fuse',(X+.12,-1.75,1.45),(.20,.52,.74),M['steel'],.015,2)); o.append(box('fused',(X+.225,-1.75,1.45),(.02,.46,.66),M['yellow'],.006,1)); o.append(tube('conduit',[(X+.10,-1.75,1.8),(X+.06,-1.75,2.6),(X+.06,-1.75,3.3)],.018,M['steel'],6)); o.append(tube('conduit',[(X+.06,-1.95,3.3),(X+.06,-1.2,3.34),(X+.06,.2,3.3),(X+.06,.3,3.05)],.014,M['steel'],6))
def side(o,M):
    """The end of the corner (y=7): an old stone store with steps."""
    Y=7.0; o.append(box('sidew',(-4.2,Y+.3,2.6),(5.6,.6,5.2),M['plaster2']))
    for r in range(3):
        for i in range(7): o.append(box('ash2',(-6.95+.4+i*.8-(r%2)*.0,Y-.03,.21+r*.42),(.79,.09,.408),M['stone'],.014,2))
    o.append(box('sidec',(-4.2,Y-.02,5.2),(5.8,.5,.16),M['stone'],.03,2)); o.append(box('wind',(-3.4,Y-.005,2.5),(.95,.04,1.35),M['glassd'])); o.append(box('wsill',(-3.4,Y-.06,1.78),(1.2,.2,.1),M['stone'],.014,2))
    for s in(-.24,.24): o.append(box('wb',(-3.4+s*.0,Y-.03,2.5),(.045,.05,1.35),M['wood'],.004,1))
    for k in range(5): o.append(cyl('ibar',(-3.8+k*.2,Y-.07,1.8),(-3.8+k*.2,Y-.07,3.2),.011,M['rust'],6))
    for i in range(3): o.append(box('step',(-5.6,Y-.28-.0-i*.30,.48-i*.16),(1.5,.62,.16),M['stone'],.02,2)) if False else None
def boat(o,M,at=(10.2,-1.0,-1.35),yaw=4):
    """A small wooden fishing boat, moored at the quay."""
    p=[]; L=7.6; n=22; st=[]; bm=bmesh.new()
    for i in range(n+1):
        t=i/n; y=-L/2+L*t; w=1.22*math.sin(math.pi*min(1,(t*.80+.20)))**.62 if t<1 else .02; w=max(.02,w*(1-max(0,t-.8)**2*6)); keel=-.55+.85*max(0,t-.72)**1.6*4; top=.62+.55*t**2.4+.10*(1-t)**2
        st.append([bm.verts.new((s*w*f,y+.25*t*t*g,keel+(top-keel)*g)) for s,f,g in((-1,1.0,1),(-1,.97,.72),(-1,.80,.40),(-1,.42,.12),(0,0,0),(1,.42,.12),(1,.80,.40),(1,.97,.72),(1,1.0,1))])
    for a,b in zip(st,st[1:]):
        for k in range(8): bm.faces.new((a[k],a[k+1],b[k+1],b[k]))
    bm.faces.new(st[0]); h=link('hull',bm,M['hull']); p.append(h); top=lambda i,s:[v for v in st][i]
    rail=[[],[]]; dk=bmesh.new(); dr=[]
    for i in range(n+1):
        t=i/n; y=-L/2+L*t+.25*t*t; w=1.22*math.sin(math.pi*min(1,(t*.80+.20)))**.62; w=max(.02,w*(1-max(0,t-.8)**2*6)); z=.62+.55*t**2.4+.10*(1-t)**2
        rail[0].append((-w,y,z)); rail[1].append((w,y,z)); dr.append([dk.verts.new((-w*.96,y,z-.30)),dk.verts.new((w*.96,y,z-.30))])
    for a,b in zip(dr,dr[1:]): dk.faces.new((a[0],a[1],b[1],b[0]))
    p.append(link('deck',dk,M['wood']))
    for r in rail: p.append(tube('gunwale',r[::2],.045,M['white'],8)); p.append(tube('stripe',[(x*1.01,y,z-.16) for x,y,z in r[::2]],.028,M['red'],6))
    p.append(box('cabin',(0,-1.45,1.22),(1.35,1.6,1.75),M['white'],.05,3)); p.append(box('cabroof',(0,-1.40,2.14),(1.62,2.0,.09),M['hull'],.03,2)); p.append(box('cabw',(0,-.64,1.60),(1.10,.03,.48),M['glassd'],.01,1))
    for s in(-1,1): p.append(box('cabs',(s*.68,-1.3,1.60),(.02,.95,.46),M['glassd'],.01,1)); [p.append(cyl('tyre',(s*1.18,y,.30),(s*1.34,y,.30),.24,M['rubber'],20,bevel=.05,seg=3)) for y in(-1.8,.4,1.9)]
    p.append(cyl('mast',(0,-.35,.4),(0,-.35,4.6),.05,M['wood'],10,r2=.035)); p.append(cyl('boom',(0,-.35,1.5),(0,2.3,3.0),.035,M['wood'],8)); [p.append(tube('stay',[(0,-.35,4.5),b],.008,M['rope'],4)) for b in((0,3.85,1.2),(-1.1,-2.6,.85),(1.1,-2.6,.85),(0,2.3,3.0))]
    p.append(cyl('wheel',(-.25,1.25,.72),(.25,1.25,.72),.26,M['steel'],18,bevel=.02)); 
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=4,radius=1)   # a heap of nets
    from mathutils import noise
    for v in bm.verts: q=v.co.copy(); k=1+.28*noise.noise(q*2.3)+.12*noise.noise(q*6); v.co=Vector((q.x*.62*k,q.y*.55*k+2.1,max(-.12,q.z*.36*k)+.55))
    p.append(link('heap',bm,M['net'])); [p.append(cyl('float',(a,2.0+b,.86+c),(a+.07,2.0+b,.90+c),.06,M['yellow'],10,bevel=.02)) for a,b,c in((.1,.2,.03),(-.3,-.1,0),(.35,-.15,-.03),(-.1,.35,.0))]
    b=join(p,'boat'); b.data.transform(Matrix.Translation(at)@Matrix.Rotation(math.radians(yaw),4,'Z')); o.append(b)
def nets(o,M,x,y):
    from mathutils import noise
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=5,radius=1)
    for v in bm.verts: q=v.co.copy(); k=1+.25*noise.noise(q*2+Vector((3,0,0)))+.10*noise.noise(q*7)+.04*noise.noise(q*19); v.co=Vector((x+q.x*.85*k,y+q.y*.7*k,max(0,q.z*.5*k)))
    o.append(link('netheap',bm,M['net']))
    for i in range(7): a=random.random()*6; c=Vector((x+math.cos(a)*.5,y+math.sin(a)*.42,.34+random.random()*.12)); o.append(cyl('fl',c,c+Vector((.06,.07,.02)),.055,M['yellow'],12,bevel=.018,seg=2))
def build():
    M=mats(); o=[]; A=o.append
    g=grid('ground',-10.5,5.9,-14,8,2,2,M['ground']); g['floor']=1; A(g)
    for i in range(16):   # edge stones along the water
        y=-14+(i+.5)*1.4; A(box('copestone',(6.42,y,-.24),(1.10,1.388,.56),M['quay'],.03,3))
    A(box('quaywall',(6.62,-3,-1.9),(.66,23,2.9),M['stone'])); 
    for y in(-9.3,-2.2,4.4): A(box('fender',(7.02,y,-.9),(.16,.28,1.7),M['rubber'],.03,2))
    warehouse(o,M); side(o,M)
    container(o,(-.4,-8.9,0),96,M['blue'],M); container(o,(3.4,-10.2,0),88,M['red'],M); container(o,(-.1,-9.2,2.6),91,M['red'],M)
    crate(o,(-5.9,4.7,0),(1.2,1.0,1.0),8,M); crate(o,(-5.95,4.72,1.02),(.95,.8,.72),-11,M); crate(o,(-4.7,5.9,0),(1.05,.9,.85),22,M); crate(o,(1.9,1.7,0),(1.25,1.0,.95),-17,M); crate(o,(2.2,2.75,0),(.9,.9,.72),12,M)
    for x,y,m in((-6.35,-7.5,'blue'),(-6.3,-8.2,'rust'),(-5.72,-7.9,'rust'),(3.5,5.9,'blue')): barrel(o,x,y,M[m],M)
    for y in(-4.6,3.2): bollard(o,6.25,y,M)
    A(tube('moor1',[(6.10,3.2,.24),(6.9,2.5,.04),(8.4,1.7,-.30),(9.3,1.9,-.15)],.021,M['rope'],8)); A(tube('moor2',[(6.12,-4.6,.24),(6.95,-4.4,.05),(8.4,-4.5,-.42),(9.4,-4.4,-.42)],.021,M['rope'],8))
    for k in range(4): A(tube('coil',[(4.75+(.34-.05*k)*math.cos(t*.785),3.9+(.34-.05*k)*math.sin(t*.785),.03+.036*k) for t in range(8)],.022,M['rope'],8,True))
    nets(o,M,4.5,-1.1); boat(o,M)
    # cart rails and a manhole in the quay
    for x in(2.95,4.1) : A(box('railt',(x,-3,.004),(.07,22,.02),M['steel'],.004,1))
    A(cyl('manhole',(-2.6,-1.6,-.02),(-2.6,-1.6,.008),.34,M['rust'],32,bevel=.005)); 
    lamps=[lamp_post(o,5.55,-1.7,M),lamp_post(o,5.55,6.6,M),wall_lamp(o,-7.0,-1.9,3.35,(1,0,0),M),wall_lamp(o,-7.0,3.1,3.2,(1,0,0),M)]
    # washing line and cables across the corner
    A(tube('cable',[(-7,-1.0,5.9),(-.5,-1.5,4.75),(5.55,-1.7,4.55)],.012,M['rubber'],5)); A(tube('cable2',[(-7,2.6,5.7),(-.8,4.7,4.9),(5.55,6.6,4.55)],.012,M['rubber'],5))
    # low wall and bench
    A(box('crateflat',(1.2,5.8,.09),(1.2,1.0,.14),M['wood'],.01,1)); A(box('tarp',(1.2,5.8,.5),(1.15,.95,.7),M['cover'],.12,4))
    return o,M,lamps
if __name__=='__main__':
    import json,time
    reset(); o,M,lamps=build(); print('objects',len(o)); 
    for x in o: 
        if x.modifiers: pass
    tris=0; dg=bpy.context.evaluated_depsgraph_get()
    for x in o: tris+=sum(len(p.vertices)-2 for p in x.evaluated_get(dg).data.polygons)
    print('tris',tris); json.dump(lamps,open('/tmp/art/out/lamps.json','w')); bpy.ops.wm.save_as_mainfile(filepath='/tmp/art/out/harbour_raw.blend')
