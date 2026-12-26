"""Build the four confocal crops and previews from version 1 source objects.

CZI input and distributed arrays are C,Z,Y,X. Z planes retain acquisition
order. A single XY pixel is the rounded mean of a 2 x 2 input block.
All sizes and origins in the public manifest are X,Y,Z and zero-based.
"""
from hashlib import sha256
from pathlib import Path
import argparse
import json
import zlib

import czifile
import numpy as np
from PIL import Image
from scipy.ndimage import convolve1d

from obtain import checked, dataset, external, here, papers, root

out = root/'public/specimens/plexus'
palette = np.array([[255, 85, 54], [20, 181, 255], [183, 229, 41]], dtype='f')
# Display intervals for this teaching example only. Never calibrate a case
# against a different scan or interpret these as levels of protein expression.
bounds = {
    'donor': [[25, 150], [57, 179], [52, 100]],
    'margin': [[11, 25], [16, 26], [14, 25]],
    'transition': [[33, 53], [39, 80], [33, 69]],
    'distal': [[24, 35], [22, 40], [23, 45]],
}


def encode(cube):
    # Predict from the three previous bytes along X, Y and Z. Start anew
    # at each channel, passing its initial plane through unchanged. Modular
    # subtraction is exactly inverted in the browser's decompression worker.
    c, d, h, w = cube.shape
    plane = h*w
    a = cube.reshape(c, -1).astype('i2')
    pred = (a[:, :-plane] + a[:, plane-w:-w] + 2*a[:, plane-1:-1] + 2) >> 2
    a[:, plane:] -= pred
    return zlib.compress(a.astype('u1').tobytes(), 9)


def read(path, entry):
    checked(path, entry['sha256'], entry['size'])
    with czifile.CziFile(path) as container:
        scene = container.scenes[0]
        assert len(container.scenes) == 1 and scene.axes == 'CZYX'
        assert scene.dtype == np.uint8 and scene.shape[0] == 3 and scene.shape[2:] == (900, 900)
        channels = container.xml_element.findall('.//Information/Image/Dimensions/Channels/Channel')
        assert [round(float(ch.findtext('ExcitationWavelength'))) for ch in channels] == [561, 488, 633]
        assert [round(float(ch.findtext('EmissionWavelength'))) for ch in channels] == [622, 538, 706]
        assert all(scene.coord_units[k] == 'meter' for k in 'XYZ')
        microns = [round(scene.coord_scales[k]*1e6, 9) for k in 'XYZ']
        assert microns[:2] == [0.787215001]*2 and 1 <= microns[2] < 1.05
        data = scene.asarray(maxworkers=1)
    raw = list(reversed(data.shape[1:]))
    pooled = (data.reshape(3, -1, 450, 2, 450, 2).sum((3, 5), dtype='u2')+2)//4
    return pooled.astype('u1'), raw, microns


def mip(grid, window):
    # The thumbnail is a viewing aid. Unlike the compressed cube, this
    # overview includes a small lateral filter, display window and false colour.
    composite = np.zeros((*grid.shape[2:], 3), dtype='f')
    for i, (ch, (lo, hi)) in enumerate(zip(grid, window)):
        v = ch.astype('u2')
        for axis in [1, 2]:
            convolve1d(v, [1, 4, 1], axis, output=v, mode='nearest')
        maximum = ((v.max(0)+18)//36).astype('f')
        composite += np.clip((maximum-lo)/(hi-lo), 0, 1)[:, :, None]*palette[i]
    return Image.fromarray(np.clip(composite+.5, 0, 255).astype('u1'))


def bake(cache, entry, folder):
    name = entry['id']
    volume, raw, scale = read(cache/(name+'.czi'), entry)
    x, y, z = entry['origin']
    w, h, d = entry['extent']
    assert not any(v%2 for v in (x,y,w,h)) and all(v >= 0 for v in (x,y,z))
    box = volume[:, z:z+d, y//2:(y+h)//2, x//2:(x+w)//2]
    assert box.shape == (3,d,h//2,w//2)
    packed = encode(box)
    (folder/(name+'.vol')).write_bytes(packed)
    mip(volume, bounds[name]).save(folder/(name+'.webp'), quality=92, method=6)
    thumbnail = mip(box, bounds[name])
    thumbnail.thumbnail((112, 112), Image.Resampling.LANCZOS)
    thumbnail.save(folder/(name+'-thumb.webp'), quality=85, method=6)
    return dict(dims=[w//2,h//2,d], origin=entry['origin'], native=raw, pitch=scale, windows=bounds[name],
                size=len(packed), sha256=sha256(packed).hexdigest(), pixels=sha256(box.tobytes()).hexdigest())


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('folder', type=external)
    parser.add_argument('--record', action='store_true')
    args = parser.parse_args()
    cache = args.folder
    folder = cache/'converted'
    folder.mkdir(exist_ok=True)
    fields = {}
    for entry in dataset['fields']:
        obj = bake(cache, entry, folder)
        print(entry['id'], obj['size'], obj['pixels'], flush=True)
        fields[entry['id']] = obj
    files = [v['id']+suffix for v in dataset['fields'] for suffix in ('.vol','.webp','-thumb.webp')]
    for paper in papers:
        checked(cache/(paper['pmcid']+'.xml'), paper['xmlSha256'])
        for item in paper['images']:
            image = checked(cache/item['file'], item['sha256'], item['size'])
            with Image.open(image) as im:
                assert im.format == 'JPEG' and not im.getexif()
                im.load()
            name = item['id']+'.jpg'
            (folder/name).write_bytes(image.read_bytes())
            files.append(name)
    payload = json.dumps(fields, ensure_ascii=False, separators=(',', ':')).replace('},"', '},\n  "')
    source = root/'src/plexus/fields.ts'
    content = '// Generated from the four CZI crops by scripts/plexus/bake.py\nexport const fields='+payload+' as const\n'
    if args.record:
        source.write_text(content)
    elif source.read_text() != content:
        raise ValueError('Crop manifest changed')
    out.mkdir(parents=True, exist_ok=True)
    for name in files:
        source = (folder/name).read_bytes()
        if args.record:
            (out/name).write_bytes(source)
        elif source != (out/name).read_bytes():
            raise ValueError('Asset mismatch for '+name)
    print(len(files), 'files,', sum((folder/name).stat().st_size for name in files), 'bytes')


if __name__ == '__main__':
    main()
