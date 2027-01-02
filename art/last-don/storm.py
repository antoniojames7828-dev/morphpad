"""Mist over the far town, and storm clouds lit from the west. Writes coast.webp and sky.webp."""
import OpenEXR, numpy as np, sys
from PIL import Image
from scipy import ndimage as nd
from tiles import fbm, S
OUT='/tmp/art/out/'
def enc(x,ex=1.0): x=np.clip(x*ex,0,None); x=x/(1+x*.30)*1.30 if False else x; return np.clip(np.where(x<=.0031308,x*12.92,1.055*np.clip(x,0,None)**(1/2.4)-.055),0,1)
HAZE=np.array([.062,.082,.104])
def coast():
    f=OpenEXR.File(OUT+'shore.exr'); ch={}
    for p in f.parts:
        for k,c in p.channels.items(): ch[k]=c.pixels
    rgb=next((v for k,v in ch.items() if k.endswith('Combined') or k=='RGBA' ),None); z=next(v for k,v in ch.items() if 'Depth' in k or k.endswith('.Z') or k=='Z')
    if rgb is None: pre=[k for k in ch if k.endswith('Combined.R')][0][:-1]; rgb=np.stack([ch[pre+c] for c in 'RGBA'],-1)
    if z.ndim==3: z=z[...,0]
    a=rgb[...,3:4]; c=rgb[...,:3]/np.maximum(a,1e-3); glow=np.clip(c-.9,0,6); bloom=sum(nd.gaussian_filter(glow*a,(s,s,0))*w for s,w in((2.2,1.3),(6,1.1),(16,1.6))); fog=(1-np.exp(-np.clip(z,0,3000)/150))[...,None]; H=c.shape[0]; low=np.linspace(0,1,H)[:,None,None]**3*.30; fog=np.clip(fog+low*(z<200)[...,None],0,.97); c=c*(1-fog)+HAZE*fog+bloom*.5; al=np.clip(a+bloom.max(-1,keepdims=True)*.7*(1-a),0,1); edge=a>.02; col=np.where(edge,c,HAZE+bloom*1.2)
    im=np.concatenate([enc(col),al],-1); Image.fromarray((im*255).astype('uint8'),'RGBA').save(OUT+'coast.webp',quality=90,method=6); print('coast',im.shape)
def sky(W=2048,H=640):
    """Elevation from 0 at the bottom to 90 at the top; the bottom gets more of the picture."""
    n=1024; A=fbm(n,1,90,2.05,seed=301); B=fbm(n,2,200,1.75,seed=302); C=fbm(n,1,12,1.2,seed=303); v=(1-(np.arange(H)+.5)/H)**1.6*math.pi/2; az=(np.arange(W)+.5)/W*2*math.pi-math.pi; el=v[:,None]; dx,dz=np.cos(az)[None]*np.cos(el),np.sin(az)[None]*np.cos(el); dy=np.sin(el)
    def samp(t,k,ox=0,oz=0): p=1/(dy+.10); return nd.map_coordinates(t,[((dz*p*k+oz)%1)*n,((dx*p*k+ox)%1)*n],order=1,mode='wrap')
    w=(samp(C,.05)-.5)*.10; base=lambda ox,oz:samp(A,.085,ox+0,oz)*.62+samp(B,.21,ox*2.4+.3,oz*2.4)*.26+samp(A,.55,ox*6,oz*6+.5)*.12
    d=base(w*0+0,0); d2=base(.016,-.007); d3=base(.045,-.02); d2=nd.gaussian_filter(d2,1.2); lit=np.clip((d-d2)*3.4+(d-d3)*2.0,-.6,1.0); cov=S(.22,.80,d); dark=np.array([.0125,.0165,.0235]); mid=np.array([.062,.078,.098]); hi=np.array([.125,.146,.170]); x=cov[...,None]; col=dark*(1-x)+mid*x; col=col+np.clip(lit,0,1)[...,None]*hi*.85*(.35+.65*x); col*=(1+np.clip(lit,-1,0)*.9)[...,None]
    west=np.clip(dx*.94-dz*.20,0,1)[...,None]**2.2; low=np.exp(-el/.20)[...,None]; gap=S(.56,.34,d)[...,None]*west*np.exp(-((el-.17)/.13)**2)[...,None]; col=col+gap*np.array([.26,.185,.125])*.8+low*west*np.array([.085,.060,.038]); t=np.exp(-el/.085)[...,None]; col=col*(1-t)+(HAZE*(1+west*np.array([.8,.45,.2])))*t
    rain=fbm(1024,2,60,1.1,ay=.10,seed=305); r=nd.zoom(rain,(H/1024,W/1024),order=1)[:H,:W]; col*=(1-.20*(r-.5)*np.exp(-((el-.3)/.25)**2))[...,None]
    Image.fromarray((enc(col,1.6)*255+np.random.default_rng(1).random(col.shape)).clip(0,255).astype('uint8')).save(OUT+'sky.webp',quality=90,method=6)
import math
if __name__=='__main__':
    coast(); sky(); a=Image.open(OUT+'coast.webp'); s=Image.open(OUT+'sky.webp').convert('RGB'); W=2048; w,h=a.size; c=Image.new('RGBA',(w,h),(70,80,91,255)); c.alpha_composite(a); o=Image.new('RGB',(W,640+10+round(h*W/w*1.0))); o.paste(s,(0,0)); o.paste(c.convert('RGB').resize((W,round(h*W/w))),(0,650)); o.save(OUT+'pano.jpg',quality=92)
