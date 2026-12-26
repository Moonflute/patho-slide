"""Explicit seam pairs from the original HRA surface patches.

Only pair free, oppositely directed mesh edges from different patches when
both endpoints agree to GLB roundoff in millimetres. Never bridge a material
gap after simplification or in the 2D projection.
"""
import numpy as np
from scipy.spatial import cKDTree


def free_edges(t):
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])
    _, i, frequency = np.unique(np.sort(e, axis=1), axis=0, return_index=True, return_counts=True)
    return e[i[frequency == 1]]


def shared(patches, tolerance=.00012):
    """Return matching directed boundary edges, with patch and local indices."""
    pieces = []
    labels = []
    for i, (p, t) in enumerate(patches):
        edges = free_edges(t)
        if not len(edges):
            continue
        pieces.append(p[edges])
        labels.append(np.column_stack([np.full(len(edges), i), edges]))
    if not pieces:
        return np.empty((0, 6), dtype='i')
    coords = np.concatenate(pieces)
    indices = np.concatenate(labels)
    candidates = cKDTree(coords.mean(axis=1)).query_pairs(tolerance, output_type='ndarray')
    a, b = candidates.T
    distance = np.linalg.norm(coords[a] - coords[b, ::-1], axis=2).max(axis=1)
    mask = (indices[a, 0] != indices[b, 0]) & (distance <= tolerance)
    a, b = a[mask], b[mask]
    # A multiply occupied edge has no unique continuation.
    counts = np.bincount(np.r_[a, b], minlength=len(coords))
    mask = (counts[a] == 1) & (counts[b] == 1)
    links = np.column_stack([indices[a[mask]], indices[b[mask]][:, [0, 2, 1]]])
    return links[np.lexsort(links.T[::-1])].astype('i')


def locked(p, t, target):
    import struct
    import subprocess
    from pathlib import Path
    if len(t) <= target * 1.05:
        return p, t
    raw = struct.pack('<III', len(p), t.size, 3*target)
    raw += p.astype('<f4').tobytes() + t.astype('<u4').tobytes()
    result = subprocess.check_output(['node', Path(__file__).with_name('boundaryLOD.mjs')], input=raw)
    indices = np.frombuffer(result, '<u4').reshape(-1, 3)
    used, local = np.unique(indices, return_inverse=True)
    return p[used], local.reshape(-1, 3).astype('i')


def link_indices(slots):
    """Map patch-relative pairs to the interleaved vertex stream."""
    remap = list(slots.keys())
    if not remap:
        return None
    key = np.array(remap)
    pairs = shared(list(slots.values()))
    if not len(pairs):
        return None
    edges = pairs[:, [1, 2, 4, 5]].copy()
    edges[:, :2] += key[pairs[:, 0], None]
    edges[:, 2:] += key[pairs[:, 3], None]
    return edges


def welding(n, links):
    # Keep vertices for separate colour and picking IDs. All patches around
    # a shared corner use the same position, normal and ambient occlusion.
    if links is None:
        return lambda a: None
    parent = np.arange(n, dtype='i')
    def root(i):
        while i != parent[i]:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    for a, b, c, d in links:
        parent[root(c)] = root(a)
        parent[root(d)] = root(b)
    vertices = np.unique(links.reshape(-1))
    _, where, weights = np.unique([root(j) for j in vertices], return_inverse=True, return_counts=True)
    where = where.reshape(-1)
    def average(a):
        flat = a.reshape(n, -1)
        total = np.zeros((len(weights), flat.shape[1]))
        np.add.at(total, where, flat[vertices])
        flat[vertices] = (total / weights[:, None])[where]
    return average
