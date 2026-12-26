"""Measure rigid 10× section transforms and locate matching 40× fields.

Coordinates are in image-edge pixels. Never infer section spacing from TIFF
print-resolution tags. No warping or normalization is applied to the images.
Run on an unmodified public archive, independently of the release build.
"""
import argparse
import hashlib
import io
import json
import re
import zipfile
from pathlib import Path

import cv2 as cv
import numpy as np
from PIL import Image

# The source numbers include duplicates and abrupt changes of field.
# Each run starts a new coordinate frame. A missing high-power view means no
# convincing same-number match; never substitute another slice or enlargement.
RUNS = {
    "colon": ("c", [14, 15, 16, 17, 19, 21, 22, 23], [14, 15, 16, 17, 19, 21, 22, 23]),
    "border": ("c", [43, 44, 45, 46, 47, 48], [45, 46, 47, 48]),
    "fold": ("c", [7, 8, 9, 10, 11, 12], []),
    "pancreas": ("p", [19, 20, 21, 22, 23, 24], [21, 22, 23, 24]),
    "septum": ("p", [25, 26, 27, 28, 29, 30], []),
    "edge": ("p", [14, 15, 16, 17], [16, 17]),
}
SIZE = (1280, 960)
ROOT = Path(__file__).parent


def index_collection(archive):
    rows = {}
    for path in archive.namelist():
        if not path.lower().endswith(".tif"):
            continue
        filename = path.split("/")[-1]
        code = "c" if "colon" in path.lower() else "p"
        code += "1" if "10x" in path.lower() else "4"
        number = int(re.findall(r"[0-9]+", filename)[0])
        assert (code, number) not in rows
        rows[code, number] = path
    assert len(rows) == 168
    return rows


def read(archive, path):
    with Image.open(io.BytesIO(archive.read(path))) as im:
        assert im.size == SIZE and im.mode in ("RGB", "RGBA")
        return np.array(im.convert("RGB"))


def digest(rgb):
    return hashlib.sha256(rgb.tobytes()).hexdigest()


def contrast(image, size, sigma, radius):
    gray = cv.cvtColor(image, cv.COLOR_RGB2GRAY)
    base = cv.resize(gray, size, interpolation=cv.INTER_AREA).astype(np.float32)
    # Use band-pass structure for the registration only.
    base = cv.GaussianBlur(base, (0, 0), sigma)
    return base - cv.GaussianBlur(base, (0, 0), radius)


def rigid(prev, current):
    # Coarse rotation and translation followed by intensity-based registration.
    # Do not use elastic correspondence between different sections.
    a = cv.resize(prev, (160, 120), interpolation=cv.INTER_AREA)
    b = cv.resize(current, (160, 120), interpolation=cv.INTER_AREA)
    center = a[27:93, 35:125]
    best = (-1.,)
    for angle in range(-31, 32, 2):
        m = cv.getRotationMatrix2D((79.5, 59.5), angle, 1.)
        m[:, 2] += (16, 12)
        shifted = cv.warpAffine(b, m, (192, 144))
        scores = cv.matchTemplate(shifted, center, cv.TM_CCOEFF_NORMED)
        _, score, _, (x, y) = cv.minMaxLoc(scores)
        if score > best[0]:
            best = score, angle, x - 51, y - 39
    _, angle, dx, dy = best
    m = cv.getRotationMatrix2D((239.5, 179.5), angle, 1.)
    m[:, 2] -= (dx * 3, dy * 3)
    _, inverse = cv.findTransformECC(
        prev, current, cv.invertAffineTransform(m).astype(np.float32),
        cv.MOTION_EUCLIDEAN, (3, 75, .00001), None, 7)
    m = cv.invertAffineTransform(inverse).astype(np.float64)
    aligned = cv.warpAffine(current, m, (480, 360))
    valid = cv.warpAffine(np.ones_like(current), m, (480, 360)) > .5
    score = np.corrcoef(prev[valid], aligned[valid])[0, 1]
    # Pixel centres in OpenCV are integers. The viewer uses Canvas pixel edges.
    convert = np.array([[.375, 0, -.5], [0, .375, -.5], [0, 0, 1.]])
    transform = np.linalg.inv(convert) @ np.vstack([m, [0, 0, 1]]) @ convert
    return transform, round(float(score), 4), round(float(valid.mean()), 4)


def locate(low, high):
    # A separate optical acquisition has an unknown small deviation from 4:1.
    # Search only for an isotropic change of scale within the same section.
    base = contrast(low, SIZE, 1.35, 8)
    candidates = []
    for width in range(308, 329, 2):
        height = round(width * .75)
        enlarged = contrast(high, (width, height), 1.35, 8)
        scores = cv.matchTemplate(base, enlarged, cv.TM_CCOEFF_NORMED)
        _, score, _, (x, y) = cv.minMaxLoc(scores)
        candidates.append((float(score), x, y, width, height))
    score, x, y, w, h = max(candidates)
    return [x, y, w, h], round(score, 4)


def serialize(m):
    return [round(float(v), 7) for v in m[:2, :].T.flatten()]


def measure(archive, collection, code, sequence, details):
    transforms = [np.eye(3)]
    rows = []
    prev = None
    for number in sequence:
        raw = read(archive, collection[code + "1", number])
        row = {"n": number, "rgb": digest(raw)}
        a = contrast(raw, (480, 360), 2, 13)
        if prev is not None:
            m, corr, overlap = rigid(prev, a)
            row.update(corr=corr, overlap=overlap)
            transforms.append(transforms[-1] @ m)
        if number in details:
            high = read(archive, collection[code + "4", number])
            box, quality = locate(raw, high)
            row.update(box=box, match=quality, high=digest(high))
        prev = a
        rows.append(row)
    # Use the middle image as an unrotated visual reference.
    origin = np.linalg.inv(transforms[len(transforms) // 2])
    for row, transform in zip(rows, transforms):
        row["m"] = serialize(origin @ transform)
        print(code, row["n"], row.get("corr"), row.get("overlap"), row.get("match"), flush=True)
    return {"code": code, "frames": rows}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("archive", type=Path)
    parser.add_argument("output", type=Path, nargs="?", default=ROOT / "manifest.json")
    args = parser.parse_args()
    cv.setNumThreads(1)
    with zipfile.ZipFile(args.archive) as z:
        items = index_collection(z)
        data = {key: measure(z, items, *record) for key, record in RUNS.items()}
    args.output.write_text(json.dumps(data, indent=2) + "\n")
