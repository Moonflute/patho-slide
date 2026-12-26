"""Extract three nested fields from one published CellMap image pyramid.
Usage: python3 scripts/barrier/publish.py PATH_TO_EXTERNAL_CACHE
"""
from hashlib import sha256
from pathlib import Path
import json
import sys
import zlib

import numpy as np

here = Path(__file__).resolve().parent
root = here.parents[1]
sys.path.insert(0, str(here.parent / "human"))
from cellmap import volume
from predict import encode

cache = Path(sys.argv[1]).resolve()
if cache.is_relative_to(root):
    raise ValueError("Keep the source cache outside the repository.")

specimen = "jrc_mus-kidney-glomerulus-2"
path = f"{specimen}/{specimen}.zarr/recon-1/em/fibsem-uint8/"
spec = json.loads((here / "grids.json").read_text())
prior = None
index = {}
for name, row in spec.items():
    level = row["level"]
    shape = np.array(row["shape"])
    start = np.array(row["offset"])
    a, step, offset = volume(cache, path, f"s{level}", start, shape)
    assert np.all(step == 4 * (2 ** level))
    assert np.all(offset == (step - 4) / 2)
    assert sha256(a.tobytes()).hexdigest() == row["sha256"]
    # Store voxel centres, retaining the half-voxel offsets of coarse levels.
    origin = offset + step * start
    first, last = origin - step / 2, origin + step * (shape - .5)
    if prior is not None:
        assert np.all(first >= prior[0]) and np.all(last <= prior[1])
    prior = first, last
    packed = zlib.compress(encode(a), 9)
    dest = root / "public/specimens" / f"barrier-{name}.vol"
    if not dest.exists() or dest.read_bytes() != packed:
        dest.write_bytes(packed)
    index[name] = {
        "dims": row["shape"][::-1],
        "origin": origin[::-1].astype(int).tolist(),
        "step": int(step[0]),
        "bytes": len(packed)
    }
    print(name, len(packed), row["sha256"], flush=True)

out = root / "src/barrier/volumes.ts"
lines = ["// Generated from scripts/barrier/grids.json. All axes here are X,Y,Z in nm.",
         "export type Vector=[number,number,number]",
         "export type Grid={dims:Vector;origin:Vector;step:number;bytes:number}",
         "export const grids={"]
for name, obj in index.items():
    data = json.dumps(obj, separators=(",", ":"))
    lines.append(f"  {name}:{data},")
lines += ["} satisfies Record<string,Grid>", "export type Level=keyof typeof grids"]
out.write_text("\n".join(lines) + "\n")
