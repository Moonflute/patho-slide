"""Read the six pinned CC-BY-4.0 CellMap fields (no whole datasets).
Usage: python scripts/human/em_source.py CACHE
Requires numpy and zstandard. Cached S3 objects are shared between runs.
"""
from pathlib import Path
import hashlib,json,sys
import numpy as np
from cellmap import volume

dest=Path(sys.argv[1])
spec=json.loads(Path(__file__).with_name('em-source.json').read_text())

for crop,record in spec.items():
 size=np.array(record['shape'])
 ds=record['library']
 folder=ds+'/'+ds+'.zarr/recon-1/'
 key=folder+'labels/groundtruth/'+crop+'/all/'
 offset=np.array(record['origin'])
 start=np.array(record['start'])
 ids,step,p=volume(dest,key,'s1',start,size)
 raw,s,q=volume(dest,folder+'em/fibsem-uint8/','s0',offset+start,size)
 assert np.allclose(s,step) and np.allclose(s,record['step'])
 assert np.allclose((p-q)/step,offset,atol=.001,rtol=0)
 assert hashlib.sha256(raw.tobytes()).hexdigest()==record['emSha256']
 assert hashlib.sha256(ids.tobytes()).hexdigest()==record['gtSha256']
 np.savez_compressed(dest/(crop+'.npz'),raw=raw,ids=ids,key=key,source=ds,step=step,origin=offset,start=start)
 print(ds,crop,raw.shape,flush=True)
