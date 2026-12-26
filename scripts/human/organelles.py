"""Publish selected, aligned FIB-SEM fields from Janelia CellMap / COSEM.
Inputs are from em_source.py. The grayscale and original class bytes are
unchanged at EM s0 resolution. Only the separate rendering mesh is smoothed.
"""
from pathlib import Path
import sys,json,zlib
import numpy as np
from scipy.ndimage import label,gaussian_filter
from geometry import emit,src,dest
from tomography import mesh

# Crop, local section range [z0,z1), first observed section, structure list.
# Labels checked against the corresponding single-class s1 annotation arrays.
plates={
 33:(28,148,53,['mito_mem','mito_lum','er','mt','ves']),
 37:(16,144,97,['golgi','ves','endo','lyso','er','eres','mt']),
 16:(32,144,109,['ne','np','nucleo','nhchrom','hchrom','eu','er','endo']),
 14:(0,65,22,['er','eres','mt','ves']),
 4:(52,148,89,['mt','cent_dapp','cent_sdapp','ves','endo','lyso','er','golgi']),
 19:(0,55,21,['ld','er','mt','ves'])
}
channels={
 'mito_mem':[3],'mito_lum':[4],'golgi':[6,7],'ves':[8,9],'endo':[10,11],'lyso':[12,13],
 'ld':[14,15],'er':[16,17],'eres':[18,19],'ne':[20,21],'np':[22,23],
 'hchrom':[24],'nhchrom':[25],'eu':[26,27],'nucleo':[29],
 'mt':[30,36],'cent_dapp':[32],'cent_sdapp':[33]
}
# Cap the common large surfaces so small tubules stay readable in a composite.
budget={'mito_mem':68000,'mito_lum':27000,'nucleo':26500,'ne':16500,'np':5800,
        'nhchrom':29500,'eu':6000,'hchrom':8800,'mt':17000,'er':28000,'golgi':42000,
        'cent_dapp':6900,'cent_sdapp':1900,'ves':6000,'ld':11000}
def convert(key):
 name='em-'+str(key)
 z0,z1,start,parts=plates[key]
 record=np.load(src/('crop'+str(key)+'.npz'))
 ds=str(record['source'])
 step=record['step']
 g=record['raw'][z0:z1]
 ids=record['ids'][z0:z1]
 assert len(g)==z1-z0 and g.shape==ids.shape and g.dtype==ids.dtype==np.uint8
 offset=record['start']+[z0,0,0]
 origin=record['origin']+offset
 # Use an identical physical frame for the view, picking, and reslicing.
 # ZYX -> (X,-Y,Z) is a rotation, so triangle winding is preserved.
 def surface(code):
  m=np.isin(ids,channels[code])
  cloudy=code in ('nucleo','nhchrom')
  if cloudy:
   # Suppress sub-10 nm islets only for the surface. The EM and label arrays
   # retain their exact, unfiltered values, including all excluded islands.
   m=gaussian_filter(m.astype('f4'),7.0/step)>.46
  groups,n=label(m)
  counts=np.bincount(groups.ravel())
  keep=counts>=(180 if cloudy else 32)
  keep[0]=False
  m=keep[groups]
  assert np.sum(m)>50,(key,code)
  sigma=2.05 if code in ('mito_mem','mito_lum','cent_sdapp','np') else 3.6 if code in ('nhchrom','nucleo','hchrom','eu') else 2.65
  if cloudy:sigma=5.4
  threshold=.405 if code not in ('hchrom','nhchrom','eu','nucleo') else .46
  p,t=mesh(np.pad(m,3).astype('f4'),-3*step,step,threshold,budget.get(code,11500),sigma)
  return (code,'CellMap:'+code,p[:,::-1]*[1,-1,1],t)
 shapes=list(map(surface,parts))
 center=emit(name,'CellMap',shapes,limit=136000)
 spec=json.loads((src/(name+'.meta')).read_text())
 assert len(spec['parts'])==len(parts)
 stream=zlib.compress(g.tobytes()+ids.tobytes(),8)
 (dest/(name+'.vol')).write_bytes(stream)
 spec.update(axes=list(g.shape),position=start-z0,step=step.tolist(),center=center.round(5).tolist(),
             origin=origin.tolist(),offset=offset.tolist(),ds=ds,window=np.percentile(g,[.12,99.88]).astype('i').tolist(),
             units=parts,nm=spec.pop('mm'),bytes=len(stream))
 spec.pop('parts')
 # Provide per-structure starting locations on actual labeled voxels.
 targets=[]
 for code in parts:
  hit=np.isin(ids,channels[code])
  z=int(np.argmax(hit.sum(axis=(1,2))))
  pts=np.argwhere(hit[z])
  y,x=pts[np.argmin(np.square(pts-pts.mean(axis=0)).sum(axis=1))]
  targets.append([z,int(y),int(x)])
 spec['targets']=targets
 print(key,len(stream),'pixel bytes',g.shape,spec['window'],flush=True)
 (src/(name+'.json')).write_text(json.dumps(spec))

def index():
 folder=Path(__file__).resolve().parents[2]
 data=[json.loads((src/('em-'+str(key)+'.json')).read_text()) for key in plates]
 out='// Generated from Janelia CellMap ground truth by scripts/human/organelles.py. CC BY 4.0.\n'
 out+='export const channels='+json.dumps(channels,separators=(',',':'))+' as const\n'
 out+='export const grids=[\n'
 for row in data:out+='  '+json.dumps(row,separators=(',',':'))+',\n'
 (folder/'src/human/emData.ts').write_text(out+'] as const\n')

if __name__=='__main__':
 for key in plates:
  if not sys.argv[2:] or str(key) in sys.argv[2:]:convert(key)
 index()
