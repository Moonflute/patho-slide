"""Exterior anatomy from BodyParts3D and NCI IDC segmentation data.

Run with the HRA workspace as first argument, alongside bp/ (OBJ) and
segments/ (preprocessed with segments.py), optionally followed by model IDs.
All source datasets have independent geometry. Never align different donors.
"""
from pathlib import Path
import re,json,sys
import numpy as np
from geometry import simplify,subdivide,smooth,emit,src

here=Path(__file__).resolve().parent
catalogue=json.loads((here/'regions.json').read_text())

def upright(p):
    # DBCLS and DICOM: x towards subject's left, y posterior, z superior.
    # Use the same right-handed x-left, y-superior, z-anterior view as HRA.
    return p[:,[0,2,1]]*[1.,1.,-1.]

def obj(code):
    text=(src.parent/'bp'/('FJ'+code+'.obj')).read_text()
    assert '# File ID : FJ'+code+'\n' in text and '# Compatibility version : 4.0' in text
    en=re.search(r'English name : (.+)',text)[1].strip().lower()
    fma='FMA:'+re.search(r'Concept ID : FMA(\d+)',text)[1]
    v=np.asarray([x.split()[1:4] for x in text.splitlines() if x.startswith('v ')],dtype='f8')
    f=np.array([[int(i.split('/')[0])-1 for i in x.split()[1:]] for x in text.splitlines() if x.startswith('f ')],dtype='i')
    assert f.shape[1]==3 and f.min()>=0 and f.max()<len(v)
    return en,fma,upright(v),f

def bp(key,desc):
    parts=[];labels=[]
    for ko,codes,*title in desc['parts']:
        labels.append(ko)
        for code in codes.split():
            name,ref,p,t=obj(code)
            if title:name=title[0];ref=''
            # Preserve fine branches and detailed bones. Subdivide coarser
            # original surfaces to remove planar facets, retaining seams.
            p,t=simplify(p,t,30000 if code=='3131' else 22000)
            target=17500 if key in ('testis','pituitary') else 8500
            if 'artery' in name or 'vein' in name or key=='gallbladder' and 'duct' in name:target=2700
            for _ in range(4):
                if len(t)>=target/2:break
                p,t=subdivide(p,t)
                p=smooth(p,t,.54)
                p=smooth(p,t,.33)
            if code in ('1895','3137','3143'):
                from geometry import normals
                x,y,z=p.T
                # Lobular surface relief, explicitly identified as illustrative.
                amp=.27 if code=='1895' else .145
                noise=np.sin(x*.72+y*.8)*np.cos(z*1.02+y*.41)+.54*np.sin(z*1.6+x*1.22)
                p+=normals(p,t)*amp*noise[:,None]
            parts.append((name,ref,p,t))
    return parts,labels

def build(key,desc):
    kind=desc['kind']
    if kind=='bp':parts,labels=bp(key,desc)
    else:
        from tomography import ct
        parts,labels=ct(key,desc,upright,src.parent/'segments')
    center=emit(key,kind+'-'+key,parts,limit=desc.get('limit',90000))
    if key=='lung-ct':(src.parent/'segments'/'lung-center.json').write_text(json.dumps(center.tolist()))
    target=src/(key+'.meta')
    metadata=json.loads(target.read_text())
    assert len(labels)==len(metadata['parts']),(key,len(labels),metadata['parts'])
    metadata['terms']=labels
    target.write_text(json.dumps(metadata,ensure_ascii=False))

if __name__=='__main__':
    for key,record in catalogue.items():
        if not sys.argv[2:] or key in sys.argv[2:]:
            build(key,record)
