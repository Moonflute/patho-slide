"""Generate the surfaces of the teaching volumes. No patient volumes as input."""
import sys
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
from skimage.measure import marching_cubes
import fast_simplification

folder=Path(sys.argv[1])
folder.mkdir(parents=True,exist_ok=True)
N=148
t=np.linspace(-1.16,1.16,N,dtype='f')
x,y,z=np.meshgrid(t,t,t,indexing='ij',sparse=True)
step=t[1]-t[0]
sin,cos=np.sin,np.cos
disturb=.033*sin(11*x+4*y)*sin(8*y+9*z)+.016*cos(22*x+4*z)*sin(19*y+5*z)+.009*cos(29*z+23*y)*sin(26*x)
X=x+disturb+.042*sin(y*4+z*5)
Y=y+.039*sin(5*z-8*x)+.021*cos(15*y+3*x)*sin(8*z)
Z=z+.035*cos(7*x-4*y)+.018*sin(15*x+19*z)*cos(21*y)
region=np.broadcast_arrays(X,Y,Z)
cloud=np.stack(region,axis=-1).reshape(-1,3)
shell=1-((X/.99)**6+(Y/.92)**6+(Z/.68)**6)**(1/6)

def write(key,mat,field,budget,blur=.62):
    g=gaussian_filter(np.clip(field,-.08,.08),blur)
    p,f,_,_=marching_cubes(g,0,allow_degenerate=False)
    p=p*step+t[0]
    f=f[:,::-1].copy()
    for level,target in [('fine',budget),('draft',int(.195*budget))]:
        if len(f)>target:
            p,f=fast_simplification.simplify(p,f,target_count=target,agg=5)
        f=f.astype('i')
        p=p.astype('f')
        assert np.abs(p).max()<1.5
        np.savez(folder/(key+'-'+level+'-'+str(mat)+'.npz'),p=p,t=f)
        print(key,level,mat,len(f),flush=True)
        if mat==0 and level=='fine':
            rng=np.random.default_rng(534)
            a,b,c=p[f].transpose(1,0,2)
            norm=np.cross(b-a,c-a)
            area=np.linalg.norm(norm,axis=1)
            choices=rng.choice(len(area),size=6400,p=area/area.sum())
            positions=(a+b+c)[choices]/3
            normal=norm[choices]/np.maximum(area[choices,None],1e-9)
            np.savez(folder/(key+'-sites.npz'),p=positions,n=normal)

def sacs(thyroid,altered):
    key=('EN-01' if thyroid else 'TH-03')+('-change' if altered else '')
    rng=np.random.default_rng(28 if thyroid else 7281)
    # Use distorted Voronoi boundaries to preserve shared septa between sacs.
    spacing=(.79 if altered else .50) if thyroid else .452
    sites=np.array(np.meshgrid(*([np.arange(-3,4)]*3))).reshape(3,-1).T
    sites=(sites+rng.uniform(-.42,.42,sites.shape))*spacing
    d,i=cKDTree(sites).query(cloud,k=3,workers=3)
    a,b,c=(d[:,j].reshape((N,)*3).astype('f') for j in range(3))
    edge=(b-a)*.58
    lumen=(a*.30-edge*.70)
    if thyroid:
        # A continuous slab with a curved cut edge. Store separate shell and
        # colloid volumes so arbitrary subsequent sections remain registered.
        boundary=np.minimum(shell,.19+.18*X-.11*Y+.012*sin(11*X)-z)
        cut=.106 if altered else .063
        inner=cut-lumen
        outer=inner-(.035 if altered else .053)
        write(key,0,np.minimum(np.minimum(inner,-outer),boundary),104000)
        write(key,1,np.minimum(outer-.005,boundary-.0015),54000)
        write(key,2,np.minimum((.056-(c-a))*.48,boundary-.004),50000)
    else:
        # Holes between contiguous air spaces, enlarged where septa are lost.
        gaps=cos(14*X+3*Y)*cos(9*Z-5*Y)+.64*sin(11*Y-7*Z+4*X)
        holes=.119*((.19 if altered else 1.24)-gaps)
        wall=np.minimum(shell,np.minimum(holes,.021+disturb*.082-edge))
        write(key,0,wall,135000)
        valve=np.minimum(shell,np.minimum(holes,.084-c+a))
        loops=np.abs(sin(18*X+7*Y)*cos(14*Z-8*Y)+.37*cos(16*Y+5*X))
        bed=np.minimum(.023-loops*.076,.032-edge)
        write(key,1,np.minimum(shell,np.minimum(holes,np.maximum(bed,valve*.45))),77000)
for tcode in [True,False]:
    for lesion in [False,True]:
        sacs(tcode,lesion)
