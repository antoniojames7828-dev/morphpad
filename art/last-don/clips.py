"""Turns recorded human movement (CMU) into clips for our soldiers, and adds a few posed ones."""
from pose import *; from bvh import Bvh; import face, numpy as np, glob, json
T3=np.array([[1,0,0],[0,0,-1],[0,1,0]],float)   # BVH: y up, facing +z  ->  ours: z up, facing -y
DRIVE=dict(root='Hips',spine03='Spine',spine01='Spine1',neck01='Neck',head='Head')
for a,s in(('L','Left'),('R','Right')): DRIVE.update({'upperleg01.'+a:s+'UpLeg','lowerleg01.'+a:s+'Leg','foot.'+a:s+'Foot','upperarm01.'+a:s+'Arm','lowerarm01.'+a:s+'ForeArm'})
SEG={'upperleg01.L':('LeftUpLeg','LeftLeg'),'lowerleg01.L':('LeftLeg','LeftFoot'),'upperleg01.R':('RightUpLeg','RightLeg'),'lowerleg01.R':('RightLeg','RightFoot'),'upperarm01.L':('LeftArm','LeftForeArm'),'lowerarm01.L':('LeftForeArm','LeftHand'),'upperarm01.R':('RightArm','RightForeArm'),'lowerarm01.R':('RightForeArm','RightHand')}
MINE={'upperleg01':'lowerleg01','lowerleg01':'foot','upperarm01':'lowerarm01','lowerarm01':'wrist'}
def quat(R): return Matrix(R.tolist()).to_quaternion()
def np3(m): return np.array([[m[i][j] for j in range(3)] for i in range(3)])
def between(a,b): return np3(Vector(a).rotation_difference(Vector(b)).to_matrix())
class Rig:
    def __init__(s):
        vs,faces,uvs,fuv=load(); W=vertex_weights(len(vs)); p,gm,g=stance(vs,W,True); thumbs(p,g); lower(p,gm,DOWN); p.rot('neck02',(1,0,0),2); s.p=p; s.H={n:p.H(n).copy() for n in p.head}; s.par=p.par; s.G0={n:p.G[n].copy() for n in p.G}
        s.leg=(s.H['upperleg01.L']-s.H['lowerleg01.L']).length+(s.H['lowerleg01.L']-s.H['foot.L']).length
    def order(s):
        o=[];
        def go(n): o.append(n); [go(k) for k in s.p.kids.get(n,[])]
        go('root'); return o
def recorded(rig,name,a,b,arms=False,torso=.35,turn=None):
    """Frames a..b of a recording as body turns (bone -> rotation) and hip places."""
    f=Bvh(glob.glob(f'/tmp/art/cmu/data/*/{name}.bvh')[0]); J={n:i for i,n in enumerate(f.names)}; ref=0; step=round(1/30/f.dt); idx=list(range(a,b,step)); P=f.P@T3.T; G=T3@f.G@T3.T
    sc=rig.leg/(np.linalg.norm(P[0,J['LeftUpLeg']]-P[0,J['LeftLeg']])+np.linalg.norm(P[0,J['LeftLeg']]-P[0,J['LeftFoot']])); way=P[b-1,0]-P[a,0]
    if turn is None: ang=math.atan2(way[0],-way[1])   # heading, 0 = towards -y
    else: l=P[a,J['LeftUpLeg']]-P[a,J['RightUpLeg']]; ang=math.atan2(l[1],l[0])+math.radians(turn); 
    ang=-ang if turn is None else -ang; c,s_=math.cos(ang),math.sin(ang); Hh=np.array([[c,-s_,0],[s_,c,0],[0,0,1]]); out=[]
    align={}
    for n,(u,v) in SEG.items(): d=P[ref,J[v]]-P[ref,J[u]]; k,sd=n.split('.'); m=rig.H[MINE[k]+'.'+sd]-rig.H[n]; align[n]=between(m,d)
    for i in idx:
        D={}
        for n,j in DRIVE.items():
            if not arms and n.startswith(('upperarm','lowerarm')): continue
            r=Hh@(G[i,J[j]]@G[ref,J[j]].T); 
            if n in align: r=r@align[n]
            if n in('spine03','spine01','neck01','head') and torso<1: r=np3(Quaternion((1,0,0,0)).slerp(quat(r),torso if n.startswith('spine') else torso*.3).to_matrix())
            D[n]=r
        out.append((D,Hh@(P[i,0]-P[ref,0])*sc))
    return out,sc,np.linalg.norm(way[:2])*sc/((b-a)*f.dt),f
def feet(rig,D,pos):
    """Lowest point of the boots for one frame."""
    lo=9
    for s in 'LR':
        h=np.array(rig.H['root'])+pos+D['root']@np.array(rig.H['upperleg01.'+s]-rig.H['root']); k=h+D['upperleg01.'+s]@np.array(rig.H['lowerleg01.'+s]-rig.H['upperleg01.'+s]); a=k+D['lowerleg01.'+s]@np.array(rig.H['foot.'+s]-rig.H['lowerleg01.'+s]); 
        for q in((0,-.165,-.085),(0,.055,-.085)): lo=min(lo,(a+D['foot.'+s]@np.array(q))[2])
    return lo
def dist(x,y): return sum(np.linalg.norm(x[0][n]-y[0][n])**2 for n in('upperleg01.L','upperleg01.R','lowerleg01.L','lowerleg01.R','foot.L','foot.R'))
def slerp(a,b,t): return np3(quat(a).slerp(quat(b),t).to_matrix())
def loop(fr,lo,hi):
    """Finds the best full stride and closes it without a jump."""
    best=min(((dist(fr[i],fr[i+n])+dist(fr[i+1],fr[i+n+1]),i,n) for n in range(lo,hi) for i in range(0,len(fr)-n-4)),key=lambda t:t[0]); _,i,n=best; cut=[(dict(d),p.copy()) for d,p in fr[i:i+n]]; k=max(3,n//5)
    for j in range(k):   # the last frames glide into what came before the first
        t=(j+1)/(k+1); e=n-k+j
        if i-k+j>=0:
            src=fr[i-k+j]; cut[e]=({b:slerp(cut[e][0][b],src[0][b],t) for b in cut[e][0]},cut[e][1]*(1-t)+(src[1]+(fr[i+n][1]-fr[i][1]))*t)
    print('  stride',n,'frames, match',round(best[0],3)); return cut
def finish(rig,fr,ground=True,still=True,keep_low=None):
    base=np.array([p for _,p in fr]); xy=base[:,:2].copy()
    if still: t=np.linspace(0,1,len(fr),endpoint=False)[:,None]; drift=(xy[-1]-xy[0])*len(fr)/max(1,len(fr)-1); xy=xy-xy[0]-drift*t; xy-=xy.mean(0)
    else: xy=xy-xy[0]
    out=[]; low=[feet(rig,D,np.array([0,0,p[2]])) for D,p in fr]
    off=np.array(low) if ground else np.full(len(fr),np.percentile(low,8))
    if ground: k=np.ones(5)/5; off=np.convolve(np.concatenate([off[-2:],off,off[:2]]),k,'valid')
    for (D,p),a,o in zip(fr,xy,off): out.append((D,np.array([a[0],a[1],p[2]-o])))
    return out
def posed(rig,make):
    """A still pose from our own pose tools, as the same kind of frame."""
    import copy
    p=rig.p; old={n:m.copy() for n,m in p.G.items()}
    for n in p.G: p.G[n]=rig.G0[n].copy()
    make(p); D={n:np3((p.G[n]@rig.G0[n].inverted()).to_quaternion().to_matrix()) for n in p.G}; pos=np.array(p.H('root')-rig.H['root']); p.G.update(old); return D,pos
def stand(p,hip,l,r,lk,rk,lean=0,yaw=0,lf=None,rf=None):
    p.move('root',Vector((0,hip[0],hip[1]))); p.rot('root',(0,0,1),yaw)
    if lean: p.rot('root',(1,0,0),lean)
    for s,g,k,f in(('L',l,lk,lf),('R',r,rk,rf)):
        keepq=p.G['foot.'+s].copy(); p.limb('upperleg01.'+s,'lowerleg01.'+s,'foot.'+s,Vector(g),Vector(k)); 
        q=(p.G['foot.'+s]@rig.G0['foot.'+s].inverted()).to_quaternion().inverted(); p.turn('foot.'+s,q)
        if f is not None: p.rot('foot.'+s,(1,0,0),f)
rig=None
def local(rig,fr):
    """Body turns to each bone's own channel values: {bone: [quaternion]}, and the root's place."""
    R={n:None for n in rig.H}; return fr
def build():
    global rig; rig=Rig(); C={}; info={}; A=rig.H['foot.L']; B_=rig.H['foot.R']
    def cyc(name,src,a,b,lo,hi,**k): fr,sc,sp,f=recorded(rig,src,a,b,**k); c=finish(rig,loop(fr,lo,hi),ground=name!='run'); C[name]=c; info[name]=round(sp*1,3); print(name,len(c),'frames, speed',round(sp,2))
    cyc('walk','07_01',1,316,24,44); cyc('run','09_01',1,148,16,26,torso=.30); cyc('crouchwalk','136_09',300,800,26,70,torso=.25)
    def fall(name,src,a,b,turn): fr,sc,sp,f=recorded(rig,src,a,b,arms=True,torso=1,turn=turn); lowz=[min(feet(rig,D,p),min((np.array(rig.H['root'])+p)[2]-.13,9)) for D,p in fr]; base=fr[0][1].copy(); z0=feet(rig,fr[0][0],np.array([0,0,fr[0][1][2]])); C[name]=[(D,np.array([p[0]-base[0],p[1]-base[1],p[2]-z0])) for D,p in fr]; print(name,len(fr),'end hip',round(float(rig.H['root'][2]+C[name][-1][1][2]),2))
    f=Bvh(glob.glob('/tmp/art/cmu/data/*/90_18.bvh')[0]); y=f.P[:,0,1]; print('rug fall hip',np.round(y[1::20],1)); f=Bvh(glob.glob('/tmp/art/cmu/data/*/90_16.bvh')[0]); print('face fall hip',np.round(f.P[1::30,0,1],1))
    C['idle']=[posed(rig,lambda p:stand(p,(0,-.012),A+Vector((.035,-.06,0)),B_+Vector((-.05,.07,0)),(.28,-2,.5),(-.35,-2,.5)))]*2
    C['crouch']=[posed(rig,lambda p:stand(p,(.02,-.42),(.13,-.24,A.z),(-.13,.24,A.z+.035),(.24,-2,.55),(-.42,-2,.30),lean=9,rf=-32))]*2
    C['slide']=[posed(rig,lambda p:stand(p,(.10,-.70),(.10,-.78,A.z+.035),(-.20,-.20,A.z-.01),(.14,-2,1.1),(-.9,-1.2,.9),lean=-26,lf=28,rf=-20))]*2
    C['jump']=[posed(rig,lambda p:stand(p,(0,0),A+Vector((.02,-.16,.24)),B_+Vector((-.02,.18,.14)),(.2,-2,.8),(-.2,-2,.6),lean=6,lf=-18,rf=-24))]*2
    return C,info,fall
if __name__=='__main__':
    C,info,fall=build(); print(info)
