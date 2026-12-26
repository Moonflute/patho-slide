"""One deposited copy of each public wwPDB structure. shared by the ribbon
exporter and the interactive coordinate files. All distances are in Å."""
from dataclasses import dataclass
from hashlib import sha256
from pathlib import Path
from urllib.request import urlopen
import json
import numpy as np

here = Path(__file__).resolve().parent
selection = json.loads((here / 'source.json').read_text())


@dataclass(frozen=True)
class Atom:
    serial: int
    chain: str
    number: int
    name: str
    atom: str
    element: str
    group: int
    xyz: tuple
    occupancy: float
    variant: str

    @property
    def residue(self):
        return self.chain, self.number, self.name


def source(directory, code, download=False):
    cfg = selection[code]
    path = Path(directory) / (code + '.pdb')
    if not path.is_file() and download:
        with urlopen('https://files.rcsb.org/download/' + code + '.pdb', timeout=90) as r:
            data = r.read(5_000_000)
        if sha256(data).hexdigest() != cfg['sha256']:
            raise ValueError('Review the new wwPDB version before updating ' + code)
        path.parent.mkdir(exist_ok=True, parents=True)
        path.write_bytes(data)
    data = path.read_bytes()
    if sha256(data).hexdigest() != cfg['sha256']:
        raise ValueError('Unexpected input for ' + code)
    return data.decode('ascii').splitlines()


def model(directory, code, download=False):
    cfg = selection[code]
    first, second = cfg['first'], cfg['partners']
    ordered = {}
    secondary = {}
    links = set()
    positive = excluded = 0
    resolution = None
    for r in source(directory, code, download):
        if r.startswith('REMARK   2 RESOLUTION.'):
            resolution = float(r[22:30])
        elif r.startswith(('HELIX ', 'SHEET ')):
            helix = r.startswith('HELIX')
            ch, start, end = (r[19], r[21:25], r[33:37]) if helix else (r[21], r[22:26], r[33:37])
            for num in range(int(start), int(end)+1):
                secondary[ch, num] = 1 if helix else 2
        elif r.startswith('CONECT'):
            left = int(r[6:11])
            for col in range(11, 31, 5):
                if r[col:col+5].strip():
                    right = int(r[col:col+5])
                    links.add(tuple(sorted((left, right))))
        elif r.startswith(('ATOM  ', 'HETATM')):
            ch, num, name = r[21], int(r[22:26]), r[17:20].strip()
            el, atom = r[76:78].strip(), r[12:16].strip()
            if ch not in first + second or el in ('H', 'D'):
                continue
            if r.startswith('HETATM') and name not in cfg['ions'] + [cfg['ligand'], cfg['cofactor'], 'HYP', 'PTR']:
                continue
            assert not r[26].strip(), 'Insertion codes require an explicit mapping'
            occupancy = float(r[54:60])
            if occupancy <= 0:
                excluded += 1
                continue
            positive += 1
            group = 2 if ch in second or name == cfg['ligand'] else (
                3 if ch != first[0] or name == cfg['cofactor'] else 1)
            coords = tuple(float(r[t:t+8]) for t in (30,38,46))
            key = (ch, num, name, atom)
            # File order resolves equal occupancies. Check residue consistency below.
            if key not in ordered or ordered[key].occupancy < occupancy:
                ordered[key] = Atom(int(r[6:11]), ch, num, name, atom, el, group, coords, occupancy, r[16].strip())
    atoms = list(ordered.values())
    variants = {}
    for p in atoms:
        if p.variant:
            assert variants.setdefault(p.residue, p.variant) == p.variant
    assert resolution and len(atoms) > 100 and {1,2}.issubset({p.group for p in atoms})
    return atoms, secondary, links, resolution, excluded, positive-len(atoms)


def basis(atoms):
    # Rotate the selected groups into a common frame, preserving distances.
    # The sign of the major axis is explicitly fixed across SVD libraries.
    p = np.array([a.xyz for a in atoms])
    side = np.array([a.group == 2 for a in atoms])
    x = p[side].mean(0) - p[~side].mean(0)
    x /= np.linalg.norm(x)
    q = p - p.mean(0)
    y = np.linalg.svd(q - np.outer(q @ x, x), full_matrices=False)[2][0]
    if y[np.argmax(np.abs(y))] < 0:
        y *= -1
    z = np.cross(x, y)
    z /= np.linalg.norm(z)
    theta = .51
    c, s = np.cos(theta), np.sin(theta)
    rot = np.array([[c,0,-s],[0,1,0],[s,0,c]]) @ np.array([x,np.cross(z,x),z])
    pts = p @ rot.T
    origin = (pts.min(0) + pts.max(0)) * .5
    pts -= origin
    scale = .94 / np.max(np.abs(pts))
    assert abs(np.linalg.det(rot)-1) < 1e-9
    return pts*scale, scale, rot, origin
