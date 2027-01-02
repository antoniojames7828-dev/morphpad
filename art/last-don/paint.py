"""The far shore across the water, and where puddles lie."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from tiles import fbm, S, blur
OUT='/tmp/art/out/'; r=np.random.default_rng(9)
def coast(W=4096,H=384):
    """Hills, an old town climbing them, a lighthouse and cranes; night-blue, with small warm lights."""
    im=Image.new('RGBA',(W,H),(0,0,0,0)); x=np.arange(W)
    def ridge(seed,base,amp,wide,far):
        h=np.zeros(W); q=np.random.default_rng(seed)
        for k in range(1,26): h+=np.sin(2*np.pi*(k*x/W)+q.random()*7)*q.normal()/k**1.15
        h=base+amp*(h/abs(h).max())
        return h
    for seed,base,amp,c in((3,H*.34,H*.24,(60,73,86)),(5,H*.22,H*.17,(44,54,65))):
        h=ridge(seed,base,amp,0,0); d=ImageDraw.Draw(im); d.polygon([(0,H)]+[(int(i),int(H-h[i])) for i in range(0,W,2)]+[(W,H)],fill=c+(255,))
    d=ImageDraw.Draw(im); h2=ridge(5,H*.22,H*.17,0,0)
    lights=[]
    for cx,wd in((700,520),(1750,360),(2900,680),(3700,300)):   # towns
        for _ in range(int(wd*.55)):
            px=int(cx+r.normal()*wd*.42)%W; t=r.random()**1.5; py=H-int(h2[px]*t*.85)-4; w=int(r.integers(9,22)); hh=int(r.integers(8,24)); g=int(r.integers(-7,12)); c=(40+g,47+g,55+g) ; d.rectangle((px,py-hh,px+w,H),fill=c+(255,)); 
            if r.random()<.55: d.polygon([(px-1,py-hh),(px+w/2,py-hh-4),(px+w+1,py-hh)],fill=(33+g,38+g,44+g,255))
            for _ in range(int(r.integers(0,4))):
                if r.random()<.36: lights.append((px+int(r.integers(2,max(3,w-2))),py-hh+int(r.integers(3,max(4,hh)))))
        tx=cx+int(wd*.1); ty=H-int(h2[tx%W]*.8); d.rectangle((tx,ty-58,tx+13,H),fill=(36,43,51,255)); d.polygon([(tx-2,ty-58),(tx+6,ty-80),(tx+15,ty-58)],fill=(30,36,43,255)); lights.append((tx+6,ty-47))
    for cx in(1180,1290,2310):   # harbour cranes
        c=(30,36,43,255); b=H-8; d.line((cx,b,cx+10,b-118),fill=c,width=4); d.line((cx+36,b,cx+26,b-118),fill=c,width=4); d.line((cx+4,b-45,cx+32,b-45),fill=c,width=3); d.line((cx-26,b-112,cx+150,b-122),fill=c,width=6); d.line((cx+18,b-165,cx+150,b-122),fill=c,width=2); d.line((cx+18,b-165,cx-26,b-112),fill=c,width=2); d.line((cx+18,b-118,cx+18,b-165),fill=c,width=4); d.line((cx+118,b-119,cx+118,b-70),fill=c,width=1); lights+= [(cx+18,b-166)]
    d.rectangle((2440,H-16,2900,H),fill=(27,32,38,255)); d.polygon([(2478,H-14),(2482,H-104),(2496,H-104),(2500,H-14)],fill=(52,58,63,255)); d.rectangle((2480,H-116,2498,H-104),fill=(30,35,40,255))   # breakwater and lighthouse
    for i in range(0,W,170): lights.append((i+int(r.integers(0,120)),H-int(r.integers(6,16))))
    glow=Image.new('RGB',(W,H)); g=ImageDraw.Draw(glow)
    for px,py in lights: w=r.random(); c=(255,int(168+50*w),int(86+80*w)); g.rectangle((px,py,px+2,py+3),fill=c)
    g.ellipse((2483,H-115,2495,H-105),fill=(255,236,190)); big=np.asarray(glow.filter(ImageFilter.GaussianBlur(7)),'f')*1.3+np.asarray(glow.filter(ImageFilter.GaussianBlur(2)),'f')*1.1+np.asarray(glow,'f')
    a=np.asarray(im,'f').copy(); haze=np.array([58,70,82],'f'); t=np.linspace(0,1,H)[:,None,None]**2*.5; a[...,:3]=a[...,:3]*(1-t)+haze*t; a[...,:3]=np.clip(a[...,:3]+big,0,255); a[...,3]=np.maximum(a[...,3],np.clip(big.max(-1),0,255)); a[...,3]=np.asarray(Image.fromarray(a[...,3].astype('uint8')).filter(ImageFilter.GaussianBlur(.8)))
    Image.fromarray(a.astype('uint8'),'RGBA').save(OUT+'coast.webp',quality=88,method=6)
def puddles(n=512,x0=-10,x1=6.05,y0=-14,y1=10):
    """Blender x to the right, y up. Water level: deep near the middle drain, the wall foot and the rails."""
    X=np.linspace(x0,x1,n)[None,:]; Y=np.linspace(y1,y0,n)[:,None]; a=blur(fbm(n,2,26,1.5,seed=90),1); k=a.copy()
    for px,py,rx,ry,s in((-2.0,-3.2,2.3,1.5,.30),(1.2,1.6,1.8,1.5,.26),(-4.9,1.0,1.3,1.5,.22),(2.6,-6.2,1.7,2.0,.26),(-3.9,-9.0,1.9,1.5,.28),(0,-11.6,2.4,1.1,.25),(4.9,3.6,.9,1.3,.18)): k=k+s*np.exp(-(((X-px)/rx)**2+((Y-py)/ry)**2))
    k=k+.10*np.exp(-((X+6.85)/.35)**2)+.07*np.exp(-((X-3.3)/.14)**2)+.07*np.exp(-((X-4.4)/.14)**2); k=S(.42,.92,k); Image.fromarray((k*255).astype('uint8')).save(OUT+'t_puddles.png',optimize=True)
puddles()
