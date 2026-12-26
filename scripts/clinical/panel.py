"""Extract three fields per stain from de-identified IDC CGCI-HTMCP-DLBCL.

Usage: python scripts/clinical/panel.py <data dir>. For each key in
panel.json supply ly0<key>/native.dcm and ly0<key>/overview.dcm using the
VOLUME instance keys from idc-open-data.s3.amazonaws.com. The orientation
hints and centres were reviewed on thumbnails aligned by gross outline.
At native scale use only integer crops, with no registration or colour
correction baked into the source pixels.
"""
from pathlib import Path
import json
from argparse import ArgumentParser
from hashlib import file_digest, sha256
from urllib.request import urlopen
from PIL import Image
import pydicom as pd
from pydicom.encaps import generate_frames,encapsulate
from pydicom.pixels import iter_pixels

here=Path(__file__).resolve().parent
records=json.loads((here/'panel.json').read_text())
dim=1920
base='https://idc-open-data.s3.amazonaws.com/'
names={'he':'H&E','ki67':'Ki-67','tp53':'p53','cd79a':'CD79a','eber':'EBER ISH'}
def verified(target, key, digest, download):
    if not target.is_file() and download:
        target.parent.mkdir(parents=True, exist_ok=True)
        with urlopen(base + key, timeout=180) as response:
            body = response.read(130_000_001)
            if sha256(body).hexdigest() != digest:
                raise ValueError('Unexpected IDC object, check the attribution record')
            target.write_bytes(body)
    with target.open('rb') as f:
        if file_digest(f, 'sha256').hexdigest() != digest:
            raise ValueError('Mismatched input ' + str(target))
        f.seek(0)
        return pd.dcmread(f)


def check(d):
    if not (d.ImageType[2]=='VOLUME' and d.DimensionOrganizationType=='TILED_FULL'
            and d.BurnedInAnnotation=='NO' and d.Rows==d.Columns
            and d.Modality=='SM' and d.Rows<=1024):
        raise ValueError('Unexpected image type or annotation status')
    return float(d.SharedFunctionalGroupsSequence[0].PixelMeasuresSequence[0].PixelSpacing[0])*1000

def crop(d,rects):
    tile=d.Columns
    W,H=d.TotalPixelMatrixColumns,d.TotalPixelMatrixRows
    cols=(W+tile-1)//tile
    def tiles(a,b,c,e):
        assert 0<=a<c<=W and 0<=b<e<=H
        return [(i,j) for j in range(b//tile,(e+tile-1)//tile)
                for i in range(a//tile,(c+tile-1)//tile)]
    ids={j*cols+i for rect in rects for i,j in tiles(*rect)}
    frames=[v for i,v in enumerate(generate_frames(d.PixelData,number_of_frames=int(d.NumberOfFrames))) if i in ids]
    assert len(frames)==len(ids)
    d.PixelData=encapsulate(frames)
    d.NumberOfFrames=len(frames)
    for attr in ('ExtendedOffsetTable','ExtendedOffsetTableLengths'):
        if attr in d:del d[attr]
    decoded=dict(zip(sorted(ids),iter_pixels(d)))
    for a,b,c,e in rects:
        image=Image.new('RGB',(c-a,e-b),'white')
        for i,j in tiles(a,b,c,e):
            image.paste(Image.fromarray(decoded[j*cols+i]),(i*tile-a,j*tile-b))
        yield image

def render(cache, dest, download):
    dest.mkdir(parents=True, exist_ok=True)
    data={}
    study=set()
    for key,it in records.items():
        folder=cache/('ly0'+key)
        d=verified(folder/'native.dcm', it['native'], it['sha256']['native'], download)
        assert check(d)==.2525 and d.SeriesDescription.strip()==it['desc']
        assert [d.TotalPixelMatrixColumns,d.TotalPixelMatrixRows]==it['size']
        study.add((d.PatientID,d.StudyInstanceUID))
        assert len(study)==1
        tag='lymph-'+key
        sub=verified(folder/'overview.dcm', it['overview'], it['sha256']['overview'], download)
        assert check(sub)==1.01 and sub.SeriesInstanceUID==d.SeriesInstanceUID
        small=next(crop(sub,[(0,0,sub.TotalPixelMatrixColumns,sub.TotalPixelMatrixRows)]))
        del sub
        assert max(abs(a-b/4) for a,b in zip(small.size,it['size']))<2
        small.thumbnail((1536,1536),Image.Resampling.LANCZOS)
        small.save(dest/(tag+'-map.webp'),quality=85,method=4)
        small.close()
        rects=[[x-dim//2,y-dim//2,x+dim//2,y+dim//2] for x,y in it['centers']]
        for i,image in enumerate(crop(d,rects)):
            image.save(dest/(tag+'-'+str(i)+'.webp'),quality=87,method=4)
            image.thumbnail((152,152),Image.Resampling.LANCZOS)
            preview='preview'+str(i) if i else 'thumb'
            image.save(dest/(tag+'-'+preview+'.webp'),quality=84,method=4)
        data[key]=dict(name=names.get(key,key.upper()),**{k:it[k] for k in ['size','angle','centers']})
        count=sum(f.stat().st_size for f in dest.glob(tag+'-*.webp'))
        print(key,count,flush=True)
    hdr="""// Generated from the VOLUME instances recorded in scripts/clinical/panel.json.
export const markerSize="""+str(dim)+"""
export const markerMpp=.2525
export const markerImages={
"""
    for key,item in data.items():
        hdr+='  '+key+':'+json.dumps(item,separators=(',',':'))+',\n'
    mapping = here.parents[1]/'src/clinical/fields.ts' if dest == here.parents[1]/'public/specimens' else dest/'fields.ts'
    mapping.write_text(hdr+'} as const\nexport type Marker=keyof typeof markerImages\n')


if __name__=='__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path)
    parser.add_argument('--out', type=Path, default=here.parents[1]/'public/specimens')
    parser.add_argument('--download', action='store_true')
    args = parser.parse_args()
    render(args.cache, args.out, args.download)
