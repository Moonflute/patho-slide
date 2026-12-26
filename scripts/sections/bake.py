"""Convert published human volume crops to bounded, prefiltered teaching grids.

Input and output are C-contiguous in Z,Y,X. Stored landmarks and the public
manifest use X,Y,Z. Source corners below are zero-based, half-open intervals.
"""
from hashlib import sha256
from pathlib import Path
import argparse
import json
import sys
import zlib

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, label, find_objects

here = Path(__file__).resolve().parent
root = here.parents[1]
sys.path.insert(0, str(here.parent / 'human'))
from predict import encode

parser = argparse.ArgumentParser()
parser.add_argument("sources", type=Path)
parser.add_argument("--record", action="store_true", help="Record reviewed raw crop and output checksums")
parser.add_argument("only", nargs="*")
args = parser.parse_args()
cache = args.sources.resolve()
if cache.is_relative_to(root):
    raise ValueError('Do not commit the private working directory of public TIFF source files')
names = ('lobule', 'tubule', 'acinus')
sources = here / 'crops.json'
index = json.loads(sources.read_bytes()) if sources.exists() else {}


def stack(key):
    if key == 'lobule':
        # Paavolainen et al., S-BIAD1136, image_54.tif.
        # Each 4-plane range already starts at (80,32,z) and ends at (640,544,z+4).
        b = np.concatenate([
            np.fromfile(cache / 'tdlu54' / f'crop-{z:04d}.raw', dtype='>u2').reshape(4, 512, 560)
            for z in range(580, 804, 4)
        ])
        return b[:, 68:468, 40:520], [120, 100, 580], [790.5, 790.5, 800], 2, 4095
    if key == 'tubule':
        # Ronchi, S-BIAD4204, overview. The study records 500 nm across
        # all axes, but ImageJ states a different spacing. Do not use Z
        # for measurements. XY calibration is present in the file itself.
        p = cache / 'kidney.tif'
        with Image.open(p) as im:
            assert im.size == (2023, 1517) and im.mode == 'L'
            assert 'images=126' in im.tag_v2[270] and 'spacing=2.461632' in im.tag_v2[270]
            assert all(abs(im.tag_v2[t]-2) < .001 for t in (282, 283))
            assert im.tag_v2[259] == 1
            a = np.memmap(p, dtype='u1', mode='r', shape=(126, 1517, 2023), offset=im.tag_v2[273][0])
        return a[40:116, 660:896, 936:1224], [936, 660, 40], [500, 500, 500], 1, 255
    # Hessel & Salg, S-BIAD2917, P_6_10_2. WEBKNOSSOS xray layer at 1-1-1.
    a = np.concatenate([
        np.fromfile(cache / 'pan' / f'p6_624_736_{z}_456_448_16_1.u16', dtype='<u2').reshape(16, 448, 456)
        for z in range(2908, 3164, 16)
    ])
    # Compare two independently hosted full slices, not just the previews.
    for z in (3036, 4034):
        full = np.fromfile(cache / f'p6_0_0_{z}_1900_1942_1_1.u16', dtype='<u2').reshape(1942, 1900)
        with Image.open(cache / f'raw{z}.tiff') as im:
            assert np.array_equal(full, np.asarray(im))
        if z == 3036:
            assert np.array_equal(full[736:1184, 624:1080], a[z-2908])
    return a, [624, 736, 2908], [650, 650, 650], 2, 65535


def teaching(raw, stride, maximum):
    if stride == 1:
        return np.ascontiguousarray(raw, dtype=np.uint8)
    z, y, x = (n // stride for n in raw.shape)
    # Averages of complete neighbourhoods. No synthetic detail, denoising
    # model, interpolation across missing slices, or tissue classification.
    totals = raw.reshape(z, stride, y, stride, x, stride).sum(axis=(1, 3, 5), dtype=np.uint32)
    width = maximum * stride**3
    return ((np.minimum(totals, width) * 255 + width // 2) // width).astype('u1')


def trace(key, data):
    # Reproducible signal examples, not validated anatomical segmentations.
    # Only use the same values available in the public 8-bit grid. No
    # interpolation between independent sections or external model weights.
    sigma = {'lobule': 1.2, 'tubule': 1.45, 'acinus': 1.8}[key]
    base = data.astype(np.float32)
    mean = gaussian_filter(base, sigma, mode='nearest')
    if key == 'acinus':
        # Regions with low local variation, within a broad attenuation
        # window. Do not infer the identity of individual structures.
        variance = gaussian_filter(base**2, sigma, mode='nearest') - mean**2
        groups, _ = label((variance <= 11**2) & (mean > 68) & (mean < 132))
        counts = np.bincount(groups.flat)
        selected = (groups != 0) & (counts[groups] > 5400)
    else:
        groups, _ = label(mean >= 152 if key == 'lobule' else mean <= 137)
        x, y, z = (108, 162, 56) if key == 'lobule' else (107, 72, 27)
        assert groups[z, y, x] > 0
        selected = groups == groups[z, y, x]
    box = find_objects(selected.astype(np.uint8))[0]
    area = [[v.start for v in box[::-1]], [v.stop - v.start for v in box[::-1]]]
    mask = np.packbits(selected, bitorder='little')
    return mask, {'box': area, 'selected': int(selected.sum()),
                  'components': int(label(selected)[1]), 'sha256': sha256(mask).hexdigest()}


for key in args.only or names:
    assert key in names
    raw, origin, spacing, stride, maximum = stack(key)
    raw = np.ascontiguousarray(raw, dtype='<u2' if raw.itemsize==2 else 'u1')
    data = teaching(raw, stride, maximum)
    mask, region = trace(key, data)
    body = zlib.compress(bytes(encode(data)) + mask.tobytes(), 9)
    row = {
        'origin': origin, 'nm': spacing, 'stride': stride, 'maximum': maximum,
        'shape': list(raw.shape[::-1]), 'clipped': int(np.sum(data == 255)),
        'rawSHA256': sha256(raw).hexdigest(), 'teachingSHA256': sha256(data).hexdigest(),
        'bytes': len(body), 'region': region
    }
    if args.record:
        index[key] = row
    else:
        assert index[key] == row
    path = root / 'public' / 'specimens' / f'tissue-{key}.vol'
    if not path.exists() or path.read_bytes() != body:
        path.write_bytes(body)
    print(key, data.shape, len(body), np.percentile(data, [1, 5, 25, 50, 75, 95, 99]), flush=True)

if args.record:
    ordered = {k: index[k] for k in names if k in index}
    sources.write_text(json.dumps(ordered, indent=2) + '\n')
if all(k in index for k in names):
    table = ["// Generated by scripts/sections/bake.py. Zero-based native index of each",
             "// crop, delivered X/Y spacing and Z spacing in nanometres.",
             "import type {Vector} from '../barrier/volumes.ts'",
             "type Geometry={dims:Vector;corner:Vector;step:number;zStep:number;stride:number;bytes:number;box:[Vector,Vector]}",
             "export const humanGrids={"]
    for name in names:
        r = index[name]
        spec = {'dims':[n//r['stride'] for n in r['shape']], 'corner':r['origin'],
                'step':int(r['nm'][0]*r['stride']), 'zStep':int(r['nm'][2]*r['stride']),
                'stride':r['stride'], 'bytes':r['bytes'], 'box':r['region']['box']}
        table.append("  "+name+":"+json.dumps(spec, separators=(',', ':'))+",")
    table.extend(["} satisfies Record<string,Geometry>", "export type Tissue=keyof typeof humanGrids"])
    (root / 'src/sections/grids.ts').write_text('\n'.join(table)+'\n')
