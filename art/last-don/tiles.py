"""Original tiling textures, made from filtered noise. Detail map: R brightness, G roughness, B second colour."""
import numpy as np, cv2
from PIL import Image
from scipy import ndimage as nd
OUT='/tmp/art/out/'; R=np.random.default_rng(5)
def fbm(n,lo,hi,slope=1.6,ax=1,ay=1,seed=None):
    """Seamless noise with waves between lo and hi per tile; 0..1."""
    r=np.random.default_rng(seed) if seed is not None else R
    f=np.fft.fft2(r.standard_normal((n,n))); k=np.fft.fftfreq(n)*n; kx,ky=np.meshgrid(k*ax,k*ay); d=np.hypot(kx,ky); a=np.where((d>=lo)&(d<=hi),1/np.maximum(d,1)**slope,0); x=np.real(np.fft.ifft2(f*a)); x-=x.mean(); x/=x.std()+1e-9; return np.clip(x*.2+.5,0,1)
S=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
def normal(h,strength):
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*strength; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*strength; z=1/np.sqrt(gx*gx+gy*gy+1); return np.stack([-gx*z*.5+.5,gy*z*.5+.5,z*.5+.5],-1)
def blur(x,s): return nd.gaussian_filter(x,s,mode='wrap')
def save(name,det,nrm,q=88):
    im=lambda a:Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8')); im(det).save(f'{OUT}t_{name}.webp',quality=q,method=6); im(nrm).save(f'{OUT}t_{name}_n.webp',quality=q+2,method=6)
def cracks(n,cells,w,seed):
    r=np.random.default_rng(seed); p=r.random((cells,2)); y,x=np.mgrid[0:n,0:n]/n; x=x+(fbm(n,2,20,1.2,seed=seed+1)-.5)*.10; y=y+(fbm(n,2,20,1.2,seed=seed+2)-.5)*.10; d1=np.full((n,n),9.);d2=d1.copy()
    for px,py in p:
        dx=np.abs(x-px);dx=np.minimum(dx,1-dx);dy=np.abs(y-py);dy=np.minimum(dy,1-dy);d=np.hypot(dx,dy); m=d<d1; d2=np.where(m,d1,np.minimum(d2,d)); d1=np.where(m,d,d1)
    return S(w,0,d2-d1)
def plaster(n=1024):
    big=fbm(n,1,6,1.1,seed=1); fine=fbm(n,20,300,.9,seed=2); mid=fbm(n,5,40,1.2,seed=3); trowel=fbm(n,4,60,1.3,ax=.35,seed=4)
    lost=S(.635,.655,big*.72+mid*.28+.03*(fine-.5)); edge=np.clip(blur(lost,2.2)*1.0-lost,0,1); cr=cracks(n,9,.0045,8)*S(.42,.6,fbm(n,1,4,1,seed=9))
    h=.5+.10*(trowel-.5)+.05*(fine-.5)-lost*(.16-.20*(fbm(n,12,120,1,seed=6)-.5))-cr*.10; b=.5*(.72+.34*S(.25,.75,fbm(n,1,9,1.2,seed=7))+.16*(mid-.5)*2+.07*(fine-.5)*2)*(1-.55*cr)*(1+edge*.35)
    save('plaster',np.stack([b,.82-.10*big+.1*lost,lost],-1),normal(h,26))
def stone(n=1024):
    pits=S(.60,.72,fbm(n,18,120,.8,seed=11)); mid=fbm(n,3,30,1.2,seed=12); fine=fbm(n,40,400,.7,seed=13); layer=fbm(n,2,60,1.2,ay=.25,seed=14); moss=S(.56,.72,fbm(n,2,16,1.1,seed=15))
    h=.5+.16*(mid-.5)+.10*(fine-.5)+.1*(layer-.5)-.10*pits; b=.5*(.70+.34*mid+.16*(fine-.5)*2+.14*(layer-.5)*2)*(1-.42*pits); save('stone',np.stack([b,.74+.16*fine,moss*.8],-1),normal(h,17))
def paving(n=1024):
    """Worn stone setts, three metres to a tile."""
    rows=15; d=np.full((n,n),9.); tone=np.zeros((n,n)); tilt=np.zeros((n,n)); y,x=np.mgrid[0:n,0:n]/n; r=np.random.default_rng(21); wob=(fbm(n,3,24,1.2,seed=22)-.5)*.008; xx=(x+wob)%1; yy=(y+(fbm(n,3,24,1.2,seed=23)-.5)*.006)%1
    for i in range(rows):
        cols=r.integers(8,12); e=np.cumsum(r.uniform(.7,1.3,cols)); e=np.concatenate([[0],e/e[-1]]); o=r.random(); u=(xx+o)%1; v=yy*rows-i; inr=(v>=0)&(v<1)
        for k in range(cols):
            m=inr&(u>=e[k])&(u<e[k+1]); ax,ay=np.minimum(u-e[k],e[k+1]-u),np.minimum(v,1-v)/rows; rr=.015; dd=np.where((ax<rr)&(ay<rr),rr-np.hypot(rr-ax,rr-ay),np.minimum(ax,ay)); d=np.where(m,dd,d); tone=np.where(m,r.uniform(0,1),tone); tilt=np.where(m,(u-e[k])*r.uniform(-1,1)+(v/rows)*r.uniform(-1,1),tilt)
    fine=fbm(n,30,400,.8,seed=24); mid=fbm(n,5,50,1.1,seed=25); big=fbm(n,1,5,1.1,seed=26); k=S(.0002,.0062,d+.003*(mid-.5)); dome=np.sqrt(np.clip(d/.021,0,1)); chips=S(.66,.74,mid)*.3
    h=.16+k*.26+.34*dome+.55*tilt+.10*(mid-.5)+.045*(fine-.5)-chips*.08; b=.5*(.55+.50*tone*.6+.26*mid+.12*(fine-.5)*2)*(.42+.58*k)*(.84+.3*big); save('paving',np.stack([b,.66+.2*fine*.8+.12*(1-k),1-k],-1),(lambda q:np.concatenate([q[...,:2],np.clip(h,0,1)[...,None]],-1))(normal(blur(h,.6),17)),90)
    Image.fromarray((np.clip(h,0,1)*255).astype('uint8')).save(OUT+'t_paving_h.png'); return h
def wood(n=512):
    g=fbm(n,2,200,1.0,ax=10,ay=1,seed=31); g2=fbm(n,2,40,1.1,ax=16,seed=32); big=fbm(n,1,6,1,seed=33); knots=cracks(n,1,.0,34)*0; split=S(.70,.76,fbm(n,6,90,.9,ax=22,seed=35)); h=.5+.22*(g-.5)+.12*(g2-.5)-.20*split
    save('wood',np.stack([.5*(.62+.55*g+.25*(g2-.5)+.2*(big-.5))*(1-.6*split),.72+.2*g,S(.5,.75,big)*.55],-1),normal(h,14))
def metal(n=1024):
    big=fbm(n,1,7,1,seed=41); mid=fbm(n,6,60,1,seed=42); fine=fbm(n,40,400,.7,seed=43); run=blur(S(.63,.70,big*.45+mid*.55),0.1); drip=run.copy()
    for s in(10,26,60): drip=np.maximum(drip,np.roll(nd.uniform_filter1d(run,s,axis=0,mode='wrap',origin=0),s//2,0)*.55)
    chip=S(.655,.675,mid*.62+big*.30+fine*.08+.005); dent=fbm(n,1,5,1.4,seed=44); h=.5+.10*(dent-.5)-.06*chip+.05*(fine-.5)*(.2+chip); rust=np.clip(chip+.42*drip*S(.35,.8,mid),0,1)
    save('metal',np.stack([.5*(.78+.28*big+.10*(mid-.5)*2+.06*(fine-.5)*2)*(1-.2*drip),.42+.14*mid+.38*chip,rust],-1),normal(h,18))
def soft(n=512):
    t=np.linspace(0,1,n,endpoint=False); X,Y=np.meshgrid(t,t); tw=.5+.5*np.sin(2*np.pi*(X*40+Y*40)); w2=.5+.5*np.sin(2*np.pi*(X*40-Y*40)); m=fbm(n,2,30,1.1,seed=51); h=.5+.14*np.maximum(tw,w2)+.1*(m-.5); save('soft',np.stack([.5*(.55+.35*np.maximum(tw,w2)+.35*m),np.full((n,n),.86),np.zeros((n,n))],-1),normal(h,9))
def ripples(n=256,frames=1):
    """Little round waves from drops, for the puddles: normal in RG, and a phase in B."""
    r=np.random.default_rng(61); y,x=np.mgrid[0:n,0:n]/n; out=np.zeros((n,n,3)); out[...,:2]=.5; best=np.full((n,n),9.)
    for _ in range(46):
        px,py,ph=r.random(3); rad=r.uniform(.05,.105); dx=(x-px+.5)%1-.5; dy=(y-py+.5)%1-.5; d=np.hypot(dx,dy)/rad; m=(d<1)&(d<best); best=np.where(m,d,best); out[...,0]=np.where(m,dx/(d*rad+1e-6)*.5+.5,out[...,0]); out[...,1]=np.where(m,dy/(d*rad+1e-6)*.5+.5,out[...,1]); out[...,2]=np.where(m,ph,out[...,2])
    a=np.where(best<1,1-best,0); Image.fromarray((np.clip(np.concatenate([out,a[...,None]],-1),0,1)*255).astype('uint8'),'RGBA').save(OUT+'t_ripples.png')
def water(n=512):
    h=fbm(n,2,60,1.25,seed=71); im=normal(h,16); Image.fromarray((im*255).astype('uint8')).save(OUT+'t_water.webp',quality=90)
if __name__=='__main__':
    plaster();stone();paving();wood();metal();soft();ripples();water()
    A=[np.asarray(Image.open(f'{OUT}t_{k}.webp').convert('RGB').resize((400,400))) for k in('plaster','stone','paving','wood','metal')]; B=[np.asarray(Image.open(f'{OUT}t_{k}_n.webp').convert('RGB').resize((400,400))) for k in('plaster','stone','paving','wood','metal')]
    Image.fromarray(np.vstack([np.hstack(A),np.hstack(B)])).save(OUT+'tiles.jpg')
