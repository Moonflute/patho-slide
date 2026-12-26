"""Small grayscale contact-sheet thumbnails. Use identical display scaling to EMDesk."""
from pathlib import Path
from PIL import Image
import numpy as np
import sys,json,zlib
out=Path(__file__).resolve().parents[2]/'public/specimens'
for f in Path(sys.argv[1]).glob('em-*.json'):
 d=json.loads(f.read_text())
 image=zlib.decompress((out/(d['key']+'.vol')).read_bytes())
 raw=np.frombuffer(image,dtype='u1',count=np.prod(d['axes'])).reshape(d['axes'])
 a,b=d['window']
 m=np.clip((raw[d['position']].astype('f4')-a)*(255/(b-a)),0,255)
 Image.fromarray(m.round().astype('u1')).resize((112,112),Image.Resampling.LANCZOS).save(out/(d['key']+'.webp'),quality=90)

# Companion cards for the two tomograms. Show the middle axial plane.
import re
from predict import restore
coords=(out.parents[1]/'src/human/grid.ts').read_text()
grids=json.loads(coords[coords.index('{',coords.index('export const grids')):])
for key in ('chest','brain'):
 x,y,z=grids[key]['dims']
 ct=key=='chest'
 suffix='' if ct else '-p2'
 data=zlib.decompress((out/('study-'+key+suffix+'.vol')).read_bytes())
 if not ct:data=restore(data,x,y)
 v=np.frombuffer(data,dtype='<i2' if ct else 'u1',count=x*y*z).reshape(z,y,x)
 plane=v[z//2]
 if ct:plane=np.clip((plane.astype('f4')+550)*(255/1500)+128,0,255)
 Image.fromarray(plane.astype('u1')).save(out/('study-'+key+'.webp'),quality=94)
