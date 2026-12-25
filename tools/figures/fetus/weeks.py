import sys,os,math
import fetus,embryo,cells,disc
fetus.THR=1;k,n=int(sys.argv[1]),int(sys.argv[2]);z,sm=int(sys.argv[3]),int(sys.argv[4]);W=[int(x) for x in sys.argv[5].split(',')] if len(sys.argv)>5 else list(range(4,43))
os.makedirs('wk',exist_ok=True);r=(z,z)
for j,w in enumerate(W):
    if j%n!=k:continue
    o='%s/wk/%02d.png'%(os.getcwd(),w)
    if w==4:cells.render(5,o,.3,r,sm)
    elif w==5:disc.render(o,r,sm)
    elif w<=10:embryo.render(w,o,0,r,sm,yaw=-62+5*math.sin(w*2))
    else:fetus.render(min(w,40),o,(w*.31)%1,r,sm,yaw=(-36+5*math.sin(w*1.9)) if 15<w<31 else -46+13*math.sin(w*1.9),pitch=(10+3*math.sin(w*1.3)) if 15<w<31 else 6+5*math.sin(w*1.3))
print('finished',k)
