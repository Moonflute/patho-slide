"""Optional lossless DEFLATE pass over generated atlas assets. Requires libdeflate.
Run after volumes and geometry generation, outside the regular build.
"""
import argparse
import ctypes as c
from ctypes.util import find_library
from pathlib import Path
import re
import zlib


def compress(paths, publish):
    lib = c.CDLL(find_library("deflate"))
    allocate = lib.libdeflate_alloc_compressor
    allocate.argtypes = [c.c_int]
    allocate.restype = c.c_void_p
    pack = lib.libdeflate_zlib_compress
    pack.argtypes = [c.c_void_p, c.c_char_p, c.c_size_t, c.c_char_p, c.c_size_t]
    pack.restype = c.c_size_t
    release = lib.libdeflate_free_compressor
    release.argtypes = [c.c_void_p]
    release.restype = None
    pool = allocate(12)
    if not pool:
        raise MemoryError("libdeflate level 12")
    changed = before = after = 0
    try:
        for path, header in paths:
            source = path.read_bytes()
            decoder = zlib.decompressobj()
            raw = decoder.decompress(source[header:]) + decoder.flush()
            if not decoder.eof or decoder.unused_data:
                raise ValueError(path)
            buf = c.create_string_buffer(len(source))
            size = pack(pool, raw, len(raw), buf, len(source)-header-1)
            before += len(source)
            if not size:
                after += len(source)
                continue
            data = source[:header] + buf.raw[:size]
            if zlib.decompress(data[header:]) != raw or len(data) >= len(source):
                raise ValueError(path)
            after += len(data)
            if publish:
                temporary = path.with_suffix(".vol.tmp")
                temporary.write_bytes(data)
                temporary.replace(path)
            changed += 1
    finally:
        release(pool)
    print(f"{changed}/{len(paths)} files, {before:,} -> {after:,} bytes", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--apply", action="store_true", help="write smaller streams after byte-for-byte verification")
    args = ap.parse_args()
    meshes, tissue, studies = [], [], []
    for f in sorted(Path("public/specimens").glob("*.vol")):
        if f.name.startswith("human-") or "-sculpt" in f.name:
            meshes.append((f, 0))
        elif f.name.startswith("study-"):
            studies.append((f, 0))
        elif re.fullmatch(r"(?:[A-Z]+-[0-9]{2}(?:-alt)?|colon-[a-z]+)\.vol", f.name):
            tissue.append((f, 1))  # rate and palette flags precede the stream
    for group in (meshes, tissue, studies):
        compress(group, args.apply)
    if args.apply:
        # Keep progress metadata in sync with the final stream sizes.
        import json
        grid = Path('src/human/grid.ts')
        prefix, body = grid.read_text().split('export const grids:Record<Study,Grid>=')
        values = json.loads(body)
        for path, _ in studies:
            name = path.stem.removeprefix("study-").removesuffix("-p2")
            values[name]['bytes'] = path.stat().st_size
        grid.write_text(prefix+'export const grids:Record<Study,Grid>='+json.dumps(values, indent=2)+'\n')
