"""Convert selected CC BY 4.0 HRA reference organs to compact PS meshes.
Run with a directory containing the original GLBs, CSVs and credits.json.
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
 info=json.loads((src/'credits.json').read_text())[path.stem]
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
  if not len(t):continue
  pieces.append((label,code,p,t))
 additional=appendages(src,name,decode,metadata)
 emit(name,path.stem,pieces,additional)

def emit(name,source,pieces,additional=(),limit=None):
 total=sum(len(t) for _,_,_,t in pieces)
 maxfaces=limit or {'heart':94000,'brain':158000,'lung':112000,'kidney':84000,'mouth':97000,'eye':82000,'lymph-node':92000,'mammary-gland':90000}.get(name,72000)
 factor=min(1,maxfaces/total)
 a=[];b=[];parts=[];uids={};groups=[];gains=[];size=0
 for j,(label,code,p,t) in enumerate([*pieces,*additional]):
  extra=j>=len(pieces)
  p,t=simplify(p,t,max(200,round(len(t)*(.64 if extra else factor))))
  if not len(t):continue
  if not extra and total<=21000 and not limit:
   for _ in range(1 if total>5500 else 2):
    p,t=subdivide(p,t);p=smooth(p,t,.49)
  elif name not in ('brain','spinal-cord'):p=smooth(p,t,.16)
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
 t=np.ascontiguousarray(np.concatenate(b),dtype='<u4')
 high=p.max(axis=0);low=p.min(axis=0);diam=max(high-low)
 ppm=diam/2
 p=np.ascontiguousarray((p-(high+low)/2)/ppm,dtype='<f4')
 n=np.ascontiguousarray(normals(p,t),dtype='<f4')
 ao=np.zeros(len(p),'f4')
 ambient(p.ctypes.data,n.ctypes.data,t.ctypes.data,len(p),len(t),ao.ctypes.data)
 v=np.empty(len(p),dtype=[('point','<i2',3),('normal','i1',3),('part','u1'),('ao','u1'),('gain','u1')])
 v['point']=np.rint(p*(32767/1.6));v['normal']=np.rint(n*127)
 v['part']=np.concatenate(groups);v['ao']=np.rint(255*np.clip(ao,0,1));v['gain']=np.clip(128+np.concatenate(gains),0,255)
 assert np.isfinite(p).all() and np.isfinite(n).all() and t.max()<len(p)
 # Reuse the section and hit-test format of the teaching specimens.
 data=pack(v,t)
 (dest/('human-'+name+'.vol')).write_bytes(data)
 spec={'key':name,'source':source,'parts':parts,'size':np.round(high-low,2).tolist(),'mm':round(ppm,4),'layers':len(set(r[0] for r in additional)),'verts':len(p),'tri':len(t)}
 (src/(name+'.meta')).write_text(json.dumps(spec,ensure_ascii=False))
 print(name,len(parts),spec['tri'],len(data),spec['size'],flush=True)
 return (low+high)/2

if __name__=='__main__':
 for path in sorted(src.glob('*.glb'),key=lambda p:0 if slug(p)=='large-intestine' else 1):
  if not sys.argv[2:] or slug(path) in sys.argv[2:]:build(path)
