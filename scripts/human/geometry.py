"""Convert selected CC BY 4.0 HRA reference organs to compact PS meshes.
Run with the original GLB and CSV files named as in sources.json.
See the accompanying README for build steps and licence information.
"""
from pathlib import Path
from collections import defaultdict
import os,sys,struct,csv,json,re,ctypes,zlib
import numpy as np
from scipy.sparse import coo_matrix
from scipy.spatial.transform import Rotation
import fast_simplification
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'sculpt'))
from mesh import pack
from variants import appendages,haustra
from boundaries import shared,locked,link_indices,welding
stitched=set('pancreas spleen kidney liver lung large-intestine small-intestine ureter urinary-bladder uterus fallopian-tube placenta-full-term pelvis mammary-gland knee mouth'.split())
src=Path(sys.argv[1])
dest=Path(__file__).resolve().parents[2]/'public/specimens'
ambient=ctypes.CDLL(os.environ['HRA_VISIBILITY']).visible
ambient.restype=None
ambient.argtypes=[ctypes.c_void_p]*3+[ctypes.c_int,ctypes.c_int,ctypes.c_void_p]
def decode(path):
 with path.open('rb') as f:
  magic,version,size,n,kind=struct.unpack('<4s4I',f.read(20))
  assert magic==b'glTF' and version==2
  d=json.loads(f.read(n))
  nb,kt=struct.unpack('<II',f.read(8))
  buf=f.read(nb)
 def read(i):
  a=d['accessors'][i]
  b=d['bufferViews'][a['bufferView']]
  fmt=np.dtype({5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']])
  k={'SCALAR':1,'VEC3':3}[a['type']]
  return np.ndarray((a['count'],k),fmt,buf,b.get('byteOffset',0)+a.get('byteOffset',0),(b.get('byteStride',fmt.itemsize*k),fmt.itemsize))
 def process(i,parent):
  node=d['nodes'][i]
  if 'matrix' in node:m=np.array(node['matrix']).reshape((4,4)).T
  else:
   m=np.eye(4)
   m[:3,:3]=Rotation.from_quat(node.get('rotation',[0,0,0,1])).as_matrix()*np.array(node.get('scale',[1,1,1]))
   m[:3,3]=node.get('translation',[0,0,0])
  m=parent@m
  if 'mesh' in node:
   for a in d['meshes'][node['mesh']]['primitives']:
    assert a.get('mode',4)==4
    p=read(a['attributes']['POSITION']).astype('f8')@m[:3,:3].T+m[:3,3]
    t=read(a['indices']).astype('i').reshape(-1,3)
    if np.linalg.det(m[:3,:3])<0:t=t[:,::-1]
    yield node,p*1000,t
  for j in node.get('children',[]):yield from process(j,m)
 for i in d['scenes'][d.get('scene',0)]['nodes']:yield from process(i,np.eye(4))

def simplify(p,t,target):
 # Merge split shading vertices within each original anatomical piece.
 _,ids,remap=np.unique(np.round(p,5),axis=0,return_index=True,return_inverse=True)
 p=p[ids];t=remap.reshape(-1)[t].astype('i')
 t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
 if len(t)>target*1.05:
  p,t=fast_simplification.simplify(p,t,target_count=target,agg=5)
 return np.asarray(p),t

def subdivide(p,t):
 n=len(p)
 edges=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]])
 pairs,idx,counts=np.unique(np.sort(edges,axis=1),axis=0,return_inverse=True,return_counts=True)
 a,b,c=t.T;d,e,f=idx.reshape(3,-1)+n
 p=np.vstack([p,p[pairs].mean(axis=1)])
 t=np.vstack([np.array(arr).T for arr in [[a,d,f],[b,e,d],[c,f,e],[d,e,f]]])
 return p,t

def smooth(p,t,a=.33):
 u=t.ravel();v=t[:,[1,2,0]].ravel()
 graph=coo_matrix((np.ones(len(u)),(u,v)),shape=(len(p),len(p))).tocsr()
 graph+=graph.T
 weight=np.maximum(1,graph.sum(axis=1).A)
 return p*(1-a)+(graph@p)*a/weight

def normals(p,t):
 a,b,c=p[t[:,0]],p[t[:,1]],p[t[:,2]]
 def unit(x):return x/np.maximum(1e-12,np.linalg.norm(x,axis=1,keepdims=True))
 n=unit(np.cross(b-a,c-a));result=np.zeros_like(p)
 for i,x,y,z in [(0,a,b,c),(1,b,c,a),(2,c,a,b)]:
  angle=np.arccos(np.clip((unit(y-x)*unit(z-x)).sum(axis=1),-1,1))
  np.add.at(result,t[:,i],n*angle[:,None])
 return unit(result)

def slug(path):return re.sub('-(?:female|male)(?:-left)?$','',path.stem)
def metadata(node,cross):
 name=node['name'];row=cross.get(name,{})
 label=row.get('label','') or node.get('extras',{}).get('label','')
 if not label or label=='-':
  label=re.sub(r'^(VH_[FM]|Allen)_','',name)
  label=re.sub(r'_[LR]$','',label).replace('_',' ')
  label=re.sub(r'(?<=segment)1$','',label)
 code=row.get('OntologyID','')
 if not re.fullmatch(r'[A-Za-z]+:\d+',code):code=''
 return label.strip().lower(),code

def build(path):
 name=slug(path)
 if path.stem in ('lymph-node-female-left','blood-vasculature-female','epiploic-appendage-of-transverse-colon-female'):return
 info=json.loads(Path(__file__).with_name('sources.json').read_text())[path.stem]
 assert 'creativecommons.org/licenses/by/4.0' in str(info['license'])
 cross={r['node_name']:r for r in csv.DictReader(path.with_suffix('.csv').read_text(encoding='utf-8-sig').splitlines())}
 pieces=[]
 for node,p,t in decode(path):
  label,code=metadata(node,cross)
  if name=='skin':
   # Hand and adjacent wrist only. Do not bundle a whole-body surface.
   t=t[np.all(p[t,0]>345,axis=1)]
   use,t=np.unique(t,return_inverse=True)
   p=p[use];t=t.reshape(-1,3)
   label='skin of hand and wrist'
  if name=='mammary-gland' and any(s in label for s in ('nipple','areola')):continue
  # The two lung hila appear in full and again as the identical disjoint
  # subsets for each lobe. Using both creates 3-way boundary intersections.
  # Retain the complete originals without changing their structure IDs.
  if name=='lung' and label.endswith('lung hilus') and any(v[0]==label for v in pieces):
   from scipy.spatial import cKDTree
   orig=next(v for v in pieces if v[0]==label)
   assert cKDTree(orig[2][orig[3]].mean(axis=1)).query(p[t].mean(axis=1))[0].max()<.00012
   continue
  if not len(t):continue
  pieces.append((label,code,p,t))
 additional=appendages(src,name,decode,metadata)
 emit(name,path.stem,pieces,additional)

def emit(name,source,pieces,additional=(),limit=None):
 total=sum(len(t) for _,_,_,t in pieces)
 maxfaces=limit or {'heart':94000,'brain':158000,'lung':112000,'kidney':84000,'mouth':97000,'eye':82000,'lymph-node':92000,'mammary-gland':90000}.get(name,72000)
 factor=min(1,maxfaces/total)
 a=[];b=[];parts=[];uids={};groups=[];gains=[];size=0
 slots={};protected=set()
 if name in stitched:
  raw=[simplify(p,t,len(t)) for _,_,p,t in pieces]
  pairs=shared(raw)
  protected=set(pairs[:,[0,3]].ravel().tolist())
 for j,(label,code,p,t) in enumerate([*pieces,*additional]):
  extra=j>=len(pieces)
  target=max(200,round(len(t)*(.64 if extra else factor)))
  if j in protected:p,t=locked(*raw[j],target)
  else:p,t=simplify(p,t,target)
  if not len(t):continue
  if not extra and total<=21000 and not limit:
   for _ in range(1 if total>5500 else 2):
    p,t=subdivide(p,t)
    if j in protected:slots[size]=(p,t)
    p=smooth(p,t,.49)
  elif name not in ('brain','spinal-cord'):
   if j in protected:slots[size]=(p,t)
   p=smooth(p,t,.16)
  gain=np.zeros(len(p))
  if name=='large-intestine' and not extra and label not in ('ileocecal valve','rectum','vermiform appendix'):
   p,gain=haustra(p,label)
   p=smooth(p,t,.24)
  gains.append(gain)
  index=uids.get(label)
  if index is None:
   index=len(parts);uids[label]=index;parts.append([label,code])
  groups.append(np.full(len(p),index,dtype='u1'))
  b.append(t+size);size+=len(p);a.append(p)
 assert len(parts)<=255,(name,len(parts))
 p=np.concatenate(a)
 links=link_indices(slots)
 average=welding(size,links)
 average(p)
 if links is not None:
  print('seams',name,len(pairs),len(links),flush=True)
 t=np.ascontiguousarray(np.concatenate(b),dtype='<u4')
 # Unreferenced points and zero-area islands are never visible, but a
 # distant outlier can still distort the field of view and reported extents.
 group=np.concatenate(groups)
 gain=np.concatenate(gains)
 while True:
  high=p.max(axis=0);low=p.min(axis=0);diam=max(high-low)
  ppm=diam/2
  surface=np.ascontiguousarray((p-(high+low)/2)/ppm,dtype='<f4')
  xyz=np.rint(surface*(32767/1.6)).astype('i8')
  vectors=xyz[t[:,1:]]-xyz[t[:,0,None]]
  areas=np.cross(vectors[:,0],vectors[:,1])
  alive=np.zeros(len(p),dtype=bool)
  alive[t[np.any(areas!=0,axis=1)]]=True
  if alive.all():break
  mapping=alive.cumsum()-1
  if links is not None:
   assert alive[links].all()
   links=mapping[links]
  t=np.ascontiguousarray(mapping[t[alive[t].all(axis=1)]],dtype='<u4')
  p=p[alive];group=group[alive];gain=gain[alive]
  average=welding(len(p),links)
 p=surface
 n=np.ascontiguousarray(normals(p,t),dtype='<f4')
 average(n)
 n/=np.maximum(1e-8,np.linalg.norm(n,axis=1,keepdims=True))
 ao=np.zeros(len(p),'f4')
 ambient(p.ctypes.data,n.ctypes.data,t.ctypes.data,len(p),len(t),ao.ctypes.data)
 average(ao)
 v=np.empty(len(p),dtype=[('point','<i2',3),('normal','i1',3),('part','u1'),('ao','u1'),('gain','u1')])
 v['point']=np.rint(p*(32767/1.6));v['normal']=np.rint(n*127)
 v['part']=group;v['ao']=np.rint(255*np.clip(ao,0,1));v['gain']=np.clip(128+gain,0,255)
 assert np.isfinite(p).all() and np.isfinite(n).all() and t.max()<len(p)
 # Reuse the section and hit-test format of the teaching specimens.
 data=pack(v,t,links)
 (dest/('human-'+name+'.vol')).write_bytes(data)
 spec={'key':name,'source':source,'parts':parts,'size':np.round(high-low,2).tolist(),'mm':round(ppm,4),'layers':len(set(r[0] for r in additional)),'verts':len(p),'tri':len(t)}
 (src/(name+'.meta')).write_text(json.dumps(spec,ensure_ascii=False))
 print(name,len(parts),spec['tri'],len(data),spec['size'],flush=True)
 return (low+high)/2

if __name__=='__main__':
 for path in sorted(src.glob('*.glb'),key=lambda p:0 if slug(p)=='large-intestine' else 1):
  if not sys.argv[2:] or slug(path) in sys.argv[2:]:build(path)
