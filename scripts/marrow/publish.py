"""Export selected complete cell boxes and untouched JPEG fragments from IDC.
See README.md for attribution, provenance, dependency versions and usage.
"""
import argparse
from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path
import urllib.request

import numpy as np
from PIL import Image, ImageCms
import io
import pydicom

here = Path(__file__).resolve().parent
project = here.parents[1]
manifest = json.loads((here / 'manifest.json').read_text())
labels = manifest['labels']


def check(condition, message):
    if not condition:
        raise ValueError(message)


def source(name, url, digest, start=None, size=None):
    path = cache / name
    if options.fetch and not path.is_file():
        endpoint = manifest['base'] + url
        headers = {} if start is None else {'Range': f'bytes={start}-{start+size-1}'}
        with urllib.request.urlopen(urllib.request.Request(endpoint, headers=headers), timeout=90) as res:
            if headers:
                check(res.status == 206 and res.getheader('Content-Range', '').startswith(
                    f'bytes {start}-{start+size-1}/'), 'Invalid byte range')
            content = res.read((size or 20 * 1024 * 1024) + 1)
        check(sha256(content).hexdigest() == digest, 'Unexpected download ' + name)
        path.write_bytes(content)
    check(sha256(path.read_bytes()).hexdigest() == digest, 'Corrupt input ' + name)
    return path


def slide(record):
    prefix = source('table%d.dcm' % record['index'], record['slide'], record['sha256'], 0, record['header'])
    ds = pydicom.dcmread(prefix, stop_before_pixels=True)
    check(ds.Modality == 'SM' and ds.DimensionOrganizationType == 'TILED_FULL'
          and ds.Rows == ds.Columns == 1024
          and str(ds.file_meta.TransferSyntaxUID) == '1.2.840.10008.1.2.4.50', 'Expected tiled baseline JPEG')
    icc = ImageCms.ImageCmsProfile(io.BytesIO(ds.OpticalPathSequence[0].ICCProfile))
    check(ImageCms.getProfileDescription(icc).startswith('sRGB'), 'Unexpected colour space')
    step_y, step_x = ds.SharedFunctionalGroupsSequence[0].PixelMeasuresSequence[0].PixelSpacing
    spacing = [round(float(step) * 1000, 8) for step in (step_x, step_y)]
    offsets = np.frombuffer(ds.ExtendedOffsetTable, dtype='<u8')
    sizes = np.frombuffer(ds.ExtendedOffsetTableLengths, dtype='<u8')
    # This conversion includes the 8 byte fragment header in the recorded lengths.
    check(len(offsets) == len(sizes) == ds.NumberOfFrames
          and np.array_equal(np.diff(offsets), sizes[:-1]), 'Unexpected offset table')
    data = prefix.read_bytes()
    start = data.index(bytes.fromhex('e07f10004f420000fffffffffeff00e000000000')) + 20
    check(data[start:start+4] == bytes.fromhex('feff00e0'), 'Missing item')
    columns = (ds.TotalPixelMatrixColumns + 1023) // 1024
    check(columns * ((ds.TotalPixelMatrixRows + 1023)//1024) == ds.NumberOfFrames, 'Only one plane is supported')
    return ds, spacing, offsets + (start + 8), sizes - 8, columns


def rectangles(record, ds):
    index = record['index']
    sessions = []
    for n, ann in enumerate(record['annotations']):
        name = f'a{index}.dcm' if not n else f'v{index}_{n-1}.dcm'
        layer = pydicom.dcmread(source(name, ann['key'], ann['sha256']))
        check(layer.PixelOriginInterpretation == 'VOLUME' and layer.AnnotationCoordinateType == '2D'
              and layer.ReferencedImageSequence[0].ReferencedSOPInstanceUID == ds.SOPInstanceUID
              and layer.ReferencedSeriesSequence[0].SeriesInstanceUID == ds.SeriesInstanceUID,
              'Wrong slide or coordinate system')
        check(layer.SeriesDescription.startswith(f'Session {n-1}:' if n else 'Consensus:'), 'Wrong layer')
        boxes = {}
        for group in layer.AnnotationGroupSequence:
            check(group.AnnotationGroupGenerationType == 'MANUAL' and group.GraphicType == 'RECTANGLE',
                  'Only manual rectangles supported')
            points = np.frombuffer(group.PointCoordinatesData, '<f4').reshape(-1, 4, 2)
            numbers, = [np.frombuffer(m.MeasurementValuesSequence[0].FloatingPointValues, '<f4')
                        for m in group.MeasurementsSequence
                        if m.ConceptNameCodeSequence[0].CodeMeaning == 'single cell identifier']
            check(len(points) == group.NumberOfAnnotations == len(numbers), 'Mismatched counts')
            check(np.all(points == np.floor(points)), 'Non-integral bounds')
            for num, pts in zip(numbers, points):
                check(num not in boxes and int(num) == num, 'Duplicate or non-integral cell identifier')
                boxes[int(num)] = (group.AnnotationGroupLabel, tuple(map(int, (*pts.min(0), *pts.max(0)))))
        sessions.append(boxes)
    return sessions[0], sessions[1:]


def extract(key, x, y, w, h, layers):
    consensus, sessions = layers
    output = []
    for num, (name, rect) in consensus.items():
        l, t, r, b = rect
        if not (x <= l < r <= x+w and y <= t < b <= y+h):
            continue
        check(num not in selected, 'Overlapping fields')
        selected.add(num)
        readings = []
        for layer in sessions:
            if num in layer:
                label, match = layer[num]
                check(match == rect, 'Session coordinates disagree')
                readings.append(labels.index(label))
        check(len(readings) >= 2, 'Unconfirmed box')
        output.append([l-x, t-y, r-l, b-t, labels.index(name), *sorted(readings)])
    check(output, 'Empty field ' + key)
    return sorted(output, key=lambda row: (row[1]+row[3]/2, row[0]+row[2]/2))


def generate():
    slides = {m['index']: m for m in manifest['slides']}
    frames = {(f['case'], f['x'], f['y']): f for f in manifest['frames']}
    jpeg = {}
    layers = {}
    groups = []
    records = []
    for key, index, x, y, w, h in manifest['fields']:
        info = slides[index]
        ds, spacing, offsets, sizes, columns = slide(info)
        if index not in layers:
            layers[index] = rectangles(info, ds)
        diagnosis = ds.AdmittingDiagnosesDescription
        if diagnosis not in groups:
            groups.append(diagnosis)
        entries = extract(key, x*1024, y*1024, w*1024, h*1024, layers[index])
        for slot in range(w*h):
            col, row = x+slot%w, y+slot//w
            frame = frames.pop((index, col, row))
            pos = row*columns + col
            check((int(offsets[pos]), int(sizes[pos])) == (frame['start'], frame['size']), 'Wrong frame')
            path = source(f's{index}-{col}-{row}.jpg', info['slide'], frame['sha256'], frame['start'], frame['size'])
            data = path.read_bytes()
            check(data.startswith(b'\xff\xd8') and data.rstrip(b'\0').endswith(b'\xff\xd9'), 'Broken JPEG')
            with Image.open(path) as im:
                im.load()
                check(im.size == (1024, 1024) and not im.getexif() and not im.info.get('comment'), 'JPEG metadata')
            jpeg[f'bm-{key}-{slot}.jpg'] = data
        records.append(dict(id=key, group=groups.index(diagnosis), cols=w, rows=h, step=spacing, boxes=entries))
    check(not frames, 'Orphan frame')
    counts = Counter(labels[b[4]] for r in records for b in r['boxes'])
    check(set(counts) == set(labels), 'Incomplete label set')
    packed = json.dumps(records, separators=(',', ':')).replace('},{"id"', '},\n{"id"')
    result = f"""// Generated by scripts/marrow/publish.py from IDC. See specimens/marrow.html for credit.
export const labels={json.dumps(labels)} as const
export type Label=typeof labels[number]
export const diagnoses={json.dumps(groups, indent=2)} as const
"""
    (project / 'src/marrow/source.ts').write_text(result)
    result = f"""// Generated by scripts/marrow/publish.py from IDC. See specimens/marrow.html for credit.
export {{labels,diagnoses}} from './source.ts'
export type {{Label}} from './source.ts'
export type Box=[x:number,y:number,w:number,h:number,label:number,...sessions:number[]]
export type Field={{id:string;group:number;cols:number;rows:number;step:[number,number];boxes:Box[]}}
export const fields:Field[]={packed}
"""
    for filename, data in jpeg.items():
        (project / 'public/specimens' / filename).write_bytes(data)
    (project / 'src/marrow/fields.ts').write_text(result)
    print(len(layers), 'slides,', len(records), 'fields,', len(jpeg), 'JPEGs,', len(selected), 'boxes')
    print(len(counts), 'labels,', counts['no_consensus_found'], 'without consensus')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path, help='local IDC input directory, outside public/')
    parser.add_argument('--fetch', action='store_true', help='download missing source objects and byte ranges')
    options = parser.parse_args()
    cache = options.cache.resolve()
    check(not cache.is_relative_to(project / 'public'), 'Do not serve source headers')
    if options.fetch:
        cache.mkdir(parents=True, exist_ok=True)
    selected = set()
    generate()
