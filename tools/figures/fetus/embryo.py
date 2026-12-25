import sys,math,numpy as np
from fetus import ip,shoot,cord,skinmat
from skimage.measure import marching_cubes
def smin(a,b,k):
    h=np.clip(.5+.5*(b-a)/k,0,1);return b*(1-h)+a*h-k*h*(1-h)
def field(w,N=150):
    L=.86;g=np.linspace(-L,L,N,dtype=np.float32);X,Y,Z=np.meshgrid(g,g,g,indexing='ij');ax=np.abs(X)
    def cap(a,b,ra,rb,lat=True):
        a=np.array(a,float);b=np.array(b,float);d=b-a;u=ax if lat else X
        h=np.clip(((u-a[0])*d[0]+(Y-a[1])*d[1]+(Z-a[2])*d[2])/(d@d),0,1)
        return np.sqrt((u-a[0]-h*d[0])**2+(Y-a[1]-h*d[1])**2+(Z-a[2]-h*d[2])**2)-(ra+(rb-ra)*h)
    def ell(c,r):
        q=np.sqrt(((X-c[0])/r[0])**2+((Y-c[1])/r[1])**2+((Z-c[2])/r[2])**2);return (q-1)*min(r)
    I=lambda *T:ip(w,T)
    # back curve in the side plane: angle from the neck (top) round the back to the tail (front, below); -y is the front
    R=.33;a0=math.radians(I((5,62),(7,60),(10,66)));a1=math.radians(-I((5,175),(6,168),(7,140),(8,118),(10,92)))
    st=I((5,0),(7,.03),(10,.16)) # straightening
    T=np.linspace(0,1,15);cy=R*np.cos(a0+(a1-a0)*T)*(1-st);cz=R*np.sin(a0+(a1-a0)*T)*(1+.25*st)
    mid=I((5,.105),(6,.125),(7,.15),(8,.175),(10,.20));tl=I((5,.03),(7,.028),(8,.045),(10,.11))
    rr=np.interp(T,[0,.25,.6,.8,1],[mid*.78,mid,mid*.92,mid*.6,tl])
    d=None
    for i in range(14):
        c=cap((0,cy[i],cz[i]),(0,cy[i+1],cz[i+1]),rr[i],rr[i+1],False);d=c if d is None else smin(d,c,.05)
    # segments along the back, clear in weeks 6 and 7
    am=I((5,.010),(6,.010),(7,.006),(8,0));th=np.arctan2(Z,Y)
    if am>0:d=d-am*np.cos(th*34)*np.exp(-((ax-.055)/.04)**2)*np.clip((np.sqrt(Y*Y+Z*Z)-R)/.05,0,1)*(th<a0)
    # head: brain bulges, bent over the heart
    hr=I((5,.12),(6,.155),(7,.205),(8,.25),(9,.275),(10,.29));hy=cy[0]-hr*I((5,.75),(7,.95),(10,.80));hz=cz[0]+hr*I((5,.15),(7,.25),(8,.45),(10,.70))
    d=smin(d,ell((0,hy,hz),(hr*.84,hr*1.02,hr)),.07)
    d=smin(d,ell((0,hy-hr*.55,hz-hr*I((5,.35),(8,.25),(10,.1))),(hr*.70,hr*.66,hr*.66)),.06)   # forebrain
    d=smin(d,ell((0,hy+hr*.42,hz+hr*.42),(hr*.55,hr*.55,hr*.52)),.07)                            # midbrain and hindbrain
    # face: small, low
    fc=I((6,0),(8,.6),(10,1))
    if fc>0:
        d=smin(d,ell((0,hy-hr*.62,hz-hr*.72),(hr*.42*fc,hr*.36*fc,hr*.34*fc)),.05)
        d=smin(d,ell((0,hy-hr*.98,hz-hr*.55),(hr*.10*fc,hr*.13*fc,hr*.10*fc)),.035)
    # throat arches (weeks 5 to 7)
    ar=I((5,.030),(6.4,.032),(7.1,.0))
    if ar>.016:
        for k in range(3):
            q=(.07,hy+hr*(-.25+.36*k),hz-hr*(.86+.05*k));d=smin(d,cap(q,(.03,q[1]-.05,q[2]-.07),ar,ar*.8),.05)
    # heart, then liver bulge
    hb=I((5,.10),(6,.125),(7,.14),(8,.15),(10,.15));d=smin(d,ell((0,cy[4]-.20,cz[4]-.04),(hb*.95,hb,hb*1.15)),.05)
    # limbs: buds, paddles, then bent arms and legs
    al=I((5.4,0),(6,.05),(7,.13),(8,.20),(9,.27),(10,.33));lw=I((5.4,.02),(6,.042),(8,.045),(10,.040))
    if al>.02:
        s=np.array([mid*.85,cy[4]-.03,cz[4]+.05]);e=s+al*.52*np.array([.40,-.62,-.62]);h=e+al*.50*np.array([-.30,-.92,.20])
        d=smin(d,cap(s,e,lw*1.15,lw),.03);d=smin(d,cap(e,h,lw,lw*.8),.02);d=smin(d,ell2(ax,Y,Z,h,(lw*.62,lw*1.35,lw*1.35)),.02)
        dg=I((7.5,0),(9,.7),(10,1))
        if dg>0:
            for k in range(5):
                an=math.radians(-150+30*k-20);q=h+lw*(1+1.6*dg)*np.array([-.12,math.cos(an)*1.0 if 0 else -abs(math.cos(math.radians(-52+26*k))),math.sin(math.radians(-52+26*k))]);d=smin(d,cap(h,q,lw*.36,lw*.27),.007)
    ll=I((5.8,0),(6.4,.045),(7,.10),(8,.17),(9,.24),(10,.30))
    if ll>.02:
        k=9;s=np.array([mid*.72,cy[k]-.03,cz[k]]);e=s+ll*.52*np.array([.35,-.88,.30]);h=e+ll*.48*np.array([-.35,-.45,-.82])
        d=smin(d,cap(s,e,lw*1.25,lw*1.05),.03);d=smin(d,cap(e,h,lw,lw*.8),.02);d=smin(d,cap(h,h+lw*1.7*np.array([-.1,-.95,.1]),lw*.72,lw*.6),.02)
    er=I((7,0),(8,.018),(10,.034))
    if er>.006:d=smin(d,ell2(ax,Y,Z,(hr*.80,hy+hr*.22,hz-hr*.52),(er*.5,er*.8,er*1.15)),.012)
    eye=dict(p=(hr*.62,hy-hr*.62,hz-hr*.30),r=I((5.5,0),(6,.018),(7,.034),(8,.038),(10,.036)))
    nav=np.array([0,cy[8]-.17-.05,cz[8]+.05])
    return d,g,eye,nav,L
def ell2(ax,Y,Z,c,r):return (np.sqrt(((ax-c[0])/r[0])**2+((Y-c[1])/r[1])**2+((Z-c[2])/r[2])**2)-1)*min(r)
def pmat(bpy,n,c,rough=.35,ss=.6,sc=.05,tr=0):
    m=bpy.data.materials.new(n);m.use_nodes=True;x=m.node_tree.nodes['Principled BSDF'];x.inputs['Base Color'].default_value=(*c,1);x.inputs['Roughness'].default_value=rough;x.inputs['Subsurface Weight'].default_value=ss;x.inputs['Subsurface Radius'].default_value=(1,.4,.3);x.inputs['Subsurface Scale'].default_value=sc;x.inputs['Transmission Weight'].default_value=tr;return m
def render(w,out,phase=0,res=(720,720),samples=24,yaw=-62,pitch=4,N=150):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    d,g,eye,nav,L=field(w,N);v,f,_,_=marching_cubes(d,0,spacing=(g[1]-g[0],)*3);v=v-L
    me=bpy.data.meshes.new('e');me.from_pydata(v.tolist(),[],f[:,::-1].tolist());me.shade_smooth()
    e=ip(w,[(5,0),(10,1)]);c0=np.array([.80,.42,.36])*(1-e)+np.array([.76,.33,.26])*e
    m=skinmat(bpy,8);b=m.node_tree.nodes['Principled BSDF'];b.inputs['Subsurface Weight'].default_value=.8;b.inputs['Subsurface Scale'].default_value=.06;b.inputs['Roughness'].default_value=.36;me.materials.append(m);o=bpy.data.objects.new('e',me);bpy.context.collection.objects.link(o)
    x=o.modifiers.new('s','SMOOTH');x.iterations=4;x.factor=.5
    if eye['r']>.006:
        for s in(1,-1):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,location=(s*eye['p'][0],eye['p'][1],eye['p'][2]));q=bpy.context.object;q.scale=(eye['r'],)*3;q.data.shade_smooth();q.data.materials.append(pmat(bpy,'ey',(.03,.022,.03),.12,0))
    lo,hi=v.min(0),v.max(0);c=(lo+hi)/2;ext=.98*np.linalg.norm(hi-lo)
    cm=pmat(bpy,'c',(.78,.42,.38),.3,.6,.03);cord(bpy,lambda q:np.asarray(q)/1.,nav+[0,.06,0],[nav+np.array(q)*1. for q in((-.10,-.16,-.03),(-.20,-.30,-.30),(-.18,-.30,-.70),(-.1,-.2,-1.3))],cm,r=ip(w,[(5,.032),(10,.024)]),fac=1)
    shoot(bpy,c,ext,out,res,samples,yaw,pitch,.62)
if __name__=='__main__':render(float(sys.argv[1]),sys.argv[2],res=(int(sys.argv[3]),)*2,samples=int(sys.argv[4]))
