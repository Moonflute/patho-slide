"""Prepare only the 77 selected axial CT slices for volumes.py.

Read the recorded de-identified IDC objects into memory only if requested.
Keep only interior HU crops, with no DICOM files or headers saved.
"""
from argparse import ArgumentParser
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from urllib.request import urlopen
import json
import numpy as np
import pydicom as pd

study = json.loads(Path(__file__).with_name('thorax.json').read_text())
base = 'https://idc-open-data.s3.amazonaws.com/' + study['series'] + '/'


def read(key, series, expected):
    with urlopen(base + key + '.dcm', timeout=60) as res:
        body = res.read(650_001)
    assert 505_000 < len(body) < 650_000
    d = pd.dcmread(BytesIO(body))
    assert d.Modality == 'CT' and d.SeriesInstanceUID == series
    assert d.get('BurnedInAnnotation', 'NO') == 'NO'
    xyz = expected[d.SOPInstanceUID]
    assert np.allclose(d.ImagePositionPatient, xyz, atol=1e-3)
    assert np.allclose(d.ImageOrientationPatient, [1, 0, 0, 0, 1, 0], atol=1e-5)
    assert np.allclose(d.PixelSpacing, [.976562, .976562], atol=1e-5)
    assert d.pixel_array.shape == (512, 512)
    raw = d.pixel_array.astype('f4') * float(d.RescaleSlope) + float(d.RescaleIntercept)
    return xyz[2], raw[168:396, 112:416].round().astype('<i2')


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('--download', action='store_true')
    args = parser.parse_args()
    root = args.directory / 'segments'
    dest = root / 'thorax'
    dest.mkdir(parents=True, exist_ok=True)
    seg = pd.dcmread(root / 'clinical.dcm', stop_before_pixels=True)
    series = seg.ReferencedSeriesSequence[0].SeriesInstanceUID
    positions = {}
    for frame in seg.PerFrameFunctionalGroupsSequence:
        k = int(frame.SegmentIdentificationSequence[0].ReferencedSegmentNumber)
        if k not in (10, 11, 12, 13, 14, 15, 16, 46, 47, 48):
            continue
        sop = frame.DerivationImageSequence[0].SourceImageSequence[0].ReferencedSOPInstanceUID
        xyz = np.asarray(frame.PlanePositionSequence[0].ImagePositionPatient, dtype='f8')
        if -510 < xyz[2] < -243:
            positions[sop] = xyz
    assert len(study['crop']) == 77
    observed = []
    for key, expected in study['crop'].items():
        target = dest / (key + '.npz')
        fetch = not target.exists() and args.download
        if fetch:
            z, pixels = read(key, series, positions)
        else:
            with np.load(target) as saved:
                z, pixels = float(saved['z']), saved['pixels']
        if sha256(np.asarray(pixels, dtype='<i2').tobytes()).hexdigest() != expected:
            raise ValueError('CT pixels do not match the source record')
        observed.append(z)
        if fetch:
            np.savez_compressed(target, z=z, pixels=pixels)
    assert np.allclose(sorted(observed), sorted(v[2] for v in positions.values()))
    print(len(observed), 'interior CT crops verified')


if __name__ == '__main__':
    main()
