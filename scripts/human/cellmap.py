"""Read an unsigned 8-bit Zarr v2 volume from public CellMap data in Z,Y,X order."""
from urllib.request import urlopen
import json
import time

import numpy as np
import zstandard

base='https://janelia-cosem-datasets.s3.us-east-1.amazonaws.com/'

def read(dest,key):
 path=dest/'objects'/key
 if not path.is_file():
  path.parent.mkdir(parents=True,exist_ok=True)
  for trial in range(4):
   try:
    with urlopen(base+key,timeout=60) as f:
     data=f.read()
    tmp=path.with_name(path.name+'.part')
    tmp.write_bytes(data)
    tmp.replace(path)
    break
   except OSError:
    if trial==3:raise
    time.sleep(2**trial)
 return path.read_bytes()

def volume(dest,key,level,section,dims):
 info=json.loads(read(dest,key+'.zattrs'))['multiscales'][0]
 assert [a['name'] for a in info['axes']]==['z','y','x']
 assert all(a['unit']=='nanometer' for a in info['axes'])
 scale=next(d for d in info['datasets'] if d['path']==level)
 spacing,origin=scale['coordinateTransformations']
 folder=key+level+'/'
 meta=json.loads(read(dest,folder+'.zarray'))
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
  compressed=read(dest,folder+'/'.join(map(str,i)))
  data=decoder.decompress(compressed,max_output_size=int(np.prod(chunk)))
  out[area(section)]=np.frombuffer(data,dtype='u1').reshape(chunk)[area(pos)]
 return out,np.array(spacing['scale']),np.array(origin['translation'])
