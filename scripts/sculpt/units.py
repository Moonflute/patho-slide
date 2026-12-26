"""Assemble thyroid and alveolar models after fields.py."""
import sys
from pathlib import Path
import numpy as np
sys.path.insert(0,str(Path(__file__).parent))
argv=sys.argv[sys.argv.index('--')+1:]
sys.argv.append('skip-anatomy')
import build as b
b.only=argv[1:]

def assemble(code):
    folder=Path(b.work)
    for f in sorted(folder.glob(code+'-'+b.level+'-*.npz')):
        item=np.load(f)
        p,t=item['p'],item['t']
        a,d,c=p[t].transpose(1,0,2)
        if (np.cross(d-a,c-a)*a).sum()<0:
            t=t[:,::-1]
        b.add(p,t,int(f.stem.split('-')[-1]))
    assert b.count>0
    sites=np.load(folder/(code+'-sites.npz'))
    thyroid=code.startswith('EN')
    # Keep neighboring nuclei distinct, including on the cut surface.
    seen=set()
    rng=np.random.default_rng(7211)
    for i,(p,n) in enumerate(zip(sites['p'],sites['n'])):
        cell=tuple(np.floor(p/.083))
        if cell in seen or not np.any(n):
            continue
        seen.add(cell)
        a=b.unit(np.cross(n,np.eye(3)[np.abs(n).argmin()]))
        v=np.cross(n,a)
        basis=np.array([a,v,n])
        r=rng.uniform(.016,.029)
        if thyroid:
            b.ball(p,r*np.array([.756,1.13,.63]),3,2,i%154-77,.102,basis)
        elif i%14==0:
            b.ball(p+n*.026,r*1.73,3,3,i%135-67,.153,basis)
        else:
            b.ball(p+n*.008,r*np.array([.75,1.52,.69]),2,2,i%172-86,.128,basis)
        if len(seen)>620:
            break

b.generate({id:lambda key=id:assemble(key) for id in ['EN-01','EN-01-change','TH-03','TH-03-change']})
