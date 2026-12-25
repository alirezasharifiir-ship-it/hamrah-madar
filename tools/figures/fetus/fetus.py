import os,sys,math,numpy as np
HERE=os.path.dirname(os.path.abspath(__file__));SRC=open(os.path.join(HERE,'..','body.py')).read();T=os.environ['MAKEHUMAN_DATA'].rstrip('/')+'/targets/'
WK=20.
def ip(w,T):
    x=[t[0] for t in T];return float(np.interp(w,x,[t[1] for t in T]))
# head enlargement, limb size and fatness by gestational week (from last period)
HS=[(9,1.62),(12,1.44),(16,1.27),(20,1.17),(26,1.09),(32,1.04),(40,1.0)]
LL=[(9,.6),(12,.74),(16,.9),(20,.96),(28,.97),(40,.90)]
FT=[(12,-1.),(20,-1.),(26,-.75),(32,0),(36,.5),(40,.95)]
def load_shape(ns,w):
    V=ns['V'];tg=ns['tgt'];F=ns['F']
    tg('macrodetails/caucasian-female-baby',.5);tg('macrodetails/asian-female-baby',.5)
    f=ip(w,FT);b='macrodetails/universal-female-baby-averagemuscle-'
    tg(b+'averageweight',1-abs(f));tg(b+('maxweight' if f>0 else 'minweight'),abs(f))
    fat(ns,w)
    for s in('left','right'):
        for l in open(T+'expression/units/caucasian/eye-%s-closure.target'%s):
            q=l.split()
            if len(q)==4 and q[0][0]!='#':V[int(q[0])]+=1.0*np.array([float(x) for x in q[1:]])
def fat(ns,w):
    k=ip(w,[(28,0),(40,.75)])
    if k<=0:return
    for a in('l-upperarm','r-upperarm','l-lowerarm','r-lowerarm','l-upperleg','r-upperleg','l-lowerleg','r-lowerleg'):
        for l in open(T+'armslegs/%s-fat-incr.target'%a):
            q=l.split()
            if len(q)==4 and q[0][0]!='#':ns['V'][int(q[0])]+=k*(.85 if 'upperleg' in a else 1.4)*np.array([float(x) for x in q[1:]])
def proportions(ns,w):
    # smooth rest-space edits: head bigger, limbs shorter and thinner early on
    V=ns['V'];W=ns['W'];BN=ns['BN'];J0=ns['jn']()
    par={b:x['parent'] for b,x in BN.items()}
    def under(b,r):
        while b:
            if b==r:return True
            b=par[b]
        return False
    def wt(r):
        a=np.zeros(len(V))
        for b,L in W.items():
            if b in BN and under(b,r):
                for i,x in L:a[int(i)]+=x
        return np.clip(a,0,1)
    h=wt('head');k=J0['head'];hs=ip(w,HS)
    P=V[:]-k;y=np.clip(P[:,1]/ (P[h>.9][:,1].max()),0,1);early=np.clip((hs-1)/.62,0,1)
    s=hs*(1+.22*early*(y-.45))                     # forehead larger than the face
    V[:]+=h[:,None]*(P*(s[:,None]-1))
    ll=ip(w,LL)
    for S in'LR':
        for r,q in(('shoulder01.'+S,ll),('upperleg01.'+S,ll*(.93 if w<20 else 1))):
            a=wt(r);c=J0[r];V[:]+=a[:,None]*((V-c)*(q-1))
def build(w,phase=0.):
    ns={'__name__':'b'}
    s=SRC.replace("shape()\nsk=","shape_fn(globals())\nsk=")
    a,b=s.split("J={k:V[v].mean(0) for k,v in sk['joints'].items()}\n",1)
    b="BN=sk['bones']\nW=json.load(open(M+'rigs/default_weights.mhw'))['weights']\ndef jn():\n    j={k:V[v].mean(0) for k,v in sk['joints'].items()};return {b:j[x['head']] for b,x in BN.items()}\nprop_fn(globals())\nJ={k:V[v].mean(0) for k,v in sk['joints'].items()}\n"+b
    ns['shape_fn']=lambda g:load_shape(g,w);ns['prop_fn']=lambda g:proportions(g,w)
    exec(compile(a+b,'body','exec'),ns)
    # finger and toe curl
    ax=ns['axr'];rx=lambda d:('rot',(1,0,0),d);e=ip(w,[(10,1),(20,0)]);m=math.sin(phase*2*math.pi)
    P={'root':rx(-6),'spine05':rx(9),'spine04':rx(13),'spine03':rx(13),'spine02':rx(12),'spine01':rx(9),'neck01':rx(-2+2*m),'neck02':rx(-3),'neck03':rx(-4),'head':rx(-6+4*e)}
    for S,g in(('L',1),('R',-1)):
        k=m*g
        P['upperleg01.'+S]=('aim','lowerleg01.'+S,(g*.26,.62+.05*k,.76))
        P['lowerleg01.'+S]=('aim','foot.'+S,(-g*.42,-.80,.12+.10*k+(.16 if g>0 else 0)))
        P['clavicle.'+S]=('rot',(0,1,0),-g*10)
        P['upperarm01.'+S]=('aim','lowerarm01.'+S,(g*.30,-.86,.50+.05*k))
        P['lowerarm01.'+S]=('aim','wrist.'+S,(-g*.46,.50+.1*k+(.14 if g>0 else 0),.62))
        P['wrist.'+S]=('aim','finger3-1.'+S,(-g*.45,.85,.15))
    ns['P']=P;return ns

def finish(ns):
    # calm the area between the legs so that nothing distracts there
    V=ns['V'];h=ns['HD']['upperleg01.L'];G=[f for f in ns['G']('body')]
    sel=(np.abs(V[:,0])<.55)&(V[:,1]<h[1]-.1)&(V[:,1]>h[1]-1.5);nb={}
    for f in G:
        for a,b in zip(f,f[1:]+f[:1]):nb.setdefault(a,set()).add(b);nb.setdefault(b,set()).add(a)
    idx=[i for i in nb if sel[i]]
    for _ in range(40):
        N={i:V[list(nb[i])].mean(0) for i in idx}
        for i,q in N.items():V[i]=q
    P=ns['P'];O,H=ns['pose'](P,(0,0,0))
    HD=ns['HD'];BN=ns['BN']
    # second pass: curl fingers about the knuckle line, towards the palm
    nz=ns['nz'];axr=ns['axr'];W=ns['W']
    for S in'LR':
        g=1 if S=='L' else -1
        wr=H['wrist.'+S];kn=H['finger2-1.'+S]-H['finger5-1.'+S];d=nz(H['finger3-1.'+S]-wr);pal=nz(np.cross(d,kn))*g
        for f in range(2,6):
            for j,dg in((1,38),(2,48),(3,30)):
                b='finger%d-%d.%s'%(f,j,S);P[b]=('rot',tuple(nz(kn)),g*0+CURL*dg)
    return ns['pose'](P,(0,0,0))
CURL=1
THR=4
def skinmat(bpy,w):
    m=bpy.data.materials.new('sk');m.use_nodes=True;t=m.node_tree;n=t.nodes;b=n['Principled BSDF']
    e=ip(w,[(8,1),(14,.8),(24,.35),(34,0)])
    lo=np.array([.74,.30,.24]);hi=np.array([.80,.52,.44]);c=lo*e+hi*(1-e)
    nt=n.new('ShaderNodeTexNoise');nt.inputs['Scale'].default_value=9;nt.inputs['Detail'].default_value=6
    r=n.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.35;r.color_ramp.elements[1].position=.7
    r.color_ramp.elements[0].color=(*(c*[.96,.80,.78]),1);r.color_ramp.elements[1].color=(*c,1)
    t.links.new(nt.outputs[0],r.inputs[0]);t.links.new(r.outputs[0],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=.42;b.inputs['Specular IOR Level'].default_value=.45
    b.inputs['Subsurface Weight'].default_value=.55+.25*e;b.inputs['Subsurface Radius'].default_value=(1,.32,.2);b.inputs['Subsurface Scale'].default_value=.012+.03*e
    n2=n.new('ShaderNodeTexNoise');n2.inputs['Scale'].default_value=60;n2.inputs['Detail'].default_value=4
    bp=n.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.10;bp.inputs['Distance'].default_value=.004;t.links.new(n2.outputs[0],bp.inputs['Height']);t.links.new(bp.outputs[0],b.inputs['Normal'])
    return m
def cord(bpy,b3,p0,pts,mat,r=.026,fac=10):
    # two arteries around a vein: three strands twisted along a smooth path
    from scipy.interpolate import CubicSpline
    P=np.vstack([p0]+pts);u=np.linspace(0,1,len(P));cs=CubicSpline(u,P);T=np.linspace(0,1,260);C=cs(T)
    for k in range(3):
        cu=bpy.data.curves.new('c','CURVE');cu.dimensions='3D';cu.bevel_depth=r*(.86 if k else 1.0);cu.bevel_resolution=6;sp=cu.splines.new('POLY');sp.points.add(259)
        for i in range(260):
            d=C[min(i+1,259)]-C[max(i-1,0)];d/=np.linalg.norm(d);a=np.cross(d,[.2,.9,.4]);a/=np.linalg.norm(a);bb=np.cross(d,a);an=T[i]*46+k*2.094
            q=C[i]+(a*math.cos(an)+bb*math.sin(an))*r*.62*fac;sp.points[i].co=(*b3(q),1)
        cu.materials.append(mat);o=bpy.data.objects.new('c',cu);bpy.context.collection.objects.link(o)
def render(w,out,phase=0,res=(720,720),samples=24,yaw=-44,pitch=6):
    ns=build(w,phase);bpy=ns['bpy'];ns['reset']();O,H=finish(ns);b3=ns['b3']
    m=skinmat(bpy,w);G=ns['G']
    bo=ns['mesh']('body',O,G('body'),m,sub=1);VV=ns['V'];E=ns['HD']['eye.L'];us=sorted({i for f in G('body') for i in f});Q=VV[us]
    ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
    top=Q[:,1].max();fr=ss(Q[:,2]-E[2],-.75,.05);line=E[1]+(top-E[1])*(-.06+.62*fr)   # hairline: high in front, low at the back
    hm=ss(Q[:,1],line-.12,line+.35);at=bo.data.attributes.new('hair','FLOAT','POINT');at.data.foreach_set('value',hm.astype(np.float32))
    n=m.node_tree.nodes;lk=m.node_tree.links.new;b=n['Principled BSDF'];an=n.new('ShaderNodeAttribute');an.attribute_name='hair'
    tc=n.new('ShaderNodeTexCoord');mp=n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(60,14,60);ns_=n.new('ShaderNodeTexNoise');ns_.inputs['Scale'].default_value=5;ns_.inputs['Detail'].default_value=5
    mu=n.new('ShaderNodeMapRange');mu.inputs[1].default_value=.30;mu.inputs[2].default_value=.62;ml=n.new('ShaderNodeMath');ml.operation='MULTIPLY';m2=n.new('ShaderNodeMath');m2.operation='MULTIPLY';m2.inputs[1].default_value=ip(w,[(27,0),(33,.5),(40,1)])
    lk(tc.outputs['Generated'],mp.inputs[0]);lk(mp.outputs[0],ns_.inputs['Vector']);lk(ns_.outputs[0],mu.inputs[0]);lk(mu.outputs[0],ml.inputs[0]);lk(an.outputs['Fac'],ml.inputs[1]);lk(ml.outputs[0],m2.inputs[0])
    old=b.inputs['Base Color'].links[0].from_socket;mx=n.new('ShaderNodeMix');mx.data_type='RGBA';lk(m2.outputs[0],mx.inputs[0]);lk(old,mx.inputs[6]);mx.inputs[7].default_value=(.11,.05,.035,1);lk(mx.outputs[2],b.inputs['Base Color'])
    U=sorted({i for f in G('body') for i in f});B=b3(O[U]);c=(B.min(0)+B.max(0))/2;ext=np.linalg.norm(B.max(0)-B.min(0))
    print('w',w,'bbox',B.min(0).round(2),B.max(0).round(2))
    V=ns['V'];nav=O[[i for i in U if abs(V[i][0])<.12 and V[i][2]>0]];
    s1=H['spine05'];s2=H['spine03'];nb=min(nav,key=lambda q:np.linalg.norm(q-((s1*.6+s2*.4)+np.array([0,0,1.0]))))
    cm=bpy.data.materials.new('cd');cm.use_nodes=True;x=cm.node_tree.nodes['Principled BSDF'];x.inputs['Base Color'].default_value=(.78,.42,.38,1);x.inputs['Roughness'].default_value=.3;x.inputs['Subsurface Weight'].default_value=.6;x.inputs['Subsurface Radius'].default_value=(1,.4,.3);x.inputs['Subsurface Scale'].default_value=.05
    k=ext*10/12
    cord(bpy,b3,nb,[nb+np.array(q)*k for q in((-.3,.1,1.6),(-1.2,-1.2,3.2),(-2.2,-3.2,3.6),(-2.6,-5.5,2.0),(-3,-8,1))],cm,r=.0135*k)
    shoot(bpy,c,ext,out,res,samples,yaw,pitch,ip(w,[(10,.60),(20,.55),(40,.52)]),roll=ip(w,[(27,0),(29,18),(33,150),(35,168)]))
def shoot(bpy,c,ext,out,res,samples,yaw,pitch,zoom=.66,roll=0):
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=samples;s.cycles.use_denoising=True;s.cycles.max_bounces=4;s.render.resolution_x,s.render.resolution_y=res;s.view_settings.view_transform='Standard';s.render.film_transparent=True;s.render.threads_mode='FIXED';s.render.threads=THR
    wd=bpy.data.worlds.new('w');s.world=wd;wd.use_nodes=True;wd.node_tree.nodes['Background'].inputs[0].default_value=(.62,.36,.33,1);wd.node_tree.nodes['Background'].inputs[1].default_value=.38
    import mathutils as mu
    y=math.radians(yaw);p=math.radians(pitch);R=4*ext;cam=c+R*np.array([math.sin(y)*math.cos(p),-math.cos(y)*math.cos(p),math.sin(p)])
    def lk(o,a):o.rotation_euler=(mu.Vector(a)-o.location).to_track_quat('-Z','Y').to_euler()
    f=(c-cam)/R;rt=np.cross(f,[0,0,1]);rt/=np.linalg.norm(rt);up=np.cross(rt,f);a=math.radians(roll);rt,up=rt*math.cos(a)+up*math.sin(a),up*math.cos(a)-rt*math.sin(a)
    for d,en,sz,col in((-f*.8-rt*.8+up*1.1,34,.7,(1,.93,.87)),(f*.8+rt*.9+up*.5,46,.6,(1,.55,.45)),(-f*.7+rt*1.1-up*.3,9,1.2,(1,.7,.6)),(f*.9-rt*.8-up*.4,22,.7,(1,.5,.38))):
        l=bpy.data.lights.new('l','AREA');l.energy=en*ext**2;l.size=sz*ext;l.color=col;o=bpy.data.objects.new('l',l);o.location=c+d*1.5*ext;s.collection.objects.link(o);lk(o,c)
    cd=bpy.data.cameras.new('c');cd.type='PERSP';cd.lens=85;cd.sensor_width=36;o=bpy.data.objects.new('c',cd);o.location=c+(cam-c)*zoom;s.collection.objects.link(o);o.matrix_world=mu.Matrix(((rt[0],up[0],-f[0],o.location[0]),(rt[1],up[1],-f[1],o.location[1]),(rt[2],up[2],-f[2],o.location[2]),(0,0,0,1)));s.camera=o
    s.render.filepath=out;bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    render(float(sys.argv[1]),sys.argv[2],res=(int(sys.argv[3]),)*2 if len(sys.argv)>3 else (720,720),samples=int(sys.argv[4]) if len(sys.argv)>4 else 24)
