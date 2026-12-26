"""Projection of open segmentation masks in their own image coordinates."""
from collections import defaultdict
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter,zoom,label,distance_transform_edt
from scipy.spatial import cKDTree
from scipy.interpolate import CubicSpline
from skimage.measure import marching_cubes
from segments import read_part
from geometry import simplify,smooth


def load(folder,source,en,index):
    options=[]
    for path in (folder/(source+'.parts')).glob('*.npz'):
        if index and path.stem!=str(index):continue
        with np.load(path) as d:
            if str(d['name'])==en:options.append(path)
    assert len(options)==1,(source,en,options)
    return read_part(options[0])[1:]


def mesh(a,o,step,level,maxfaces,blur=0):
    if blur:a=gaussian_filter(a,blur/step)
    p,t,_,_=marching_cubes(a,level=level,spacing=tuple(step),allow_degenerate=False)
    # Ensure an outward normal for each shell. Inner boundaries of an
    # annular mask retain opposite winding.
    u,v,w=(p[t[:,i]].astype('f8') for i in range(3))
    if np.sum(np.cross(u,v)*w)<0:t=t[:,::-1]
    p,t=simplify(p.astype('f8')+o,t,maxfaces)
    for _ in range(2):
        p=smooth(p,t,.55)
        p=smooth(p,t,-.46)
    return p,t


def mucosa(d,o,step):
    # Illustrative rugae within one particular gastric segmentation.
    # Follow a smooth central curve measured on its successive sections.
    line=np.array([[64,-30,-990],[64,-41,-1017],[63,-64,-1045],[54,-85,-1075],[38,-92,-1095],
                   [12,-93,-1112],[-8,-93,-1114],[-24,-90,-1109],[-42,-84,-1102]])
    path=CubicSpline(np.arange(len(line)),line)
    st=np.linspace(0,len(line)-1,550)
    t=path(st)
    axis=path(st,1)
    axis/=np.linalg.norm(axis,axis=1,keepdims=True)
    right=np.cross(axis,[0.,1.,0.])
    right/=np.linalg.norm(right,axis=1,keepdims=True)
    up=np.cross(right,axis)
    s=np.r_[0,np.linalg.norm(t[1:]-t[:-1],axis=1).cumsum()]
    loc=np.where((d>2)&(d<12))
    pts=np.column_stack(loc)*step+o
    _,ix=cKDTree(t).query(pts)
    vec=pts-t[ix]
    theta=np.arctan2((vec*up[ix]).sum(1),(vec*right[ix]).sum(1))
    u=s[ix]
    phase=13*theta+1.25*np.sin(u*.114+3*theta)+.65*np.cos(u*.17+theta*5)
    ridges=(.5+.5*np.cos(phase))**2
    minor=(.5+.5*np.sin(9*theta+u*.08+4*np.sin(theta+u*.037)))**2
    amp=np.clip(u/17,0,1)*np.clip((s[-1]-u)/46,0,1)
    amp*=np.clip((np.linalg.norm(vec,axis=1)-3)/16,0,1)
    band=np.full_like(d,-1.)
    band[loc]=np.minimum(d[loc]-3.42,5.18+amp*(2.84*ridges+1.35*minor)-d[loc])
    return mesh(band,o,step,0,66000,.51)


def ct(key,desc,upright,folder):
    pieces=[];names=[]
    folds=None
    for ko,en,*extra in desc['parts']:
        if en=='gastric folds (illustration)':
            p,t=folds
        else:
            source=extra[0] if extra else desc['data']
            o,step,a=load(folder,source,en,extra[1] if len(extra)>1 else None)
            if 'cut' in desc:
                z=np.where((o[2]+np.arange(a.shape[2])*step[2]>=desc['cut'][0])&
                           (o[2]+np.arange(a.shape[2])*step[2]<=desc['cut'][1]))[0]
                assert len(z)
                a=a[:,:,z[0]:z[-1]+1]
                o[2]+=z[0]*step[2]
            size=np.array(a.shape)
            # Preserve the native support of each label when changing spacing.
            pitch=1.31 if key=='bowel' else .81 if key=='upper-abdomen' else .65
            target=np.maximum(2,np.rint((size-1)*step/np.clip(step,pitch,1.35)).astype(int)+1)
            if any(size!=target):
                a=zoom(a.astype('f4'),target/size,order=1,prefilter=False)
                step=step*(size-1)/(target-1)
            # Trim tiny isolated islands, leaving plausible disconnected branches.
            ids,n=label(a>.39)
            counts=np.bincount(ids.ravel())
            counts[0]=0
            keep=counts>=max(6,round(counts.max()*.0004))
            if key=='thyroid' and en=='Thyroid gland':keep=counts==counts.max()
            a=np.where(keep[ids],a,0).astype('f4')
            del ids
            margin=5
            a=np.pad(a,margin)
            o=o-margin*step
            if key=='stomach' and en=='Stomach':
                # The CT supplies the external contour. Wall, empty lumen and
                # folds are explicitly educational reconstructions.
                distance=distance_transform_edt(a>.5,sampling=step).astype('f4')
                d=gaussian_filter(distance,1.23/step)
                folds=mucosa(d,o,step)
                band=np.minimum(d-.86,3.42-d)
                p,t=mesh(band,o,step,0,48000)
            else:
                vessel='artery' in en or 'vein' in en or 'bronchus' in en
                sigma=.57 if vessel else .79 if key in ('thyroid','spine') else 1.16 if key=='lung-ct' else 1.02
                limit=45000 if key=='bowel' else 24000 if vessel else 16000
                p,t=mesh(a,o,step,.41 if vessel else .49,limit,sigma)
        if en=='Trachea and bronchus':
            en+=' · '+('lumen' if extra[1]==1 else 'wall')
        pieces.append((en.lower(),'',upright(p),t))
        names.append(ko)
    return pieces,names
