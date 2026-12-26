"""Build teaching ribbons from wwPDB coordinates using Blender and NumPy.

Pick one deposited copy. Do not interpolate chain breaks. Positions for the
assembled view come from the crystal structure. Viewer separation is schematic.
"""
from pathlib import Path
import sys
import numpy as np

sys.path.insert(0,str(Path(__file__).parent))
# Reuse the atlas normal/occlusion bake and quantized mesh writer.
argv=sys.argv[sys.argv.index('--')+1:]
sys.argv.append('skip-anatomy')
import build as b
b.only=argv[1:]

# scaffold chain(s), partner chain(s), partner ligand, structural cofactor
SELECTION={
  '4OBE':('A','','GDP',''), '6GOD':('A','','GNP',''),
  '1JPW':('A','D','',''), '1TUP':('B','EF','',''),
  '1LM8':('VBC','H','',''), '1N8Z':('C','AB','',''),
  '3NJP':('AB','CD','',''), '1M17':('A','','AQ4',''),
  '1UWH':('A','','BAX',''), '1T46':('A','','STI',''),
  '1T5Z':('A','B','','DHT'), '3INM':('A','','AKG','NDP'),
}

def smooth(p,n):
    a=np.arange((len(p)-1)*n)/n
    i=a.astype(int)
    t=(a-i)[:,None]
    g=np.pad(p,((1,1),(0,0)),mode='edge')
    x,y,z,w=(g[i+k] for k in range(4))
    return np.vstack((y+.5*t*(z-x+t*(2*x-5*y+4*z-w+t*(3*(y-z)+w-x))),p[-1]))

def chain(path,secondary,group,scale,tint):
    if len(path)<2:
        return
    n=2 if b.draft else 5
    pts=smooth(np.array(path),n)
    d=b.unit(np.gradient(pts,axis=0))
    tangent=np.empty_like(pts)
    h=np.eye(3)[np.abs(d[0]).argmin()]
    # Orient along the local helix axis, and parallel transport on loops.
    for i,r in enumerate(d):
        line=pts[min(len(pts)-1,i+2*n)]-pts[max(0,i-2*n)]
        if secondary[i//n]==1 and np.linalg.norm(np.cross(r,line))>scale:
            candidate=b.unit(line-r.dot(line)*r)
            h=.32*h+.68*candidate*(1 if candidate.dot(h)>0 else -1)
        h=b.unit(h-h.dot(r)*r)
        tangent[i]=h
    v=np.cross(d,tangent)
    widths=np.array([(.48,.48),(1.24,.37),(1.23,.305),(.96,.96)])
    dims=np.maximum(.22,smooth(widths[secondary],n))
    m=6 if b.draft else 10
    a=np.arange(m)*2*np.pi/m
    q=pts[:,None,:]+scale*(np.cos(a)[None,:,None]*(tangent*dims[:,0,None])[:,None,:]+
                          np.sin(a)[None,:,None]*(v*dims[:,1,None])[:,None,:])
    b.add(q.reshape(-1,3),b.quads(m,len(pts)),group,tint)

def assembly(code):
    main,partner,ligand,cofactor=SELECTION[code]
    secondary={}
    records=[]
    for row in (Path(b.work)/(code+'.pdb')).read_text().splitlines():
        if row.startswith(('HELIX ','SHEET ')):
            helix=row.startswith('HELIX')
            c,start,end=(row[19],row[21:25],row[33:37]) if helix else (row[21],row[22:26],row[33:37])
            for r in range(int(start),int(end)+1):
                secondary[c,r]=1 if helix else 2
        if not row.startswith(('ATOM  ','HETATM')) or row[16] not in ' A':
            continue
        c,name,atom=row[21],row[17:20].strip(),row[12:16].strip()
        if c not in main+partner or row[76:78].strip()=='H':
            continue
        if row.startswith('HETATM') and name not in (ligand,cofactor,'HYP'):
            continue
        side=c in partner or name==ligand
        xyz=np.array([float(row[30:38]),float(row[38:46]),float(row[46:54])])
        records.append((xyz,c,name,atom,int(row[22:26]),side))
    p=np.array([r[0] for r in records])
    mask=np.array([r[5] for r in records])
    assert mask.any() and not mask.all()
    x=b.unit(p[mask].mean(axis=0)-p[~mask].mean(axis=0))
    centered=p-p.mean(axis=0)
    y=np.linalg.svd(centered-(centered@x)[:,None]*x,full_matrices=False)[2][0]
    z=b.unit(np.cross(x,y))
    p=p@np.array([x,b.unit(np.cross(z,x)),z]).T
    theta=.51
    p=p@np.array([[np.cos(theta),0,np.sin(theta)],[0,1,0],[-np.sin(theta),0,np.cos(theta)]])
    p-=.5*(p.max(axis=0)+p.min(axis=0))
    scale=.94/np.max(np.abs(p))
    p*=scale
    chains={}
    ligands={}
    for (raw,c,name,atom,num,side),pt in zip(records,p):
        if name in (ligand,cofactor):
            ligands.setdefault(name,[]).append((pt,atom))
        elif atom in ('CA',"C4'"):
            chains.setdefault(c,[]).append((pt,num,3 if atom!="CA" else secondary.get((c,num),0)))
    for c,residues in chains.items():
        role=1 if c in partner else (2 if c!=main[0] else 0)
        path=[]
        dims=[]
        tint=(ord(c)*29)%85-40
        for i,(pt,num,ss) in enumerate(residues):
            if path and np.linalg.norm(pt-path[-1])>scale*(8 if ss==3 else 4.65):
                chain(path,dims,role,scale,tint)
                path,dims=[],[]
            path.append(pt)
            dims.append(ss)
            if ss==3:
                # DNA sugar trace and base positions.
                ring=[q for rec,q in zip(records,p) if rec[1]==c and rec[4]==num and rec[3] in ['N1','N3','C2','C6']]
                if ring:
                    dest=np.mean(ring,axis=0)
                    b.tube([pt,dest],scale*.55,1,9,85)
                    b.ball(dest,scale*1.26,1,2,80)
            if c in partner and len(residues)<60:
                b.ball(pt,scale*1.18,1,2,60)
        chain(path,dims,role,scale,tint)
    for name,points in ligands.items():
        for i,(pt,atom) in enumerate(points):
            role=1 if name==ligand else 2
            if role==1:
                role={'N':3,'O':4,'P':5}.get(atom[0],1)
            b.ball(pt,scale*(.87 if atom[0]=='P' else .70),role,3)
            for t,_ in points[:i]:
                if np.linalg.norm(t-pt)<1.97*scale:
                    b.tube([t,pt],scale*.28,1 if name==ligand else 2,9)

b.generate({'pdb-'+key:lambda key=key:assembly(key) for key in SELECTION})
