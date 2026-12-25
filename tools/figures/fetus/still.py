import sys,os,numpy as np
from PIL import Image,ImageFilter
W,H=600,520;Z=560;yy,xx=np.mgrid[0:H,0:W].astype(np.float32);r=np.sqrt(((xx-W/2)/370)**2+((yy-H/2)/330)**2)
rg=np.random.default_rng(1);g=np.clip(1-r,0,1)**1.1;BG=np.stack([58+126*g,20+46*g,24+42*g],-1)
def make(w):
    a=np.asarray(Image.open('wk/%02d.png'%w).convert('RGBA').resize((Z,Z),Image.LANCZOS),np.float32)/255;y=(Z-H)//2;x=(W-Z)//2;P=np.zeros((H,W,4),np.float32);P[:,x:x+Z]=a[y:y+H]
    e=np.minimum.reduce([xx-x,x+Z-1-xx,yy,H-1-yy]);P[...,3]*=np.clip(e/40,0,1)
    gl=np.asarray(Image.fromarray((P[...,3]*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(45)),np.float32)/255
    im=(BG+gl[...,None]*np.array([44,16,12]))*(1-P[...,3:])+P[...,:3]*255*P[...,3:]
    return Image.fromarray(im.clip(0,255).astype(np.uint8))
if __name__=='__main__':
    os.makedirs('out',exist_ok=True);L=[w for w in range(4,43) if os.path.exists('wk/%02d.png'%w)];n=0
    c=8;S=Image.new('RGB',(c*240,-(-len(L)//c)*208))
    for i,w in enumerate(L):
        m=make(w);m.save('out/%d.webp'%w,quality=80,method=6);n+=os.path.getsize('out/%d.webp'%w);S.paste(m.resize((240,208),3),(i%c*240,i//c*208))
    S.save('ws.png');print(len(L),'files',n//1024,'KB')
