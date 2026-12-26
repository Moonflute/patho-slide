"""Offline extraction of selected CC BY 4.0 NCI IDC anatomical masks.

Input DICOM SEG slices must be binary with axial LPS orientation. No patient
fields or DICOM headers are written. Names are only the organ labels. The
source objects and their CC BY records are pinned alongside the model index.
"""
from pathlib import Path
from collections import defaultdict
import re,sys
import numpy as np
import pydicom

selected=re.compile(r'^(th[y]roid gland|[ct][0-9]+ vertebra|aorta|trachea.*|esophagus|common carotid artery.*|brachiocephalic (artery|vein).*|subclavian artery.*|heart|.*lung.*|pulmonary (vein|artery)|portal vein and splenic vein|spleen|kidney \((?:left|right)\)|gallbladder|adrenal gland.*|liver|stomach|pancreas|duodenum|small intestine|colon|(?:in|su)ferior vena cava|superior vena cava|spinal cord|first rib.*)$',re.I)

def extract(path,folder):
    src=pydicom.dcmread(path)
    assert src.Modality=='SEG' and src.SegmentationType=='BINARY' and src.BitsAllocated==1
    assert not src.file_meta.TransferSyntaxUID.is_compressed
    base=src.SharedFunctionalGroupsSequence[0]
    props=base.PixelMeasuresSequence[0]
    assert np.allclose(base.PlaneOrientationSequence[0].ImageOrientationPatient,[1,0,0,0,1,0])
    assert (src.Rows*src.Columns)%8==0 and src.Columns%8==0
    frames=int(src.NumberOfFrames)
    raw=np.frombuffer(src.PixelData,'u1',frames*src.Rows*src.Columns//8).reshape(frames,src.Rows,src.Columns//8)
    parts={int(p.SegmentNumber):p.SegmentLabel for p in src.SegmentSequence}
    step=np.array([*reversed(list(map(float,props.PixelSpacing))),float(getattr(props,'SpacingBetweenSlices',props.SliceThickness))])
    position=defaultdict(list)
    for j,frame in enumerate(src.PerFrameFunctionalGroupsSequence):
        part=int(frame.SegmentIdentificationSequence[0].ReferencedSegmentNumber)
        if not selected.fullmatch(parts[part]):continue
        coord=list(map(float,frame.PlanePositionSequence[0].ImagePositionPatient))
        position[part].append([*coord,j])
    folder.mkdir(exist_ok=True)
    for part,locations in position.items():
        coords=np.array(locations)[:,:3]
        xyz=coords.min(axis=0)
        offsets=(coords-xyz)/step
        assert np.max(np.abs(offsets-np.rint(offsets)))<.05 and np.allclose(offsets[:,:2],0)
        z=np.rint(offsets[:,2]).astype(int)
        mask=np.zeros((z.max()+1,src.Rows,src.Columns//8),'u1')
        mask[z]=raw[[int(a[3]) for a in locations]]
        ys,cols=np.nonzero(mask.max(axis=0))
        if not len(ys):continue
        m=mask[:,ys.min():ys.max()+1,cols.min():cols.max()+1]
        xyz+=step*np.array([cols.min()*8,ys.min(),0])
        np.savez_compressed(folder/(str(part)+'.npz'),origin=xyz,step=step,packed=m,name=parts[part])

def read_part(file):
    with np.load(file) as d:
        v=np.unpackbits(d['packed'],axis=2,bitorder='little')
        return str(d['name']),d['origin'],d['step'],v.transpose(2,1,0)

if __name__=='__main__':
    for arg in sys.argv[1:]:
        p=Path(arg)
        dest=p.with_suffix('.parts')
        extract(p,dest)
        print(p.stem,len(list(dest.glob('*.npz'))),flush=True)
