"""Rebuild the three reference WSI tile sets from the frozen IDC VOLUME objects.

Run with a local cache containing <key>/native.dcm and <key>/overview.dcm.
Use --download to fetch just the six credited public objects. No attributes,
slide labels or DICOM headers are written to the public tree.
"""
from argparse import ArgumentParser
from pathlib import Path
import json
from PIL import Image
from pydicom.pixels import iter_pixels
from panel import check, crop, verified

here = Path(__file__).resolve().parent
records = json.loads((here / 'reference.json').read_text())


def source(cache, item, kind, download):
    target = cache / item['key'] / (kind + '.dcm')
    expected = item[kind]
    d = verified(target, expected['object'], expected['sha256'], download)
    spacing = check(d)
    assert abs(spacing - expected['mpp']) < 1e-8
    assert [d.TotalPixelMatrixColumns, d.TotalPixelMatrixRows] == expected['size']
    return d


def overview(d):
    w, h = d.TotalPixelMatrixColumns, d.TotalPixelMatrixRows
    image = Image.new('RGB', (w, h), 'white')
    cols = (w + d.Columns - 1) // d.Columns
    assert int(d.NumberOfFrames) == cols * ((h + d.Rows - 1) // d.Rows)
    for i, pixels in enumerate(iter_pixels(d)):
        y, x = divmod(i, cols)
        image.paste(Image.fromarray(pixels), (x * d.Columns, y * d.Rows))
    return image


def pyramid(image, dest, highest):
    for level in range(highest, -1, -1):
        w, h = image.size
        for y in range(0, h, 512):
            row = dest / str(level) / str(y // 512)
            row.mkdir(exist_ok=True, parents=True)
            for x in range(0, w, 512):
                box = (x, y, min(w, x + 512), min(h, y + 512))
                image.crop(box).save(row / f'{x // 512}.webp', quality=81, method=3)
        if level:
            image = image.resize(((w+1)//2, (h+1)//2), Image.Resampling.LANCZOS)


def tile(item, cache, dest, download):
    small = source(cache, item, 'overview', download)
    full = source(cache, item, 'native', download)
    assert small.SeriesInstanceUID == full.SeriesInstanceUID
    assert abs(item['mpp'] / item['native']['mpp'] - 4) < .005
    W, H = item['width'], item['height']
    w, h = item['native']['size']
    r = item['radius']
    # Detail tiles cover a 128 x 128 region on the published reference level.
    # Account for rounding in each dimension of the scanner pyramid.
    regions = {
        (i, j): (round(i * 128*w/W), round(j * 128*h/H),
                 round((i+1) * 128*w/W), round((j+1) * 128*h/H))
        for x, y in item['points']
        for i in range(x//128-r, x//128+r+1)
        for j in range(y//128-r, y//128+r+1)
    }
    for (i, j), image in zip(regions, crop(full, regions.values()), strict=True):
        row = dest / 'detail' / str(j)
        row.mkdir(parents=True, exist_ok=True)
        image.save(row / f'{i}.webp', quality=86, method=3)
    pyramid(overview(small), dest, item['maxLevel'])
    print(item['key'], (W, H), 'detail', len(regions), flush=True)


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path)
    parser.add_argument('--out', type=Path, default=here.parents[1] / 'public/wsi')
    parser.add_argument('--download', action='store_true')
    args = parser.parse_args()
    for key, item in records.items():
        tile(item, args.cache, args.out / key, args.download)
