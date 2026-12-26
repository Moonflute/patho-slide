"""Optional offline download of the exact public inputs for this release.

Reads only the published TIFF byte ranges or published WEBKNOSSOS grids
specified by sources.json. A build, a test and a site visit never run this.
"""
from argparse import ArgumentParser
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import quote
import json
import subprocess
import time

import numpy as np
from PIL import Image

here = Path(__file__).resolve().parent
source = json.loads((here / 'sources.json').read_text())
parser = ArgumentParser()
parser.add_argument('directory', type=Path)
parser.add_argument('--download', action='store_true', help='Fetch missing public input files')
args = parser.parse_args()
out = args.directory.resolve()
if out.is_relative_to(here.parents[1]):
    parser.error('Use a separate cache outside the repository.')
out.mkdir(parents=True, exist_ok=True)


def digest(path):
    with path.open('rb') as f:
        h = sha256()
        for buf in iter(lambda: f.read(1024**2), b''):
            h.update(buf)
        return h.hexdigest()


def read(url, size, start=0, end=None, layer=False):
    ranged = end is not None
    length = end - start if ranged else size
    if not args.download:
        raise FileNotFoundError(f'Missing local source for {url}. Use --download to fetch.')
    with TemporaryDirectory(dir=out) as directory:
        headers, response = [Path(directory) / s for s in ('headers', 'response')]
        cmd = ['curl', '-fsSL', '--proto', '=https', '--max-time', '120', '--max-filesize',
               str(length), '-D', str(headers), '-o', str(response)]
        if ranged:
            cmd.extend(['-r', f'{start}-{end-1}'])
        for attempt in range(5):
            if attempt:
                time.sleep(2**attempt)
            if subprocess.run(cmd + [url]).returncode or response.stat().st_size != length:
                continue
            text = headers.read_text().lower()
            if ranged and f'content-range: bytes {start}-{end-1}/{size}' not in text:
                continue
            if layer and 'missing-buckets: []' not in text:
                continue
            return response.read_bytes()
    raise RuntimeError('Could not verify response from ' + url)


def breast(study):
    url, size = study['root'] + study['file'], study['bytes']
    folder = out / 'tdlu54'
    folder.mkdir(exist_ok=True)
    ranges = [line.split() for line in (here / 'ranges.sha256').read_text().splitlines()]
    offset = None
    for checksum, number in ranges:
        z = int(number)
        target = folder / f'crop-{z:04d}.raw'
        if target.exists() and target.stat().st_size == 4*512*560*2:
            continue
        if not offset:
            hdr = study['header']
            head = read(url, size, 0, hdr['bytes'])
            assert sha256(head).hexdigest() == hdr['sha256']
            with Image.open(BytesIO(head)) as im:
                assert im.size == (1024, 1024) and im.mode == 'I;16B'
                assert abs(1/im.tag_v2[282] - .7905) < .0001 and 'spacing=0.8' in im.tag_v2[270]
                offset = im.tag_v2[273][0]
        start = offset + 2*(z*1024 + 32)*1024
        end = offset + 2*((z+3)*1024 + 544)*1024
        buf = read(url, size, start, end)
        assert sha256(buf).hexdigest() == checksum
        pixels = np.ndarray((4, 512, 560), dtype='>u2', buffer=buf, offset=160,
                            strides=(2*1024*1024, 2048, 2))
        target.write_bytes(pixels.tobytes())


def whole(url, name, record):
    target = out / name
    if target.exists():
        assert digest(target) == record['sha256'], f'Existing {name} differs from the archive'
        return
    n, chunk = record['bytes'], 8*1024**2
    with TemporaryDirectory(dir=out) as folder:
        pending = Path(folder) / name
        with pending.open('wb') as f:
            for i in range(0, n, chunk):
                f.write(read(url, n, i, min(i+chunk, n)) if n > chunk else read(url, n))
        assert digest(pending) == record['sha256']
        pending.rename(target)


def pancreas(study):
    for entry in study['files']:
        url = study['root'] + quote(study['folder'] + entry['path'])
        whole(url, entry['name'], entry)
    folder = out / 'pan'
    folder.mkdir(exist_ok=True)
    entries = [(True, 3036), (True, 4034)] + [(False, z) for z in range(2908, 3164, 16)]
    for full, z in entries:
        if full:
            x, y, w, h, d, dest = 0, 0, 1900, 1942, 1, out
        else:
            x, y, w, h, d, dest = 624, 736, 456, 448, 16, folder
        target = dest / f'p6_{x}_{y}_{z}_{w}_{h}_{d}_1.u16'
        size = w*h*d*2
        if target.exists() and target.stat().st_size == size:
            continue
        url = study['layer'] + f'?x={x}&y={y}&z={z}&width={w}&height={h}&depth={d}&mag=1-1-1'
        target.write_bytes(read(url, size, layer=True))


if __name__ == '__main__':
    breast(source['lobule'])
    kidney = source['tubule']
    whole(kidney['root'] + kidney['file'], 'kidney.tif', kidney)
    pancreas(source['acinus'])
    print('Source files present. Run bake.py to verify the extracted pixels.')
