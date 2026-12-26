"""Build small, self-contained educational atom tables from pinned wwPDB files."""
from argparse import ArgumentParser
from collections import Counter
from pathlib import Path
from scipy.spatial import cKDTree
from coordinates import basis, model, selection, here
import numpy as np
import json
import zlib

targets = json.loads((here / 'landmarks.json').read_text())
ions = {'MG','CA','NA','ZN'}
# Approximate covalent radii in Angstroms for polymer display only.
radii = {'C':.76, 'N':.71, 'O':.66, 'S':1.05, 'P':1.07, 'F':.57, 'CL':1.02}


def edges(code, atoms, pairs, xyz):
    # Respect deposited small-molecule connectivity and S-S links. Never
    # infer a covalent link across an interface or to a co-ordinated ion.
    lookup = {p.serial:i for i,p in enumerate(atoms)}
    cfg = selection[code]
    links = set()
    for u,v in pairs:
        if u not in lookup or v not in lookup:
            continue
        a,b = lookup[u],lookup[v]
        p,q = atoms[a],atoms[b]
        if p.element in ions or q.element in ions:
            continue
        if p.residue == q.residue or (p.atom == q.atom == 'SG') or (p.chain==q.chain and {p.atom,q.atom} == {'C','N'}):
            links.add((a,b))
    points = cKDTree(xyz)
    for a,b in points.query_pairs(2.25):
        p,q = atoms[a],atoms[b]
        if p.element in ions or q.element in ions:
            continue
        if p.name in (cfg['ligand'],cfg['cofactor']) or q.name in (cfg['ligand'],cfg['cofactor']):
            continue
        if p.residue != q.residue:
            if p.chain!=q.chain or abs(p.number-q.number)!=1 or {p.atom,q.atom} not in ({'C','N'},{"O3'",'P'}):
                continue
        d = np.linalg.norm(xyz[a]-xyz[b])
        if .9 < d < radii[p.element] + radii[q.element] + .32:
            links.add((a,b))
    count = Counter(i for e in links for i in e)
    for i,p in enumerate(atoms):
        if p.name in (cfg['ligand'],cfg['cofactor']):
            assert count[i], (code,p.serial,p.name)
        if p.element in ions:
            assert not count[i]
    return sorted(links), points


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(',',':'), allow_nan=False)


def unit(code, directory, dest, download):
    atoms,secondary,links,resolution,zero,dup = model(directory,code,download)
    p,scale,rot,origin = basis(atoms)
    xyz = np.array([a.xyz for a in atoms])
    bonds,tree = edges(code,atoms,links,xyz)
    residues = {}
    labels,coordinates = [],[]
    shade = tree.query_ball_point(xyz,6,return_length=True)
    for i,a in enumerate(atoms):
        if a.residue not in residues:
            residues[a.residue]=len(labels)
            labels.append([a.chain,a.number,a.name,a.group,secondary.get((a.chain,a.number),0)])
        # Retain the original 0.001 Å coordinate grid for distance readout.
        coordinates.append([a.serial,residues[a.residue],a.element,a.atom,
                            *[int(round(x*1000)) for x in a.xyz],int(shade[i]),round(a.occupancy*100),a.variant])
    lookup = {a.serial:i for i,a in enumerate(atoms)}
    pairs = [[lookup[i],lookup[j]] for i,j in targets[code]]
    record = dict(version=1,code=code,residues=labels,atoms=coordinates,bonds=bonds,pairs=pairs,
                  transform=[rot.round(11).ravel().tolist(),origin.round(11).tolist(),scale])
    packed=zlib.compress(compact(record).encode('utf8'),9)
    (dest/('atoms-'+code+'.vol')).write_bytes(packed)
    marks=[]
    def site(i):
        a = atoms[i]
        return [a.chain,a.number,a.name,a.atom]
    sites=[[site(i),site(j)] for i,j in pairs]
    for i,j in pairs:
        dist=np.linalg.norm(xyz[i]-xyz[j])
        assert abs(np.linalg.norm(p[i]-p[j])/scale-dist)<1e-9
        marks.append([*[float(round(x,6)) for x in (p[i]+p[j])*.5],float(round(dist,2))])
    print(code,len(atoms),len(bonds),zero,dup,len(packed),flush=True)
    return dict(resolution=resolution,count=len(atoms),residues=len(labels),size=len(packed),
                omitted=zero,other=dup,scale=round(float(scale),10),targets=marks,labels=sites)


def align(directory,download,abl=False):
    # Least-squares Cα superposition. Exclude KRAS switches I & II or
    # the ABL1 phosphate-binding loop and activation segment. No morphing.
    tables=[]
    codes=('2HYY','2GQG') if abl else ('4OBE','6GOD')
    for code in codes:
        atoms,*_=model(directory,code,download)
        tables.append({p.number:np.array(p.xyz) for p in atoms if p.atom=='CA' and p.element=='C'})
    common=sorted(tables[0].keys()&tables[1].keys())
    if abl:
        core=[i for i in common if 229<=i<=500 and not (248<=i<=256 or 381<=i<=402)]
    else:
        core=[i for i in common if i<=166 and not (30<=i<=38 or 59<=i<=76)]
    a,b=[np.array([t[i] for i in core]) for t in tables]
    ac,bc=a.mean(0),b.mean(0)
    u,_,v=np.linalg.svd((b-bc).T@(a-ac))
    rot=u@np.diag([1,1,np.sign(np.linalg.det(u@v))])@v
    shift=ac-bc@rot
    rmsd=np.sqrt(np.sum(((b@rot+shift)-a)**2)/len(core))
    return dict(core=len(core),rmse=round(float(rmsd),4),rotate=rot.T.ravel().round(10).tolist(),
                translate=shift.round(10).tolist())


if __name__ == '__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('directory',type=Path)
    parser.add_argument('--download',action='store_true')
    parser.add_argument('--root',type=Path,default=here.parents[1])
    a=parser.parse_args()
    dest=a.root/'public/specimens'
    dest.mkdir(exist_ok=True,parents=True)
    assert targets.keys()==selection.keys()
    data={k:unit(k,a.directory,dest,a.download) for k in selection}
    out=a.root/'src/molecular/structures.ts'
    out.parent.mkdir(exist_ok=True,parents=True)
    out.write_text('// Generated from wwPDB by scripts/molecular/export.py.\nexport const structures={\n'+
                   ''.join('  '+compact(code)+':'+compact(row)+',\n' for code,row in data.items())+
                   '} as const\nexport type Pdb=keyof typeof structures\n'+
                   'export const alignment='+compact(align(a.directory,a.download))+' as const\n'+
                   'export const ablAlignment='+compact(align(a.directory,a.download,True))+' as const\n')
    print('Total',sum(v['count'] for v in data.values()),'atoms', sum(v['size'] for v in data.values()), 'bytes')
