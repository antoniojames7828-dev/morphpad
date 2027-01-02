"""Puts the body in a low-ready stance holding the rifle, and makes that the rest pose."""
from human import *
from mathutils import Quaternion
class Pose:
    def __init__(s,vs):
        s.head={};s.tail={};s.par={};s.kids={}
        for n in B:
            if not keep(n): continue
            s.head[n]=joint(vs,B[n]['head']); s.tail[n]=joint(vs,B[n]['tail']); p=B[n]['parent']; s.par[n]=target(p) if p else None
        for n,p in s.par.items(): s.kids.setdefault(p,[]).append(n)
        s.G={n:Matrix() for n in s.head}
    def H(s,n): return s.G[n]@s.head[n]
    def T(s,n): return s.G[n]@s.tail[n]
    def below(s,n):
        o=[n]
        for k in s.kids.get(n,[]): o+=s.below(k)
        return o
    def turn(s,n,q,pivot=None,names=None):
        p=s.H(n) if pivot is None else Vector(pivot)
        m=Matrix.Translation(p)@q.to_matrix().to_4x4()@Matrix.Translation(-p)
        for k in names or s.below(n): s.G[k]=m@s.G[k]
    def rot(s,n,axis,deg,pivot=None): s.turn(n,Quaternion(Vector(axis),math.radians(deg)),pivot)
    def move(s,n,d):
        for k in s.below(n): s.G[k]=Matrix.Translation(d)@s.G[k]
    def limb(s,a,b,c,goal,pole):
        """Two-bone reach: joints at the heads of a, b and c; the middle one towards pole."""
        A,Bb,C=s.H(a),s.H(b),s.H(c); l1=(Bb-A).length; l2=(C-Bb).length; d=goal-A; L=min(d.length,(l1+l2)*.998); u=d.normalized()
        x=(l1*l1-l2*l2+L*L)/(2*L); h=math.sqrt(max(0,l1*l1-x*x)); v=(pole-A); v=(v-u*v.dot(u)).normalized(); mid=A+u*x+v*h
        s.turn(a,(Bb-A).rotation_difference(mid-A)); s.turn(b,(s.H(c)-s.H(b)).rotation_difference(A+u*L-s.H(b)))
        print(a,'reach',round(d.length,3),'of',round(l1+l2,3))
    def orient(s,n,fwd,palm,cur_f,cur_p):
        def basis(f,p): f=f.normalized(); p=(p-f*p.dot(f)).normalized(); return Matrix((f,p,f.cross(p))).transposed()
        s.turn(n,(basis(fwd,palm)@basis(cur_f,cur_p).transposed()).to_quaternion())
    def skin(s,vs,W):
        out=[]
        for i,v in enumerate(vs):
            p=conv(v); w=W[i]; t=sum(w.values())
            if t<=0: out.append(p); continue
            q=Vector((0,0,0))
            for b,x in w.items(): q+=(s.G[b]@p)*(x/t)
            out.append(q)
        return out
DOWN=22
def stance(vs,W,walkable=False):
    """Returns the pose and the matrix that places the rifle."""
    p=Pose(vs); L,F,U=Vector((1,0,0)),Vector((0,-1,0)),Vector((0,0,1))
    global LG
    LG=.168 if walkable else .215
    hip=.018 if walkable else .055; p.move('root',Vector((0,0,-hip)))
    p.rot('root',U,-6 if walkable else -14); p.rot('spine05',L,2); 
    for n,a in(('spine04',-2),('spine03',-2),('spine02',-3),('spine01',-3)): p.rot(n,U,a)
    for n in('spine03','spine02'): p.rot(n,(1,0,0),3.5)   # lean into the gun
    for n,a in(('neck01',8),('neck02',8),('head',12)): p.rot(n,U,a)
    p.rot('neck02',(1,0,0),-3); p.rot('head',(1,0,0),1)
    # legs: left foot forward
    feet=(('L',p.H('foot.L')+Vector((-.105,0,hip)),Vector((.16,-1.6,.6)),5),('R',p.H('foot.R')+Vector((.105,0,hip)),Vector((-.16,-1.6,.6)),-7)) if walkable else None
    for s,foot,knee,yaw in feet or (('L',Vector((.17,-.20,.088)),Vector((.24,-1.6,.6)),12),('R',Vector((-.21,.17,.088)),Vector((-.55,-1.4,.6)),-32)):
        f0=(p.T('foot.'+s)-p.H('foot.'+s)).normalized()
        p.limb('upperleg01.'+s,'lowerleg01.'+s,'foot.'+s,foot,knee)
        want=Quaternion(U,math.radians(yaw))@Vector((0,-.072,-.036)); p.turn('foot.'+s,(p.T('foot.'+s)-p.H('foot.'+s)).rotation_difference(want))
    # the rifle, level first; butt in the right shoulder
    sh=p.H('upperarm01.R'); butt=Vector((sh.x+.052,sh.y-.105,sh.z-.052)); gun=Matrix.Translation(butt+Vector((0,-.318,.012)))
    p.rot('shoulder01.R',U,10); p.rot('clavicle.L',U,-12); 
    g=lambda x,f,u: gun@Vector((x,-f,u))
    def hand(s,wrist,pole,fwd,palm):
        p.limb('upperarm01.'+s,'lowerarm01.'+s,'wrist.'+s,wrist,pole)
        k=p.H('finger3-1.'+s)-p.H('wrist.'+s); a=p.H('finger2-1.'+s)-p.H('finger5-1.'+s); n=k.cross(a)*(1 if s=='L' else -1)   # out of the palm
        th=p.H('finger1-2.'+s)-p.H('wrist.'+s)
        if n.dot(th)<0: n=-n
        # twist the forearm half way, so the wrist skin is not wrung
        q0=p.G['wrist.'+s].copy(); p.orient('wrist.'+s,fwd,palm,k,n)
        d=(p.G['wrist.'+s]@q0.inverted()).to_quaternion(); ax=(p.H('wrist.'+s)-p.H('lowerarm02.'+s)).normalized(); tw=2*math.atan2(Vector((d.x,d.y,d.z)).dot(ax),d.w); tw=(tw+math.pi)%(2*math.pi)-math.pi
        print(s,'forearm twist',round(math.degrees(tw)))
        q=Quaternion(ax,tw*.6); only=[k for k in p.below('lowerarm02.'+s) if k not in p.below('wrist.'+s)]; p.turn('lowerarm02.'+s,q,names=only)
        q=Quaternion((p.H('wrist.'+s)-p.H('lowerarm01.'+s)).normalized(),tw*.25); p.turn('lowerarm01.'+s,q,names=['lowerarm01.'+s])
        return palm.normalized()
    def curl(s,f,angles,spread=0):
        for j,a in enumerate(angles,1):
            n=f'finger{f}-{j}.{s}'; k=p.H('finger3-1.'+s)-p.H('wrist.'+s); ac=p.H('finger5-1.'+s)-p.H('finger2-1.'+s); d=(p.T(n)-p.H(n)).normalized()
            pn=k.cross(ac).normalized(); th=p.H('finger1-2.'+s)-p.H('wrist.'+s)
            if pn.dot(th)<0: pn=-pn
            side=ac.normalized() if f!=1 else None
            axis=d.cross(pn) if side is None else d.cross(side.cross(d)*(1 if side.cross(d).dot(pn)>0 else -1))
            p.turn(n,Quaternion(axis.normalized(),math.radians(a)))
    hand('R',g(-.010,-.086,-.030),sh+Vector((-.30,.02,-.45)),Vector((.10,-1,-.42)),Vector((1,.05,-.1)))
    curl('R',2,(14,30,22)); curl('R',3,(58,62,36)); curl('R',4,(60,64,38)); curl('R',5,(62,62,38))
    hand('L',g(.046,.168 if walkable else .215,-.046),p.H('upperarm01.L')+Vector((.22,-.1,-.5)),Vector((-.34,-1,.16)),Vector((-.62,.05,1)))
    for f,a in((2,(34,42,26)),(3,(38,46,28)),(4,(40,48,30)),(5,(42,48,30))): curl('L',f,a)
    return p,gun,g
LG=.215
def thumbs(p,g):
    def aim(n,to): p.turn(n,(p.T(n)-p.H(n)).rotation_difference(to-p.H(n)))
    aim('finger1-1.R',g(.012,-.055,-.010)); aim('finger1-2.R',g(.026,-.03,-.022)); aim('finger1-3.R',g(.027,-.0,-.034))
    aim('finger1-1.L',g(.046,LG+.02,.0)); aim('finger1-2.L',g(.037,LG+.055,.03)); aim('finger1-3.L',g(.03,LG+.085,.045))
def lower(p,gun,deg):
    """Swings both arms and the rifle down together, so the hands stay on it."""
    piv=(p.H('upperarm01.R')+p.H('upperarm01.L'))/2; q=Quaternion(Vector((1,0,0)),math.radians(deg)); names=p.below('upperarm01.R')+p.below('upperarm01.L')
    p.turn('upperarm01.R',q,piv,names); m=Matrix.Translation(piv)@q.to_matrix().to_4x4()@Matrix.Translation(-piv); return m@gun
