"""Atlas additions. The colon relief is illustrative, not measured.
All imported parts retain their shared HRA coordinates in millimetres.
Indices refer only to the pinned versions in sources.json.
"""
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.spatial import cKDTree
from pathlib import Path
import csv

# Include a vessel only when its original range fits the teaching field.
supply={
 'heart':[73,74,75,76,*range(77,87),*range(88,102)],
 'large-intestine':[22,26,27,28,29,38,39,41,44,45,46,47,49,50,51,52,53,54,55],
 'liver':[58,59,*range(60,73)],
 'lung':[73,74,75,76,97,98,99],
 'uterus':[0,1,2,3],
 'kidney':[19,20],
}
def appendages(source,name,decode,metadata):
 if name not in supply:return []
 rows=[]
 for prefix in (['blood-vasculature']+(['epiploic-appendage-of-transverse-colon'] if name=='large-intestine' else [])):
  path=source/(prefix+'-female.glb')
  cross={r['node_name']:r for r in csv.DictReader(path.with_suffix('.csv').read_text(encoding='utf-8-sig').splitlines())}
  meshes=list(decode(path))
  for i in supply[name] if prefix=='blood-vasculature' else [0]:
   node,p,t=meshes[i]
   label,code=metadata(node,cross)
   if prefix=='blood-vasculature':
    # The crosswalk describes this as pulmonary, in conflict with the mesh
    # name and course. Do not propagate the conflicting ontology link.
    if i==74:
     assert 'vein_R_inf' in node['name']
     label,code='right inferior pulmonary vein',''
    if i==76:
     assert 'vein_L_inf' in node['name']
     label,code='left inferior pulmonary vein',''
    if i==88:
     assert node['name'].endswith('left_anterior_descending_artery')
     label,code='left anterior descending artery',''
    if i in (60,64,65,71,72) and not code:label=node['name'][5:].replace('_',' ')
   rows.append((label,code,p,t))
 return rows

def haustra(p,label):
 # Local coordinates along the reference mesh, with a rotation-minimizing
 # frame so the three longitudinal bands follow both flexures.
 curve=np.array([[-94,99,-25],[-94,126,-26],[-100,167,-48],[-101,202,-62],[-93,230,-57],
    [-79,237,-37],[-60,228,-15],[-24,201,17],[9,197,20],[45,211,3],[65,232,-12],
    [79,251,-23],[89,246,-40],[92,211,-45],[92,174,-45],[86,138,-38],[72,108,-25],
    [48,82,-15],[13,52,-11],[-20,61,-12],[-24,64,-31],[-7,73,-60],[2,75,-82],[-3,58,-111]])
 d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(curve,axis=0),axis=1))]
 spline=CubicSpline(d,curve)
 tick=np.linspace(0,d[-1],1801)
 cen=spline(tick)
 forward=spline(tick,1)
 forward/=np.linalg.norm(forward,axis=1,keepdims=True)
 u=np.zeros_like(cen);last=np.array([0,0,1])
 for i,f in enumerate(forward):
  last=last-f*last.dot(f)
  last/=np.linalg.norm(last)
  u[i]=last
 side=np.cross(forward,u)
 _,ix=cKDTree(cen).query(p)
 s=tick[ix]
 r=p-cen[ix];rad=np.linalg.norm(r,axis=1)
 r/=np.maximum(.01,rad[:,None])
 theta=np.arctan2((side[ix]*r).sum(axis=1),(u[ix]*r).sum(axis=1))+.004*s+.14*np.sin(.041*s)
 ring=3*theta
 phase=2*np.pi*(s/25+.000008*s*s)+.43*np.sin(.067*s)+.28*np.sin(.155*s)
 fold=np.power(.5+.5*np.cos(phase+.91*np.sin(ring)+.36*np.sin(2*theta-.082*s)),4.6)
 band=np.power(.5+.5*np.cos(ring),18)
 taper=np.clip((s-2)/30,0,1)*np.clip((d[-1]-s-17)/72,0,1)
 taper*=np.clip(rad/18,0,1)
 # Softly taper at the narrow, highly curved flexures.
 curvature=np.linalg.norm(spline(s,2),axis=1)
 taper*=np.clip(1.13-9*curvature,.2,1)
 offset=(1.85-5.9*fold -1.55*band+.52*np.cos(ring+2.8))*taper
 gain=(56*band-42*fold+10*np.cos(phase+.29*ring))*taper
 return p+r*offset[:,None],gain
