import numpy as np, math
class Bvh:
    def __init__(s,path):
        s.names=[];s.par=[];s.off=[];s.ch=[];stack=[];cur=None;L=open(path).read().split('\n');i=0
        while i<len(L):
            t=L[i].split();i+=1
            if not t: continue
            if t[0] in('ROOT','JOINT'): s.names.append(t[1]);s.par.append(stack[-1] if stack else -1);s.off.append(None);s.ch.append([]);cur=len(s.names)-1
            elif t[0]=='End': cur=None
            elif t[0]=='{': stack.append(cur if cur is not None else -9)
            elif t[0]=='}': stack.pop()
            elif t[0]=='OFFSET' and stack[-1]>=0 and cur is not None: s.off[cur]=np.array([float(x) for x in t[1:4]])
            elif t[0]=='CHANNELS': s.ch[cur]=t[2:]
            elif t[0]=='Frames:': n=int(t[1])
            elif t[0]=='Frame': s.dt=float(t[2]); s.data=np.array([[float(x) for x in l.split()] for l in L[i:i+n]]); break
        s.n=len(s.data); s.G=np.zeros((s.n,len(s.names),3,3)); s.P=np.zeros((s.n,len(s.names),3)); c=0
        for j in range(len(s.names)):
            R=np.tile(np.eye(3),(s.n,1,1)); T=np.tile(s.off[j],(s.n,1))
            for ch in s.ch[j]:
                v=s.data[:,c];c+=1
                if 'position' in ch: T[:,'XYZ'.index(ch[0])]=v
                else:
                    a=np.radians(v);co,si=np.cos(a),np.sin(a);M=np.tile(np.eye(3),(s.n,1,1));k='XYZ'.index(ch[0]);p,q=(k+1)%3,(k+2)%3;M[:,p,p]=co;M[:,q,q]=co;M[:,p,q]=-si;M[:,q,p]=si;R=R@M
            if s.par[j]<0: s.G[:,j]=R;s.P[:,j]=T
            else: s.G[:,j]=s.G[:,s.par[j]]@R;s.P[:,j]=s.P[:,s.par[j]]+np.einsum('nij,nj->ni',s.G[:,s.par[j]],T)
if __name__=='__main__':
    import glob,sys
    for f in sorted(glob.glob('/tmp/art/cmu/data/**/*.bvh',recursive=True)):
        b=Bvh(f); h=b.P[:,0]; d=h[1:]; print(f.split('/')[-1],b.n,round(b.dt,4),'hip y',np.round([d[:,1].min(),d[:,1].max()],1),'moved',np.round(d[-1]-d[0],0)); 
    print(b.names)
