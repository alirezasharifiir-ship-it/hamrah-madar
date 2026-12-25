from body import *
import sys
from scipy.spatial import cKDTree
FL=-8.18
def fuse(S,n,m,vx,it,wr):
    import bmesh
    dg=bpy.context.evaluated_depsgraph_get();bm=bmesh.new()
    for o in S:bm.from_mesh(o.evaluated_get(dg).to_mesh())
    me=bpy.data.meshes.new(n);bm.to_mesh(me);me.materials.append(m)
    for o in S:bpy.data.objects.remove(o)
    o=bpy.data.objects.new(n,me);bpy.context.collection.objects.link(o)
    x=o.modifiers.new('r','REMESH');x.mode='VOXEL';x.voxel_size=vx;x.use_smooth_shade=True
    x=o.modifiers.new('s','SMOOTH');x.iterations=it;x.factor=.5
    x=o.modifiers.new('w','DISPLACE');tx=bpy.data.textures.new('n','CLOUDS');tx.noise_scale=.09;x.texture=tx;x.strength=wr;x.mid_level=.5
def dress(O,H,Rh):
    y=V[:,1]; ce=lambda f:V[f].mean(0)
    B=G('body');T=G('helper-tights')
    eye=J['eye.L____head'] if 'eye.L____head' in J else HD['eye.L'];ey=eye[1]
    skin=mat('skin','e3b08d',.55,.12)
    hand=lambda c:abs(c[0])>3.75 and c[1]>-1
    face=lambda c:c[1]>5.35 and c[2]>.35
    mesh('skin',O,[f for f in B if hand(ce(f)) or face(ce(f))],skin,sub=1)
    # face details
    for s in 'lr':
        E=G('helper-%s-eye'%s);u=sorted({i for f in E for i in f});c=V[u].mean(0);r=np.linalg.norm(V[u]-c,axis=1).max()
        ir=[f for f in E if np.hypot(*(ce(f)-c)[:2])<r*.48 and ce(f)[2]>c[2]];ii=set(map(tuple,ir))
        mesh('eye',O,[f for f in E if tuple(f) not in ii],mat('eyew','f4eee9',.2));mesh('iris',O,ir,mat('iris','3a2418',.2))
        for k in('1','2'):mesh('lash',O,G('helper-%s-eyelashes-%s'%(s,k)),mat('lash','2a1a14'),sub=0)
    # brows: strip on the face surface
    ids=sorted({i for f in B for i in f});ids=[i for i in ids if V[i][1]>6 and V[i][2]>.6];K=cKDTree(V[ids][:,:2])
    for sg in(1,-1):
        cu=bpy.data.curves.new('br','CURVE');cu.dimensions='3D';cu.bevel_depth=.0032;sp=cu.splines.new('POLY');pts=[]
        for t in np.linspace(0,1,9):
            x=abs(eye[0])-.2+.5*t;yy=ey+.23+.035*math.sin(t*2.6)-.03*t;d,j=K.query([sg*x,yy],3);z=np.average(V[np.array(ids)[j]][:,2],weights=1/(d+.01));pts.append(H['head']+Rh@(np.array([sg*x,yy,z+.02])-HD['head']))
        sp.points.add(8)
        for q,p,w in zip(sp.points,b3(np.array(pts)),(.6,1,1.1,1.1,1,.9,.8,.6,.3)):q.co=(*p,1);q.radius=w
        o=bpy.data.objects.new('br',cu);cu.materials.append(mat('brow','3b2820'));bpy.context.collection.objects.link(o)
    ow={}
    for k,L in W.items():
        if k.startswith('oris'):
            for i,w in L:ow[int(i)]=ow.get(int(i),0)+w
    mc=J['jaw____tail'] if 'jaw____tail' in J else None
    lip=[f for f in B if np.mean([ow.get(i,0) for i in f])>.75]
    mesh('lip',O,lip,mat('lip','c9807a',.45),out=.0006,sub=1)
    tun=mat('tunic','b9607f',.85);pan=mat('pants','4a4560',.85);sho=mat('shoe','f2ece6',.6)
    leg=lambda c:c[1]<HEM+.7 and abs(c[0])<3
    mesh('pants',O,[f for f in T if leg(ce(f)) and ce(f)[1]>-7.7],pan,out=.02,smooth=6,sub=2)
    mesh('shoe',O,[f for f in T if ce(f)[1]<-7.35],sho,out=.014,smooth=3,sub=2)
    top=mesh('top',O,[f for f in T if ce(f)[1]>-.9 and not(ce(f)[1]>5.2)],tun,out=.014,smooth=8,sub=1,thick=.02)
    sk_=mesh('sk',O,[f for f in G('helper-skirt') if ce(f)[1]>HEM],tun,out=.012,smooth=6,sub=1,thick=.02);fuse([top,sk_],'tunic',tun,.0085,10,.004)
    # headscarf: head shell without the face, neck and a drape over the shoulders, fused into one cloth
    oval=lambda c:((c[0]/.66)**2+((c[1]-(ey-.14))/1.0)**2)<1 and c[2]>.55
    sc=[f for f in B if ce(f)[1]>5.0 and abs(ce(f)[0])<1.4 and not oval(ce(f)) and not(ce(f)[2]>.75 and ce(f)[1]>ey-1.0 and ce(f)[1]<ey+.55 and abs(ce(f)[0])<.5)]
    dr=[f for f in T if ce(f)[1]>4.05 and abs(ce(f)[0])<1.75]
    S=[mesh('sc',O,sc,mat('scarf','2f7a78',.8),out=.03,smooth=12,sub=1,thick=.022),mesh('dr',O,dr,mat('scarf','2f7a78',.8),out=.045,smooth=10,sub=1,thick=.02)]
    fuse(S,'scarf',mat('scarf','2f7a78',.8),.009,14,.012)
def prim(kind,loc,sc,m,rotx=0):
    if kind=='sphere':bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=32)
    else:bpy.ops.mesh.primitive_cube_add()
    o=bpy.context.object;o.location=b3(np.array(loc,float));o.scale=(sc[0]/10,sc[2]/10,sc[1]/10);o.data.materials.append(m)
    if kind=='sphere':bpy.ops.object.shade_smooth()
    else:x=o.modifiers.new('b','BEVEL');x.width=.01;x.segments=3
    return o
X=(1,0,0);BG='fbeeee'
def rx(d):return('rot',X,d)
def fingers(P):
    for s in 'LR':
        for f in range(2,6):
            for k in(1,2,3):P['finger%d-%d.%s'%(f,k,s)]=('curl',12)
    return P
def pz(n):
    r=(0,0,0);P={};ex=[];hem=-3.3;view=(-4,1.6,2.6)
    if n=='walk':
        r=(0,-.22,0)
        P={'upperleg01.L':('ik','lowerleg01.L','foot.L',(1.0,-7.0,2.1),(0.1,0,1)),'upperleg01.R':('ik','lowerleg01.R','foot.R',(-.9,-6.55,-2.0),(-.1,0,1)),
           'foot.L':('rot',X,-14),'foot.R':('rot',X,34),
           'upperarm01.R':('ik','lowerarm01.R','wrist.R',(-2.35,.1,2.0),(-.6,-.6,-1)),'upperarm01.L':('ik','lowerarm01.L','wrist.L',(2.3,.6,-1.7),(.6,-.3,-1)),'spine03':rx(3)}
    if n=='cat':
        r=(0,-3.75,-2.4);hem=-2.4
        P={'root':rx(22),'spine05':rx(18),'spine04':rx(25),'spine03':rx(22),'spine02':rx(10),'spine01':rx(2),'neck01':rx(14),'neck02':rx(10),'head':rx(10)}
        for s,g in(('L',1),('R',-1)):
            P['upperleg01.'+s]=('ik','lowerleg01.'+s,'foot.'+s,(g*1.0,-7.75,-6.0),(0,-1,.25));P['foot.'+s]=('aim','toe1-1.'+s,(0,-.12,-1))
            P['upperarm01.'+s]=('ik','lowerarm01.'+s,'wrist.'+s,(g*1.6,-7.45,1.9),(g*.4,0,-1));P['wrist.'+s]=('hand',(g*.05,-.12,1),(0,-1,0))
    if n=='ball':
        r=(0,-3.0,-.4);hem=-2.6
        P={'root':rx(4)}
        for s,g in(('L',1),('R',-1)):
            P['upperleg01.'+s]=('ik','lowerleg01.'+s,'foot.'+s,(g*2.0,-7.5,3.3),(g*.35,.55,1));P['foot.'+s]=('aim','toe1-1.'+s,(g*.3,-.42,1))
            P['upperarm01.'+s]=('ik','lowerarm01.'+s,'wrist.'+s,(g*1.75,-2.35,2.0),(g*1,-.2,-.9));P['wrist.'+s]=('hand',(g*.1,-.3,1),(0,-1,-.2))
        ex=[('sphere',(0,FL+2.25,-.5),(3.0,2.28,3.0),'6fa8bd')]
    if n=='lean':
        r=(0,-.4,0);
        P={'root':rx(20),'spine04':rx(4),'spine02':rx(5),'neck01':rx(8),'head':rx(10)}
        for s,g in(('L',1),('R',-1)):
            P['upperleg01.'+s]=('ik','lowerleg01.'+s,'foot.'+s,(g*1.25,-7.5,-.5+(g*.0)),(g*.2,0,1));P['foot.'+s]=('aim','toe1-1.'+s,(g*.15,-.42,1))
            P['upperarm01.'+s]=('aim','lowerarm01.'+s,(g*.12,-.25,1));P['lowerarm01.'+s]=('aim','wrist.'+s,(-g*.4,.9,.1));P['wrist.'+s]=('hand',(-g*.25,1,.05),(0,0,1))
    if n=='calf':
        r=(0,-.9,0)
        P={'root':rx(14),'spine04':rx(2),'neck01':rx(-4),'head':rx(-4),
           'upperleg01.R':('ik','lowerleg01.R','foot.R',(-1.0,-7.5,1.9),(-.1,0,1)),'upperleg01.L':('aim','lowerleg01.L',(.02,-.87,-.49)),'lowerleg01.L':('aim','foot.L',(.02,-.87,-.49)),
           'foot.R':('aim','toe1-1.R',(-.05,-.42,1)),'foot.L':('aim','toe1-1.L',(.05,-.42,1))}
        for s,g in(('L',1),('R',-1)):
            P['upperarm01.'+s]=('ik','lowerarm01.'+s,'wrist.'+s,(g*1.5,4.0,5.6),(g*.7,-1,0));P['wrist.'+s]=('hand',(0,1,.1),(0,0,1))
    return r,P,ex,hem,view
if __name__=='__main__':
    n=sys.argv[1];q=len(sys.argv)>2
    r,P,ex,HEM,view=pz(n);reset();O,H=pose(P,r)
    if n=='cat':
        for s in 'LR':a=list(P['upperarm01.'+s]);a[3]=(H['upperarm01.'+s][0],-7.6,H['upperarm01.'+s][2]);P['upperarm01.'+s]=tuple(a)
        O,H=pose(P,r);print('shoulder',H['upperarm01.L'],'wrist',H['wrist.L'],'hip',H['upperleg01.L'],'reach',np.linalg.norm(HD['lowerarm01.L']-HD['upperarm01.L'])+np.linalg.norm(HD['wrist.L']-HD['lowerarm01.L']))
    rh=nz(np.eye(3)[0]);import body
    A=np.stack([J['head____head'],J['head____tail']]) if 'head____head' in J else None
    idx=[x[0] for x in W['head'] if x[1]>.98];a=V[idx]-V[idx].mean(0);b=O[idx]-O[idx].mean(0);U,_,Vt=np.linalg.svd(a.T@b);Rh=(U@Vt).T
    dress(O,H,Rh)
    if n in('lean','calf'):w=O[:13380][:,2].max()+.2;ex=[('cube',(0,.4,w),(3.4,8.6,.3),'e9cfbb')]
    for k,l,s,c in ex:prim(k,l,s,mat('x'+c,c,.45))
    lo=min(O[sorted({i for f in G('helper-tights') for i in f})][:,1].min(),FL)
    u=sorted({i for f in G('helper-tights') for i in f});print(n,'lowest',O[u][:,1].min().round(2),'z',O[u][:,2].min().round(2),O[u][:,2].max().round(2),'handmax z',O[:13380][:,2].max().round(2))
    prim('cube',(0,FL-.35,0),(900,.3,900),mat('floor',BG,.95)).is_shadow_catcher=True;bpy.context.scene.render.film_transparent=True
    bb=O[u];c=(bb.max(0)+bb.min(0))/2;top=O[:13380][:,1].max();cy=(top+FL)/2-.1;cz=c[2]+(1 if n=='calf' else .8 if n=='lean' else 0)
    look=b3(np.array([0,cy,cz]));sc=max((top-FL)*1.17,0)/10*600/550
    if n=='cat':sc=max(sc,1.5)
    scene(n+'.png',tuple(look+b3(np.array([-52,14,-16. if n in('lean','calf') else 10. if n=='cat' else 24.]))),tuple(look),sc,(450,412) if q else (720,660),24 if q else 40)
