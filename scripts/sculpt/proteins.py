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

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'molecular'))
from coordinates import basis, model, selection

def smooth(p,n):
    a=np.arange((len(p)-1)*n)/n
    i=a.astype(int)
    t=(a-i)[:,None]
    g=np.pad(p,((1,1),(0,0)),mode='edge')
    x,y,z,w=(g[i+k] for k in range(4))
    return np.vstack((y+.5*t*(z-x+t*(2*x-5*y+4*z-w+t*(3*(y-z)+w-x))),p[-1]))

def chain(path, kinds, oxygen, group, scale, tint):
    if len(path) < 2:
        return
    n = 2 if b.draft else 5
    centres = np.array(path)
    # Reduce the alternating C-alpha zigzag inside beta strands.
    for i in range(1, len(path)-1):
        if kinds[i] == 2:
            centres[i] = (path[i-1]+2*path[i]+path[i+1])*.25
    pts = smooth(centres,n)
    d = b.unit(np.gradient(pts,axis=0))
    t = np.empty_like(pts)
    h = np.eye(3)[np.abs(d[0]).argmin()]
    for i,r in enumerate(d):
        j = min(len(kinds)-1, int(i/n+.5))
        line = None
        if kinds[j] == 1:
            line = pts[min(len(pts)-1,i+2*n)]-pts[max(0,i-2*n)]
        elif kinds[j] == 2:
            line = oxygen[j]
        if line is not None:
            candidate = line-r.dot(line)*r
            if np.linalg.norm(candidate) > scale*.28:
                q = b.unit(candidate)
                h = .54*h+.46*q*(1 if q.dot(h)>0 else -1)
        h = b.unit(h-h.dot(r)*r)
        t[i] = h
    v = np.cross(d,t)
    widths = np.array([(.34,.34),(1.37,.30),(1.29,.27),(.83,.83)])
    dims = np.maximum(.19,smooth(widths[kinds],n))
    for i,ss in enumerate(kinds):
        if ss==2 and (i+1==len(kinds) or kinds[i+1]!=2):
            # A sheet arrow indicates backbone direction, not a bond.
            end = min(len(pts)-1,i*n+n//2)
            start = max(0,end-round(n*1.22))
            dims[start:end+1,0] = np.linspace(2.17,.21,end-start+1)
    m = 6 if b.draft else 10
    a = np.arange(m)*2*np.pi/m
    q = pts[:,None,:]+scale*(np.cos(a)[None,:,None]*(t*dims[:,0,None])[:,None,:]+
                            np.sin(a)[None,:,None]*(v*dims[:,1,None])[:,None,:])
    faces = b.quads(m,len(pts))
    # Round small exposed chain ends. Never bridge unobserved stretches.
    for end in (0,-1):
        b.ball(pts[end],scale*.33,group,2,tint)
    b.add(q.reshape(-1,3),faces,group,tint)


def residue_base(table,scale,group,tint):
    # Flatten the six-membered ring onto its least-squares plane. The
    # atom view retains the measured positions including the sugar.
    names = ['N1','C2','N3','C4','C5','C6']
    if not all(n in table for n in names):
        return
    ring = np.array([table[n] for n in names])
    centre = ring.mean(0)
    normal = np.linalg.svd(ring-centre,full_matrices=False)[2][-1]
    u = b.unit(ring[2]-ring[0])
    v = b.unit(np.cross(normal,u))
    b.ball(centre,np.array([1.60,1.60,.50])*scale,group,3,tint,basis=np.array([u,v,normal]))
    if 'N9' in table:
        purine = np.mean([table[n] for n in ('C4','C5','N7','C8','N9')],0)
        b.ball(purine,np.array([1.39,1.39,.50])*scale,group,3,tint,basis=np.array([u,v,normal]))
    b.tube([table["C4'"],centre],scale*.44,group,9,tint)


def assembly(code):
    cfg = selection[code]
    atoms,ss,links,*_ = model(b.work,code)
    pts,scale,_,_ = basis(atoms)
    residues,small = {},{}
    for a,p in zip(atoms,pts):
        if a.name in cfg['ions']:
            b.ball(p,scale*.93,6,3)
        elif a.name in (cfg['ligand'],cfg['cofactor']):
            small[a.serial] = a,p
        else:
            residues.setdefault(a.residue,{})[a.atom] = p
    for ch in cfg['first']+cfg['partners']:
        group = 1 if ch in cfg['partners'] else 0 if ch==cfg['first'][0] else 2
        tint = (ord(ch)*23)%63-30
        path,kinds,oxygen = [],[],[]
        for (key,num,name),table in residues.items():
            if ch!=key or ('CA' not in table and "C4'" not in table):
                continue
            dna = "C4'" in table
            pt = table["C4'" if dna else 'CA']
            if path and (abs(num-previous)>1 or np.linalg.norm(pt-path[-1]) > scale*(8 if dna else 4.65)):
                chain(path,kinds,oxygen,group,scale,tint)
                path,kinds,oxygen = [],[],[]
            path.append(pt)
            previous = num
            kinds.append(3 if dna else ss.get((ch,num),0))
            oxygen.append(table['O']-table['C'] if 'O' in table and 'C' in table else None)
            if dna:
                residue_base(table,scale,group,25 if ch=='E' else -19)
        chain(path,kinds,oxygen,group,scale,tint)
    for serial,(a,p) in small.items():
        group = 1 if a.name==cfg['ligand'] else 2
        role = {'N':3,'O':4,'P':5,'CL':7,'F':7}.get(a.element,1) if group==1 else 2
        b.ball(p,scale*(.81 if a.element in ('CL','P') else .59),role,3)
    for i,j in sorted(links):
        if i in small and j in small:
            a,p = small[i]
            other,t = small[j]
            if a.residue==other.residue:
                b.tube([p,t],scale*.24,a.group-1,9)


b.generate({'pdb-'+key:lambda key=key:assembly(key) for key in selection})
