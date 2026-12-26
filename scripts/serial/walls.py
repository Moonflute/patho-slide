"""Sample the observed tissue next to each manual border for a faint surface
texture. Each row is a slice, not a synthetic stain or a complete gland wall.
"""
import json
import subprocess

from PIL import Image
import cv2 as cv
import numpy as np

from register import ROOT

public = ROOT.parents[1] / 'public/specimens'


def profile():
    js = """import {contours,smooth} from './src/serial/traces.ts'
const rows=Object.fromEntries(Object.entries(contours).map(([n,curves])=>[n,curves.map(c=>smooth(c,32))]))
console.log(JSON.stringify(rows))"""
    paths = json.loads(subprocess.check_output(
        ['node', '--input-type=module', '-e', js], cwd=ROOT.parents[1]))
    frames = json.loads((ROOT / 'manifest.json').read_text())["colon"]["frames"]
    texture = np.zeros((4, len(frames), 384, 3), np.uint8)
    for i, frame in enumerate(frames):
        n = frame['n']
        a, b, c, d, e, f = frame['m']
        back = np.linalg.inv([[a, c, e], [b, d, f], [0, 0, 1]])
        x, y, w, h = frame['box']
        low, high = (np.array(Image.open(public / f'seq-c{p}-{n}.webp')) for p in (1, 4))
        for g, curve in enumerate(paths[str(n)]):
            xy = np.asarray([[p['x'], p['y']] for p in curve])
            direction = np.roll(xy, -1, axis=0) - np.roll(xy, 1, axis=0)
            direction /= np.linalg.norm(direction, axis=1, keepdims=True)
            normal = direction[:, ::-1] * [-1, 1]
            # Median over a narrow inward band reduces single-pixel outliers.
            mapped = xy + normal * np.linspace(1.5, 6, 9).reshape(-1, 1, 1)
            pt = mapped @ back[:2, :2].T + back[:2, 2]
            detail = (pt - [x, y]) * [1280/w, 960/h]
            src = cv.remap(low, (pt - .5).astype('float32'), None, cv.INTER_LINEAR)
            cv.remap(high, (detail - .5).astype('float32'), None, cv.INTER_LINEAR,
                     dst=src, borderMode=cv.BORDER_TRANSPARENT)
            texture[g, i] = np.median(src, axis=0)
    Image.fromarray(texture.reshape(-1, 384, 3)).save(public / 'seq-margin.webp', lossless=True)


if __name__ == "__main__":
    profile()
