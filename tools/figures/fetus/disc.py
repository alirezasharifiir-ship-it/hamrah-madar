# week 5: a flat, slipper shaped embryo with the neural groove and the first pairs of body blocks, lying on the yolk sac
import numpy as np
from skimage.measure import marching_cubes
from fetus import shoot,skinmat
from embryo import smin,pmat
def render(out,res,samples):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    g=np.linspace(-1,1,190,dtype=np.float32);X,Y,Z=np.meshgrid(g,g*.62,g*.5,indexing='ij')   # x length, y width, z up
    half=.235+.085*np.clip(X/.8,-1,1)-.07*np.exp(-(X/.28)**2);e=(np.abs(X)/.84)**2.6+(np.abs(Y)/half)**2
    top=.03+.05*np.clip(1-e,0,1)**.5;wide=.030+.05*np.clip((X-.25)/.5,0,1)**1.5+.035*np.clip((-X-.45)/.3,0,1)
    ln=np.clip((.76-np.abs(X))/.12,0,1);ay=np.abs(Y)
    top=top+ln*(.075*np.exp(-((ay-wide-.035)/.032)**2)-.055*np.exp(-(ay/(wide*.8))**2))      # folds and groove
    d=np.maximum((np.sqrt(e+1e-6)-1)*half*.8,np.abs(Z-.01+.10*X*X)-top)
    for i in range(6):
        for s in(1,-1):
            c=(-.30+.095*i,s*.105,.075);d=smin(d,(np.sqrt(((X-c[0])/.036)**2+((Y-c[1])/.040)**2+((Z-c[2])/.034)**2)-1)*.034,.012)
    sp=((g[1]-g[0]),(g[1]-g[0])*.62,(g[1]-g[0])*.5);v,f,_,_=marching_cubes(d,0,spacing=sp);v=v+np.array([-1,-.62,-.5])
    m=skinmat(bpy,8);m.node_tree.nodes['Principled BSDF'].inputs['Subsurface Scale'].default_value=.04
    me=bpy.data.meshes.new('e');me.from_pydata(v.tolist(),[],f[:,::-1].tolist());me.shade_smooth();me.materials.append(m);o=bpy.data.objects.new('e',me);bpy.context.collection.objects.link(o);x=o.modifiers.new('s','SMOOTH');x.iterations=8;x.factor=.5
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=48,location=(-.05,0,-.60));q=bpy.context.object;q.scale=(.74,.56,.50);q.data.shade_smooth();q.data.materials.append(pmat(bpy,'y',(.80,.50,.26),.35,.9,.2))
    shoot(bpy,np.array([0,0,-.22]),1.9,out,res,samples,-34,58,.60)
