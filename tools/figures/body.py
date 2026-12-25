import json,numpy as np,bpy,math
import os
M=os.environ['MAKEHUMAN_DATA'].rstrip('/')+'/'  # the makehuman/data folder of github.com/makehumancommunity/makehuman (assets: CC0)
V=[];F=[];g=None
for l in open(M+'3dobjs/base.obj'):
    if l.startswith('v '):V.append([float(x) for x in l.split()[1:4]])
    elif l[:2] in('g ','o '):g=l.split()[1]
    elif l.startswith('f '):F.append((g,[int(x.split('/')[0])-1 for x in l.split()[1:]]))
V=np.array(V)
def tgt(p,k):
    for l in open(M+'targets/'+p+'.target'):
        s=l.split()
        if len(s)==4 and s[0][0]!='#':V[int(s[0])]+=k*np.array([float(x) for x in s[1:]])
def shape(preg=1.0):
    tgt('macrodetails/caucasian-female-young',.75);tgt('macrodetails/asian-female-young',.25)
    tgt('macrodetails/universal-female-young-averagemuscle-averageweight',1)
    if preg:tgt('stomach/stomach-pregnant-incr',preg)
shape()
sk=json.load(open(M+'rigs/default.mhskel'));J={k:V[v].mean(0) for k,v in sk['joints'].items()}
BN=sk['bones'];HD={b:J[x['head']] for b,x in BN.items()};TL={b:J[x['tail']] for b,x in BN.items()}
ORD=[]
def add(b):
    if b in ORD:return
    if BN[b]['parent']:add(BN[b]['parent'])
    ORD.append(b)
for b in BN:add(b)
W=json.load(open(M+'rigs/default_weights.mhw'))['weights']
def nz(v):v=np.array(v,float);return v/np.linalg.norm(v)
def rot(a,b):
    a,b=nz(a),nz(b);v=np.cross(a,b);c=a@b
    if c<-.99999:
        x=nz(np.cross(a,[1,0,0] if abs(a[0])<.9 else [0,1,0]));return 2*np.outer(x,x)-np.eye(3)
    K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+c)
def axr(ax,deg):
    x=nz(ax);t=math.radians(deg);K=np.array([[0,-x[2],x[1]],[x[2],0,-x[0]],[-x[1],x[0],0]]);return np.eye(3)+math.sin(t)*K+(1-math.cos(t))*K@K
# pose: {bone:('rot',axis,deg)} adds a world rotation; ('aim',endpoint-bone,dir,twist) turns the limb; ('ik',mid,end,target,pole)
def pose(P,root=(0,0,0)):
    R={};H={}
    aims=dict(P)
    for b in ORD:
        p=BN[b]['parent'];Rp=R[p] if p else np.eye(3);H[b]=H[p]+Rp@(HD[b]-HD[p]) if p else HD[b]+np.array(root)
        a=aims.get(b);R[b]=Rp
        if not a:continue
        a=list(a)
        if a[0]=='rot':R[b]=axr(a[1],a[2])@Rp
        if a[0]=='abs':R[b]=a[1]
        if a[0]=='hand':
            s=b[-1];g=1 if s=='L' else -1;f=nz(HD['finger3-1.'+s]-HD[b]);q=nz(np.cross(f,HD['finger2-1.'+s]-HD['finger5-1.'+s]));q=q if q@np.array([-g,-.5,0])>0 else -q
            f2=nz(a[1]);q2=np.array(a[2],float);q2=nz(q2-(q2@f2)*f2);R[b]=np.column_stack([f2,q2,np.cross(f2,q2)])@np.column_stack([f,q,np.cross(f,q)]).T
        if a[0]=='ik':
            _,mid,end,T,pole=a;T=np.array(T,float);A=np.linalg.norm(HD[mid]-HD[b]);B=np.linalg.norm(HD[end]-HD[mid]);d=T-H[b];L=min(np.linalg.norm(d),(A+B)*.999);u=nz(d)
            ca=(A*A+L*L-B*B)/(2*A*L);q=nz(np.array(pole,float)-(np.array(pole,float)@u)*u);e=H[b]+u*A*ca+q*A*math.sqrt(max(0,1-ca*ca))
            aims[mid]=('aim',end,H[b]+u*L-e);a=['aim',mid,e-H[b]]
        if a[0]=='aim':R[b]=rot(Rp@(HD[a[1]]-HD[b] if a[1] in HD else TL[b]-HD[b]),a[2])@Rp
        if a[0]=='curl':R[b]=Rp
        if len(a)>3 and a[0]=='aim':R[b]=axr(a[2],a[3])@R[b]
    O=np.zeros_like(V);S=np.zeros(len(V))
    for b,L in W.items():
        if b not in R:continue
        i=np.array([x[0] for x in L],int);w=np.array([x[1] for x in L]);O[i]+=w[:,None]*((V[i]-HD[b])@R[b].T+H[b]);S[i]+=w
    O[S>0]/=S[S>0][:,None];O[S==0]=V[S==0]
    return O,H
def b3(P):P=np.asarray(P);return np.stack([P[...,0],-P[...,2],P[...,1]],-1)/10
def mat(n,c,r=.6,sss=0,bump=0):
    m=bpy.data.materials.get(n) or bpy.data.materials.new(n);m.use_nodes=True;s=m.node_tree.nodes['Principled BSDF'];s.inputs['Base Color'].default_value=(*[(x/255)**2.2 for x in bytes.fromhex(c)],1);s.inputs['Roughness'].default_value=r;s.inputs['Specular IOR Level'].default_value=.25
    if sss:s.inputs['Subsurface Weight'].default_value=sss;s.inputs['Subsurface Radius'].default_value=(.02,.008,.004)
    return m
def mesh(name,P,faces,m,out=0,sub=1,smooth=0,thick=0):
    u=sorted({i for f in faces for i in f});ix={v:k for k,v in enumerate(u)};me=bpy.data.meshes.new(name);me.from_pydata(b3(P[u]).tolist(),[],[[ix[i] for i in f] for f in faces]);me.materials.append(m);me.shade_smooth()
    o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o)
    if smooth:x=o.modifiers.new('s','SMOOTH');x.iterations=smooth;x.factor=.5
    if out:x=o.modifiers.new('d','DISPLACE');x.strength=out;x.mid_level=0
    if thick:x=o.modifiers.new('t','SOLIDIFY');x.thickness=thick;x.offset=1
    if sub:x=o.modifiers.new('u','SUBSURF');x.levels=x.render_levels=sub
    return o
def G(n):return[f for k,f in F if k==n]
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def scene(out,cam,look,scale,res=(600,550),samples=48):
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=samples;s.cycles.use_denoising=True;s.cycles.max_bounces=5;s.render.resolution_x,s.render.resolution_y=res;s.view_settings.view_transform='AgX' if 0 else 'Standard'
    w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(1,.96,.95,1);w.node_tree.nodes['Background'].inputs[1].default_value=.75
    import mathutils as mu
    def lk(o,a):o.rotation_euler=(mu.Vector(a)-o.location).to_track_quat('-Z','Y').to_euler()
    for loc,e,sz in(((-2.5,-3,3.6),140,3.5),((3,-2,2),60,3),((0,3,3),70,2)):
        l=bpy.data.lights.new('l','AREA');l.energy=e;l.size=sz;o=bpy.data.objects.new('l',l);o.location=loc;s.collection.objects.link(o);lk(o,look)
    c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=scale;o=bpy.data.objects.new('c',c);o.location=cam;s.collection.objects.link(o);lk(o,look);s.camera=o
    s.render.filepath=out;bpy.ops.render.render(write_still=True)
