import sys,math,numpy as np
from fetus import ip,shoot
from embryo import pmat
# s: 0 fertilised egg, 1 two cells, 2 four, 3 eight, 4 morula, 5 blastocyst
def layout(n,seed=2):
    rg=np.random.default_rng(seed);P=rg.normal(size=(n,3));P/=np.linalg.norm(P,axis=1)[:,None]
    for _ in range(300):
        d=P[:,None]-P[None];r=np.linalg.norm(d,axis=2)+np.eye(n);P+=.02*(d/r[...,None]**3).sum(1);P/=np.linalg.norm(P,axis=1)[:,None]
    return P
def cells(s):
    st=[(1,0,.60),(2,.33,.42),(4,.42,.36),(8,.47,.29),(28,.52,.19)]
    k=min(4,int(s));f=s-k
    if s>=4:
        # blastocyst: an outer layer of flat cells, a cavity and the inner cell mass on one side
        P=layout(70);f=min(1,s-4);o=[(p*(.50+.13*f),.17-.045*f) for p in P]
        rg=np.random.default_rng(5);o+=[(np.array([-.0,-.10,.30])*f+rg.normal(size=3)*.105,.13) for _ in range(16)]
        return o,f
    n,R,r=st[k];n2,R2,r2=st[k+1];P=layout(n,k+1) if n>1 else np.zeros((1,3));e=f*f*(3-2*f);o=[]
    if n2<=8:
        Q=layout(n2,k+2);D=np.linalg.norm(Q[:,None]-P[None],axis=2);left=list(range(n2))
        for i in range(n):
            own=sorted(left,key=lambda j:D[j,i])[:n2//n];left=[j for j in left if j not in own];c=P[i]*R
            for j in own:o.append((c*(1-e)+Q[j]*R2*e,r*(1-e)+r2*e))
    else:
        rg=np.random.default_rng(9);Q=layout(n2,k+2)*R2*rg.uniform(.45,1,(n2,1))
        for j in range(n2):
            i=int(np.argmin(np.linalg.norm(P-Q[j]/R2,axis=1)));o.append((P[i]*R*(1-e)+Q[j]*e,r*(1-e)+r2*e))
    return o,0
def render(s,out,phase=0,res=(720,720),samples=24):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True);L,b=cells(s);an=phase*.9
    m=pmat(bpy,'c',(.86,.50,.40),.35,.9,.18);nu=pmat(bpy,'n',(.72,.20,.16),.4,.5,.05)
    rot=np.array([[math.cos(an),-math.sin(an),0],[math.sin(an),math.cos(an),0],[0,0,1]])
    from skimage.measure import marching_cubes
    g=np.linspace(-.82,.82,130);X,Y,Z=np.meshgrid(g,g,g,indexing='ij');D=None;D2=None
    for c,r in L:
        c=rot@c;d=np.sqrt((X-c[0])**2+(Y-c[1])**2+(Z-c[2])**2)-r
        if D is None:D,D2=d,np.full_like(d,9.)
        else:D2=np.minimum(D2,np.maximum(D,d));D=np.minimum(D,d)
    # a soft crease where two cells meet
    D=D+.035*np.exp(-((D2-D)/.03)**2) if len(L)>1 else D
    if b>0 and 1:
        rad=np.sqrt(X**2+Y**2+Z**2);sh=np.abs(rad-.60)-.055*b;h=np.clip(.5+.5*(D-sh)/.05,0,1);D=D*(1-h)+sh*h-.05*h*(1-h);hol=np.sqrt(X**2+Y**2+(Z+.02)**2)-.53*b;ic=np.min([np.sqrt(((X-(rot@c)[0])**2+(Y-(rot@c)[1])**2+(Z-(rot@c)[2])**2))-r for c,r in L[70:]],axis=0);hol=np.maximum(hol,-(ic));D=np.maximum(D,-hol)
        # open window towards the viewer so that the cavity can be seen
        cut=(-X*.62-Y*.78)-(.36+.35*(1-b));cut=-cut;D=np.maximum(D,-cut) if b>.02 else D
    v,f,_,_=marching_cubes(D,0,spacing=(g[1]-g[0],)*3);v=v+g[0]
    me=bpy.data.meshes.new('e');me.from_pydata(v.tolist(),[],f[:,::-1].tolist());me.shade_smooth();me.materials.append(m);o=bpy.data.objects.new('e',me);bpy.context.collection.objects.link(o);x=o.modifiers.new('s','SMOOTH');x.iterations=8;x.factor=.5
    # clear shell
    z=ip(s,[(0,1),(4.6,1),(5,0)])
    if z>.02:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=48,radius=.80+.05*(1-z));q=bpy.context.object;q.data.shade_smooth();gm=bpy.data.materials.new('g');gm.use_nodes=True;n=gm.node_tree.nodes;n.clear();ou=n.new('ShaderNodeOutputMaterial');mx=n.new('ShaderNodeMixShader');tr=n.new('ShaderNodeBsdfTransparent');gl=n.new('ShaderNodeBsdfGlossy');gl.inputs['Roughness'].default_value=.12;gl.inputs['Color'].default_value=(1,.86,.8,1);lw=n.new('ShaderNodeLayerWeight');lw.inputs['Blend'].default_value=.22;mu=n.new('ShaderNodeMath');mu.operation='MULTIPLY';mu.inputs[1].default_value=.75*z
        lk=gm.node_tree.links.new;lk(lw.outputs['Facing'],mu.inputs[0]);lk(mu.outputs[0],mx.inputs[0]);lk(tr.outputs[0],mx.inputs[1]);lk(gl.outputs[0],mx.inputs[2]);lk(mx.outputs[0],ou.inputs[0]);q.data.materials.append(gm)
    shoot(bpy,np.zeros(3),1.9,out,res,samples,-38,8,.66)
if __name__=='__main__':render(float(sys.argv[1]),sys.argv[2],res=(int(sys.argv[3]),)*2,samples=int(sys.argv[4]))
