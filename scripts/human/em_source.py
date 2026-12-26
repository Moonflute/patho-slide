"""Read the six pinned CC-BY-4.0 CellMap fields (no whole datasets).
Usage: python scripts/human/em_source.py CACHE
Requires numpy and zstandard. Cached S3 objects are shared between runs.
"""
from pathlib import Path
from urllib.request import urlopen
import hashlib,json,sys,time
import numpy as np
import zstandard

base='https://janelia-cosem-datasets.s3.us-east-1.amazonaws.com/'
dest=Path(sys.argv[1])
spec=json.loads(Path(__file__).with_name('em-source.json').read_text())

def read(key):
 path=dest/'objects'/key
 if not path.is_file():
  path.parent.mkdir(parents=True,exist_ok=True)
  for trial in range(4):
   try:
    with urlopen(base+key,timeout=60) as f:
     data=f.read()
    path.write_bytes(data)
    break
   except OSError:
    if trial==3:raise
    time.sleep(2**trial)
 return path.read_bytes()

def volume(key,level,section,dims):
 info=json.loads(read(key+'.zattrs'))['multiscales'][0]
 assert [a['name'] for a in info['axes']]==['z','y','x']
 scale=next(d for d in info['datasets'] if d['path']==level)
 spacing,origin=scale['coordinateTransformations']
 folder=key+level+'/'
 meta=json.loads(read(folder+'.zarray'))
 assert meta['dtype']=='|u1' and meta['order']=='C' and meta['compressor']['id']=='zstd'
 assert meta['dimension_separator']=='/'
 shape=np.array(meta['shape'])
 chunk=np.array(meta['chunks'])
 stop=section+dims
 assert np.all(section>=0) and np.all(stop<=shape)
 out=np.zeros(tuple(dims),'u1')
 first=section//chunk
 decoder=zstandard.ZstdDecompressor()
 for offset in np.ndindex(tuple((stop+chunk-1)//chunk-first)):
  i=first+offset
  pos=i*chunk
  a=np.maximum(pos,section)
  b=np.minimum(pos+chunk,stop)
  def area(shift):return tuple(slice(u,v) for u,v in zip(a-shift,b-shift))
  compressed=read(folder+'/'.join(map(str,i)))
  data=decoder.decompress(compressed,max_output_size=int(np.prod(chunk)))
  out[area(section)]=np.frombuffer(data,dtype='u1').reshape(chunk)[area(pos)]
 return out,np.array(spacing['scale']),np.array(origin['translation'])

for crop,record in spec.items():
 size=np.array(record['shape'])
 ds=record['library']
 folder=ds+'/'+ds+'.zarr/recon-1/'
 key=folder+'labels/groundtruth/'+crop+'/all/'
 offset=np.array(record['origin'])
 start=np.array(record['start'])
 ids,step,p=volume(key,'s1',start,size)
 raw,s,q=volume(folder+'em/fibsem-uint8/','s0',offset+start,size)
 assert np.allclose(s,step) and np.allclose(s,record['step'])
 assert np.allclose((p-q)/step,offset,atol=.001,rtol=0)
 assert hashlib.sha256(raw.tobytes()).hexdigest()==record['emSha256']
 assert hashlib.sha256(ids.tobytes()).hexdigest()==record['gtSha256']
 np.savez_compressed(dest/(crop+'.npz'),raw=raw,ids=ids,key=key,source=ds,step=step,origin=offset,start=start)
 print(ds,crop,raw.shape,flush=True)
