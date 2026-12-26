"""Lossless packing of 12-byte vertices and unsigned triangle indices."""
import struct
import zlib

import numpy as np


def pack(vertices, triangles, links=None):
    """Renumber vertices in first-use order, keeping every triangle in order.

    Within each draw call the original vertex bytes, winding, and primitive
    order are preserved. Adjacency makes the high bytes of consecutive deltas
    very similar. Store them together so DEFLATE can exploit this redundancy.
    """
    n, m = len(vertices), triangles.size
    assert 0 < n < 2**31 and m > 0 and not m % 3
    v = np.frombuffer(vertices.tobytes(), dtype='u1').reshape(n, 12)
    f = triangles.reshape(-1).astype('<i4', copy=False)
    assert f.min() >= 0 and f.max() < n
    first = np.full(n, m, '<i4')
    np.minimum.at(first, f, np.arange(m, dtype='<i4'))
    order = np.argsort(first, kind='stable')
    remap = np.empty(n, '<i4')
    remap[order] = np.arange(n)
    d = v[order].copy()
    pos = d[:, :6].view('<i2')
    pos[1:] -= pos[:-1]
    d[1:, 6:] -= d[:-1, 6:]
    ix = remap[f]
    ix[1:] -= ix[:-1]
    ix = ((ix << 1) ^ (ix >> 31)).astype('<u4')
    # Bit 31 of the triangle index count adds a trailer of original
    # material-boundary edge pairs. No indices in the surface are merged.
    appendix = b'' if links is None else remap[links].astype('<u4').tobytes()
    header = struct.pack('<II', n | 0x80000000, m | (0x80000000 if appendix else 0))
    return zlib.compress(header + d.T.tobytes() + ix.view('u1').reshape(-1, 4).T.tobytes() + appendix, 7)


def migrate(path):
    """One-time conversion of an existing flat mesh. Verify all face bytes."""
    raw = zlib.decompress(path.read_bytes())
    n, m = struct.unpack_from('<II', raw)
    if n & 0x80000000:
        return
    assert len(raw) == 8 + n * 12 + m * 4
    v = np.frombuffer(raw, 'u1', n*12, offset=8).reshape(n, 12)
    f = np.frombuffer(raw, '<u4', m, offset=8+n*12)
    data = pack(v, f)
    b = zlib.decompress(data)
    out = np.frombuffer(b, 'u1', n*12, offset=8).reshape(12, n).T.copy()
    np.cumsum(out[:, :6].view('<i2'), axis=0, dtype='<i2', out=out[:, :6].view('<i2'))
    np.cumsum(out[:, 6:], axis=0, dtype='u1', out=out[:, 6:])
    d = np.frombuffer(b, 'u1', m*4, offset=8+n*12).reshape(4, m).T.copy().view('<u4').ravel()
    delta = (d >> 1).astype('<i4') ^ -(d & 1).astype('<i4')
    restored = delta.cumsum()
    assert restored.min() >= 0 and restored.max() < n
    for start in range(0, m, 100000):
        end = start + 100000
        assert np.array_equal(out[restored[start:end]], v[f[start:end]])
    print(path.name, path.stat().st_size, len(data), flush=True)
    path.write_bytes(data)


if __name__ == '__main__':
    from pathlib import Path
    for pattern in ['*-sculpt*.vol', 'human-*.vol']:
        for path in sorted(Path('public/specimens').glob(pattern)):
            migrate(path)
