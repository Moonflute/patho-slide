"""Export small human protein outlines for spatial pathway diagrams.

Structural silhouettes use one backbone site per observed residue. They are
neither coordinate files nor simulations. All animations of interactions are
illustrative. The atomic models are separately exported by export.py.
"""
from argparse import ArgumentParser
from pathlib import Path
from html import escape
import json
import zlib
import numpy as np
from scipy.spatial import cKDTree
from coordinates import here, selection, source

extra=json.loads((here/'components.json').read_text())
templates={
    'ras': ('4OBE','A'), 'rasG':('6GOD','A'),
    'raf':('1UWH','A'), 'mek':('3EQC','A'), 'erk':('4ZZN','A'),
    'egfr':('3NJP','A','B','C','D'), 'egfrK':('1M17','A'),
    'her':('1N8Z','C'), 'kit':('2E9W','A','B','C','D'), 'kitK':('1T46','A'),
    'vhl':('1LM8','V','BC','H'), 'ub':('1UBQ','A'),
    'ctn':('1JPW','A','D'), 'p53':('2AC0','AB','CD','EFGH'),
    'ar':('1T5Z','A','B'), 'are':('8RM6','A','B','CD'), 'idh':('3INM','A','B'),
    'abl':('2HYY','A'), 'bcr':('1K1F','A','B','C','D'),
}


def normal(v):
    return v/np.linalg.norm(v)


def outline(directory,definition,download):
    code,*groups=definition
    rows={}
    for line in source(directory,code,download):
        if not line.startswith(('ATOM  ','HETATM')): continue
        chain=line[21]
        atom=line[12:16].strip()
        if chain not in ''.join(groups) or atom not in ('CA',"C4'") or line[76:78].strip()!='C': continue
        key=(chain,line[22:27])
        g=next(i for i,part in enumerate(groups) if chain in part)
        p=[float(line[i:i+8]) for i in (30,38,46)]
        occ=float(line[54:60])
        if occ>0 and (key not in rows or rows[key][-1]<occ):
            rows[key]=(p,chain,g,occ)
    xyz,chains,idx,_=zip(*rows.values())
    xyz,chains,idx=np.array(xyz),np.array(chains),np.array(idx)
    def mean(group): return xyz[np.isin(chains,list(group))].mean(0)
    def end(letter): return xyz[chains==letter][-4:].mean(0)
    centred=xyz-xyz.mean(0)
    vt=np.linalg.svd(centred,full_matrices=False)[2]
    x,y=vt[1],vt[0]
    for v in (x,y):
        if v[np.argmax(abs(v))]<0: v*=-1
    if code in ('3NJP','2E9W'):
        y=mean('CD')-.5*(end('A')+end('B'))
        x=mean('B')-mean('A')
    elif code=='1N8Z':
        y=mean('C')-end('C')
    elif code=='2AC0':
        x=mean('GH')-mean('EF')
        y=mean('ABCD')-mean('EFGH')
    elif code=='8RM6':
        x=mean('B')-mean('A')
        y=mean('AB')-mean('CD')
    elif code in ('1JPW','1LM8','1T5Z'):
        x=mean(groups[-1])-mean(groups[0])
    x=normal(x);z=normal(np.cross(x,y));y=np.cross(z,x)
    p=centred@np.stack((x,y,z)).T
    origin=.5*(p.min(0)+p.max(0))
    p-=origin
    size=np.abs(p).max()+3.5
    tree=cKDTree(p)
    neighbors=tree.query_ball_point(p,10,return_length=True)
    atoms=[]
    for i,(q,g) in enumerate(zip(p,idx)):
        radius=4.9 if (code=='2AC0' or code=='8RM6') and g==2 else 3.38
        shade=np.clip(1.13-.012*neighbors[i],.71,1.06)
        atoms.append([*[round(1000*v/size) for v in q],round(1000*radius/size),round(100*shade),int(g)])
    assert all(np.isfinite(p.flatten())) and set(idx)==set(range(len(groups)))
    tails=[((end(c)-xyz.mean(0))@np.stack((x,y,z)).T-origin)/size for c in groups[0]+(groups[1] if code in ('3NJP','2E9W') else '')]
    print(code,len(atoms),np.round(tails[:2],2).tolist())
    return atoms


def attribution(directory,download):
    out=[]
    for code,cfg in extra.items():
        ls=source(directory,code,download)
        authors=' '.join(t[19:].strip() for t in ls if t.startswith('JRNL        AUTH'))
        doi=cfg.get('doi') or next(t[19:].strip() for t in ls if t.startswith('JRNL        DOI'))
        assert doi.startswith('10.')
        chains='/'.join(cfg['chains'])
        out.append(f'<li><a href="https://www.rcsb.org/structure/{code}">{code} · {cfg["title"]}</a> · {chains}<br>'
                   f'{escape(authors)} · <a href="https://doi.org/{doi}">{doi}</a></li>')
    return '\n'.join(out)


if __name__=='__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('directory',type=Path)
    parser.add_argument('--download',action='store_true')
    parser.add_argument('--root',type=Path,default=here.parents[1])
    args=parser.parse_args()
    selection.update(extra)
    data={k:outline(args.directory,v,args.download) for k,v in templates.items()}
    dst=args.root/'public/specimens'
    blob=zlib.compress(json.dumps(data,separators=(',',':')).encode(),9)
    (dst/'pathways.vol').write_bytes(blob)
    print(len(blob),'bytes')
    page=dst/'sculpt.html'
    start,end='<!-- protein outlines -->','<!-- end outlines -->'
    html=page.read_text()
    assert start in html and end in html
    html=html.split(start)[0]+start+'\n'+attribution(args.directory,args.download)+'\n'+end+html.split(end)[-1]
    page.write_text(html)
