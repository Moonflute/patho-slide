"""Build the original educational micro-anatomy models in Blender (see SOURCES.md)."""
import sys, struct, zlib, random, math
from functools import lru_cache
from pathlib import Path
sys.path.insert(0,str(Path('scripts/sculpt').resolve()))
from mesh import pack
import bpy, bmesh
import numpy as np
from math import sin, cos, pi, tau, sqrt

work, *only = sys.argv[sys.argv.index('--')+1:]
out = Path('public/specimens')
bpy.ops.wm.read_factory_settings(use_empty=True)
V = np.array
def unit(a):
    return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)

def add(p,t,m,hue=0):
    global count
    n=len(p)
    pieces.append((p.astype('f'),t+count,np.full(n,m,'B'),np.full(n,128+hue,'B')))
    count+=n

@lru_cache(None)
def ico(level):
    b=bmesh.new()
    bmesh.ops.create_icosphere(b,subdivisions=level,radius=1)
    b.verts.index_update()
    p=V([v.co[:] for v in b.verts])
    t=V([[v.index for v in f.verts] for f in b.faces],dtype='i')
    b.free()
    return p,t

def ball(c,r,m,lv=2,hue=0,rough=0,basis=None,box=1):
    u,t=ico(max(1,lv-int(draft)))
    p=u if box==1 else np.sign(u)*abs(u)**box
    if rough:
        x,y,z=u.T
        w=V(c).sum()*12
        f=np.sin(6*x+w)*np.cos(6*z-2*y)+.55*np.sin(13*y+4*z-w)*np.sin(9*x-5*z)+.29*np.sin(22*y+x+w)*np.cos(23*z+w)
        p=p*(1+rough*f[:,None])
    p=p*r
    add((p if basis is None else p@basis)+c,t,m,hue)

@lru_cache(None)
def quads(n,k):
    i=np.arange(n*k,dtype='i').reshape((k,n))
    j=np.roll(i,-1,axis=1)
    a,b=i[:-1],j[:-1]
    return np.stack([a,b,a+n,b,b+n,a+n],axis=2).reshape(-1,3)

def tube(path,r,m,n=9,hue=0):
    p=V(path)
    n=max(4,n//2) if draft else n
    d=unit(np.gradient(p,axis=0))
    axis=np.eye(3)[np.abs(d[0]).argmin()]
    # Parallel transport along the curve keeps the cross sections aligned.
    u=np.empty_like(d)
    for i,vec in enumerate(d):
        axis=axis-axis.dot(vec)*vec
        axis/=max(1e-10,sqrt(axis.dot(axis)))
        u[i]=axis
    v=np.cross(d,u)
    a=np.arange(n)*tau/n
    offsets=np.cos(a)[None,:,None]*u[:,None,:]+np.sin(a)[None,:,None]*v[:,None,:]
    q=p[:,None,:]+offsets*V(r).reshape(-1,1,1)
    add(q.reshape(-1,3),quads(n,len(d)),m,hue)

def bake(p,t):
    mesh=bpy.data.meshes.new('Microanatomy')
    mesh.from_pydata(p.tolist(),[],t.tolist())
    mesh.update()
    normals=np.empty_like(p)
    mesh.vertex_normals.foreach_get('vector',normals.ravel())
    bpy.data.meshes.remove(mesh)
    # Approximate diffuse visibility on the vertices using simultaneous
    # orthographic depth samples from a Fibonacci sphere of directions.
    vis=np.zeros(len(p),'f')
    n=24 if draft else 56
    res=164 if draft else 284
    for i in range(n):
        b=2*(i+.5)/n-1
        a=i*2.399963
        c=sqrt(1-b*b)
        d=V([c*cos(a),b,c*sin(a)],'f')
        x=V([-sin(a),0,cos(a)],'f')
        y=np.cross(d,x)
        px=np.floor((p@x+1.7)*res/3.4).astype('i')
        py=np.floor((p@y+1.7)*res/3.4).astype('i')
        ix=px+res*py
        depth=np.full(res*res,-2.,'f')
        z=p@d
        np.maximum.at(depth,ix,z)
        for step in (1,res):
            depth=np.maximum(depth,np.maximum(np.roll(depth,step),np.roll(depth,-step)))
        vis+=np.maximum(normals@d,0)*np.clip(1.65-(depth[ix]-z)*res/6.,0,1)
    return normals,np.clip(vis*(4/n),.035,1)

def save(name):
    p,t,m,h=[np.concatenate(a) for a in zip(*pieces)]
    assert np.abs(p).max()<1.6 and np.isfinite(p).all(),(name,p.min(0),p.max(0))
    n,ao=bake(p,t)
    # One directly uploadable interleaved buffer, no JSON or object graph.
    v=np.empty(len(p),dtype=[('p','<i2',3),('n','i1',3),('material','u1'),('ao','u1'),('tint','u1')])
    v['p']=np.rint(p*(32767/1.6))
    v['n']=np.rint(n*127)
    v['material']=m
    v['ao']=np.rint(255*ao)
    v['tint']=h
    data=pack(v,t)
    (out/(name+'-sculpt'+('-draft' if draft else '')+'.vol')).write_bytes(data)
    print(name,level,'vertices',len(p),'faces',len(t),'bytes',len(data),flush=True)

def renal():
    for i,path in enumerate(sorted(Path(work).glob(level+'-*.npz'))):
        part=path.stem.split('-',1)[1]
        m={'capillaries':0,'afferent_arteriole':1,'efferent_arteriole':2}.get(part,3)
        obj=np.load(path)
        add(obj['p'],obj['t'],m, (i*73)%175-87 if m==3 else 0)
    assert len(pieces)==18

def blood(kind):
    # A scalloped opening in the membrane reveals the cell interior.
    def radius(x,y,z):
        return 1+.042*np.sin(4*x-2*y)*np.cos(5*z+y)+.024*np.cos(9*y+3*x)*np.cos(8*z)+.011*np.sin(17*x-7*z)*np.sin(15*y+3*z)+.006*np.cos(26*x-12*y)*np.sin(32*z-y)
    n,k=(72,26) if draft else (200,74)
    a=np.arange(n)*tau/n
    edge=1.21+.088*np.sin(3*a+.3)+.05*np.cos(6*a)+.026*np.sin(11*a)
    b=np.linspace(0,1,k)[:,None]*(pi-edge)+edge
    x,y,z=np.sin(b)*np.cos(a),np.sin(b)*np.sin(a),np.cos(b)
    r=radius(x,y,z)
    q=np.stack([x*r,y*r,z*r],axis=-1)
    add(q.reshape(-1,3),quads(n,k)[:,::-1],0)
    tube(np.vstack([q[0],q[0,:2]]),.019,4,11)
    # Fine ruffles on the plasma membrane.
    for i in range(460):
        a=U(0,tau)
        zz=U(-.99,.2)
        h=sqrt(1-zz*zz)
        x,y,z=h*cos(a),h*sin(a),zz
        s=U(.017,.065)
        p=V([x,y,z])
        c=p*(radius(x,y,z)-s*.61)
        if not draft or i%3==0:
            ball(c,s,0,2,i%140-70)
    lobes=[
      [(-.31,.396,.145,.393,.202,.254,.435),(.335,.287,.08,.314,.196,.279,-.918),
       (.22,-.34,.114,.313,.356,.322,-.421),(-.37,-.211,.076,.302,.245,.278,-1.075)],
      [(-.34,-.169,.06,.315,.424,.353,-.68),(.35,.161,.03,.337,.428,.37,-.53)],
      [(-.29,.245,.045,.32,.38,.33,-.87),(.115,.105,.04,.331,.285,.35,-.71),
       (.19,-.313,.065,.36,.329,.36,.44)]
    ][kind]
    solids=[]
    for i,(x,y,z,rx,ry,rz,a) in enumerate(lobes):
        basis=V([[cos(a),sin(a),0],[-sin(a),cos(a),0],[0,0,1]])
        c=V([x,y,z])
        sz=V([rx,ry,rz])
        solids.append((c,sz,basis))
        u,faces=ico(6-int(draft))
        a,b,d=u.T
        ripple=.084*np.sin(5*a+i)*np.sin(4*b-3*d)+.047*np.cos(12*b)*np.sin(8*a+4*d)+.033*np.cos(21*a-11*d)*np.cos(17*b)+.016*np.sin(35*d+4*b)*np.cos(28*a)
        xyz=u*(1+ripple[:,None])
        xyz[:,1]+=(.38*a*a-.11)*(-1 if i%2 else 1)
        add((xyz*sz)@basis+c,faces,1,20*i-28)
        if i:
            path=[c*t+solids[i-1][0]*(1-t)+V([.06*sin(t*pi),.049*sin(t*tau),-.067*sin(t*pi)]) for t in np.linspace(0,1,24)]
            tube(path,[.043,.081,.15][kind],1,14)
    # Random packing in 3D. Granules remain outside each nuclear lobe.
    granules=[]
    for i in range(10000):
        c=V([U(-.94,.94),U(-.94,.94),U(-.88,[.45,.525,.61][kind])])
        r=U(*[(.013,.036),(.04,.078),(.048,.1)][kind])
        if c@c>(.962-r)**2 or any(np.sum((((c-ctr)@rot.T)/(sz+r))**2)<1.055 for ctr,sz,rot in solids):
            continue
        if any((c-v)@(c-v)<(.94*(s+r))**2 for v,s in granules):
            continue
        granules.append((c,r))
        hue=U(-122,122)
        if not draft or kind!=0 or len(granules)%2==0:
            ball(c,r*V([1,.88+sin(i)*.114,1]),2 if i%7 else 3,2 if kind==0 else 3,hue,.08)
        if len(granules)>[910,467,321][kind]:
            break
    # Cytoplasmic folds and vesicles on the recessed floor.
    for i in range(44):
        a=i*2.3999
        s=U(.1,.76)
        c=V([s*cos(a),s*sin(a),-.6*sqrt(1-s*s)])
        ball(c,(.11,.082,.094),0,3,i%80-40,.1)

def generate(models):
    global count,pieces,U,level,draft
    for name,fn in models.items():
        if only and name not in only:
            continue
        for draft in (True,False):
            level='draft' if draft else 'fine'
            count=0
            pieces=[]
            U=random.Random(4027).uniform
            fn()
            save(name)

generate({'GU-01':renal, **{'L-06-'+str(i):lambda i=i:blood(i) for i in range(3)}})


def villi():
    # Each villus has its own tapered centerline and curved apical cap.
    for j,(x,z,w,h,tilt) in enumerate([(0,.32,.296,1.60,.085),(-.646,-.042,.217,1.28,-.08),
                                      (.65,-.14,.218,1.376,.093),(-.313,-.486,.223,1.43,-.07),
                                      (.209,-.55,.201,1.17,.026)]):
        def center(t):
            return V([x+tilt*t+.039*sin(t*5+j)*t,-.8+h*t,z+.06*sin(t*4+j)*t])
        def width(t):
            return w*(1-.18*t+.068*sin(7*t+j)+.04*sin(10*t))
        def surface(t,a,scale):
            r=width(t)*scale
            return center(t)+r*V([cos(a),0,sin(a)])
        # A continuous, scalloped brush border over the packed cells.
        # The foreground window exposes the lateral faces of enterocytes.
        n=26 if draft else 74
        levels=31 if draft else 73
        rings=[]
        for v in np.linspace(0,1.25,levels):
            t=min(1,v)
            lat=max(0,v-1)*tau
            a=np.arange(n)*tau/n
            relief=.0039*np.cos(17*a+4*sin(t*26+j))+.0043*np.sin(53*t-8*a)
            relief+=.0071*np.sin(6*a-17*t+j)*np.cos(t*28+4*a)+.006*np.cos(a*8+t*18)
            r=width(t)+(h/(24 if not j else 18))*.63*1.801+relief*cos(lat)
            rings.append(center(t)+np.stack((r*np.cos(a)*cos(lat),r*sin(lat),r*np.sin(a)*cos(lat)),axis=1))
        skin=np.vstack(rings)
        faces=quads(n,levels)[:,::-1]
        if j==0:
            ay=np.arange(n*levels)%n*tau/n
            tv=np.arange(n*levels)//n*1.25/(levels-1)
            notch=(np.sin(ay)>.192+.12*np.sin(tv*7))&(tv>.023)&(tv<1.156)
            faces=faces[~notch[faces].any(axis=1)]
        add(skin,faces,0,7)
        def enterocyte(p,normal,side,r):
            up=np.cross(normal,side)
            goblet=U(0,1)<.06
            hue=U(-85,85)
            b=V([side,up,normal])
            ball(p,(r,r*1.04,r*1.677),1 if goblet else 0,2,hue,.055,b,.68)
            if goblet:
                ball(p+normal*r*1.23,(r*.79,r*.91,r*.848),1,2,96,.053,b)
            elif not j or not draft:
                ball(p-normal*r*.79,(r*.56,r*.64,r*.84),5,2,hue,0,b)
            if not j and not draft:
                for a in [-.45,0,.45]:
                    ball(p+normal*r*1.58+side*a*r,(r*.31,r*.69,r*.282),6,2,hue,0,b)
        rows=24 if not j else 18
        s=h/rows*.63
        for row in range(rows+6):
            lat=max(0,(row-rows+1))*pi/12
            t=min(1.,(row+.5)/rows)
            k=max(1,round(pi*width(t)*cos(lat)/s*1.12))
            for i in range(k):
                a=tau*(i+.29*row+U(-.168,.168))/k
                if not j and sin(a)>.24+.13*sin(t*7) and 0<row<rows+3:
                    continue
                d=V([cos(a)*cos(lat),sin(lat),sin(a)*cos(lat)])
                p=center(t)+d*width(t)+V([0,U(-.009,.009),0])
                enterocyte(p,d,V([sin(a),0,-cos(a)]),s*U(.979,1.108))
        if j:
            tube([center(t) for t in np.linspace(0,1,14)],w*.71,0,16)
            continue
        # Blind-ended lacteal and an anastomosing arcade of capillaries.
        ts=np.linspace(-.094,.953,52)
        tube([center(t) for t in ts],[.07+.011*cos(17*t)-.021*t for t in ts],2,23)
        ball(center(.953),(.04,.064,.04),2,4)
        for a in [-.04,pi+.18,pi*1.5]:
            tube([surface(t,a+.22*sin(7*t),.57) for t in ts],.023,3 if a<1 else 4,13)
        for i in range(6):
            ts=np.linspace(0,1,68)
            base=i*pi/3
            tube([surface(t,base+.116*sin(23*t+i),.61+.048*sin(13*t+i)) for t in ts],
                 [.014+.002*sin(11*t+i) for t in ts],3 if i%2 else 4,10)
            for b in range(7):
                top=.08+b*.15
                path=[]
                for t in np.linspace(0,1,18):
                    q=top+.032*sin(t*pi)+.023*sin(6*t+b)
                    a=base+pi/3*t+.116*sin(23*q+i+t)
                    path.append(surface(q,a,(.60+.028*sin(t*tau))*(1 if q<1 else max(0,1-(q-1)*8))))
                tube(path,.011,3 if i%2 else 4,8)
        for i in range(128):
            a=U(pi,2*pi)
            t=U(0,.964)
            ball(surface(t,a,U(.34,.75)),(.034,.052,.032),7,2,int(U(-98,98)),.13)
    # Crypt mouths on the exposed basal plane.
    ball((0,-.84,-.02),(1.06,.17,.884),0,4,-29,.042,box=.75)
    for x,z in [(-.72,.41),(-.42,.27),(.447,.344),(.748,.278),(-.16,-.19),(.31,-.14)]:
        for i in range(15):
            a=tau*i/15
            ball((x+.103*cos(a),-.721+.018*sin(3*a),z+.096*sin(a)),(.041,.082,.043),0,3,i*7,.07)
        ball((x,-.683,z),(.077,.026,.071),5,3,-80)
generate({'GI-08':villi})


def liver():
    def vessel(x,z,bottom,top,r,thick,m):
        n=18 if draft else 48
        a=np.arange(n)*tau/n
        rings=[]
        for k,y in [(1,bottom),(1,top-thick),(1-.35*thick/r,top), (1-thick/r,top-.22*thick),
                    (1-thick/r,top-.072),(1-thick/r,bottom)]:
            s=k*r*(1+.061*np.cos(3*a+x)+.031*np.sin(5*a-z))
            rings.append(np.stack([x+s*np.cos(a)*1.08,y+.012*np.cos(4*a+x),z+s*np.sin(a)],axis=1))
        add(np.vstack(rings),quads(n,len(rings))[:,::-1],m)
        ball((x,bottom+.044,z),(r*.97,.04,r*.94),8 if m==0 else 10,3)
    vessel(0,0,-.38,.393,.167,.026,0)
    # Portal fields at the corners of the lobule.
    for i in range(6):
        a=i*pi/3
        x,z=1.083*cos(a),1.083*sin(a)
        ball((x,-.027,z),(.175,.268,.175),6,3,-37,.059)
        for dx,dz,r,m in [(0,.04,.082,3),(-.088,-.067,.036,4),(.045,-.087,.054,5)]:
            vessel(x+dx*cos(a)-dz*sin(a),z+dz*cos(a)+dx*sin(a),-.345,.404+dx*.33,r,r*.314,m)
    def spoke(a,t,y):
        border=.934/cos(a%(pi/3)-pi/6)
        r=.154+(border-.185)*t
        a+=.039*sin(10*t+a*4)+.027*sin(a*6-t*6)
        return V([r*cos(a),y+.028*sin(12*t+a*3),r*sin(a)])
    for i in range(18):
        a=tau*i/18
        for layer,y in enumerate([-.201,-.054,.099,.241]):
            if layer==3 and 1<=i<=6:
                continue
            a0=a+.03*sin(layer*5+i)
            ts=np.linspace(0,1,20)
            tube([spoke(a0,t,y+.022) for t in ts],[.039-.017*t+.004*cos(16*t+i) for t in ts],2,11,i*8-68)
            for b in [.39,.76,.94]:
                tube([spoke(a0+t*pi/9,b+.09*sin(t*pi),y-.042*sin(t*pi)) for t in np.linspace(0,1,9)],.016,2,8)
            tube([spoke(a0+pi/18,t,y+.03) for t in np.linspace(.47,.86,14)],.019,2,8)
            for k in range(7):
                t=(k+.46)/7
                s=1 if k<=2 else 2
                for h in range(s):
                    az=a0+pi/9*(h+.5)/s+U(-.026,.026)
                    ctr=spoke(az,t,y)+V([0,U(-.024,.024),0])
                    size=V([.087,.087,min(.101,(.15+.86*t)*.187/s)])*U(.922,1.125)
                    b=V([[cos(az),0,sin(az)],[0,1,0],[-sin(az),0,cos(az)]])
                    # Irregular, tightly apposed polyhedra. A superficial cut
                    # exposes a subset of the nuclei rather than every cell.
                    theta=U(-.35,.35)
                    b=V([[cos(theta),-sin(theta),0],[sin(theta),cos(theta),0],[0,0,1]])@b
                    ball(ctr,size,1,3 if layer==3 else 2,U(-110,110),.089,b,U(.555,.812))
                    offset=U(.036,.078) if layer==3 or (layer==2 and 1<=i<=6) else U(-.022,.022)
                    ball(ctr+[U(-.031,.031),offset,U(-.022,.022)],(.028,.023,.028),7,2,U(-90,90),.09)
            for _ in range(5):
                t=U(.05,.975)
                ball(spoke(a0,t,y)+V([0,.028,0]),(.017,.008,.016),9,2,0,.03)
        # Connect peripheral channels to the nearest portal field.
        if i%3:
            corner=round(i/3)*pi/3
            dest=V([1.075*cos(corner),.196,1.075*sin(corner)])
            start=spoke(a,.96,.12)
            tube([start*(1-t)+dest*t+[0,.022*sin(t*tau),0] for t in np.linspace(0,1,17)],.022,2,10)

    # Deform cords and vessels together, preserving their contacts.
    for p,_,_,_ in pieces:
        x,y,z=p.copy().T
        p[:,0]+=.045*np.sin(z*7+y*5)+.026*np.cos(x*13-z*7)
        p[:,1]+=.032*np.sin(x*8-z*5)+.019*np.sin(z*18+y*13)
        p[:,2]+=.053*np.cos(x*5+z*4)+.024*np.sin(z*9+y*9)
generate({'HPB-01':liver})


def cerebellum():
    # Planar space colonization. Branches compete for nearby points in the
    # molecular layer, and thicken according to their downstream terminal area.
    rng=np.random.default_rng(8521)
    attract=rng.uniform([-1.08,-.25],[1.08,1.06],(5300,2))
    x,y=attract.T
    attract=attract[(x*x*.64+(y-.29)**2*1.46+.11*np.sin(14*x)*np.cos(11*y)<.957)&(y>abs(x)*.053-.22)]
    points=[V([0.,-.5]),V([.012,-.392]),V([-.015,-.293]),V([-.044,-.231])]
    parents=[-1,0,1,2]
    for x,y in [(-.104,-.221),(-.165,-.188),(.036,-.201),(.096,-.166)]:
        parents.append(3 if len(points)%2==0 else len(points)-1)
        points.append(V([x,y]))
    for _ in range(144):
        p=V(points)
        delta=attract[:,None,:]-p[None,3:,:]
        dist=(delta**2).sum(axis=2)
        near=dist.argmin(axis=1)
        far=dist[np.arange(len(attract)),near]>.026**2
        attract=attract[far]
        if not len(attract):
            break
        for k in np.unique(near[far]):
            i=k+3
            branch=unit(unit(attract[near[far]==k]-p[i]).sum(axis=0)+rng.normal(0,.17,2))
            q=p[i]+branch*.029
            if ((p-q)**2).sum(axis=1).min()<.021**2:
                continue
            parents.append(i)
            points.append(q)
    mass=np.ones(len(parents))
    z=[.015]
    for i in reversed(range(1,len(mass))):
        mass[parents[i]]+=mass[i]
    for i in parents[1:]:
        z.append(.954*z[i]+U(-.019,.019))
    pos=np.column_stack((points,z))
    width=.00398+.000881*mass**.5
    for i in range(1,len(mass)):
        p=parents[i]
        a,b=pos[p],pos[i]
        r=width[i]
        tube([a,b],[min(width[p],r*1.3),r],0,15 if r>.021 else 7)
        if r>.009 or (not draft and mass[i]>1):
            ball(b,r*1.01,0,2 if r>.012 else 1)
        if not draft and mass[i]<16:
            for k in range(2):
                ang=U(0,tau)
                axis=unit(np.cross(a-b,V([cos(ang),sin(ang),cos(ang*5)])))
                start=a+(b-a)*U(.1,.93)+axis*r*.78
                end=start+axis*U(.007,.016)
                tube([start,end],[.0016,.0024],4,4)
                ball(end,.00398,4,1)
    # Pyriform soma, tapering initial segment and descending axon.
    u,t=ico(5-int(draft))
    f=(1-u[:,1]*.35)
    add(u*np.stack([f*.126,np.full_like(f,.196),f*.104],axis=1)+[0,-.509,0],1*t,1)
    ball((-.012,-.547,.084),.058,5,4,0,.058)
    ball((-.022,-.538,.136),.014,6,3)
    ts=np.linspace(0,1,37)
    tube([[.051*sin(4*t),-.65-.461*t,.042+.047*sin(5*t)] for t in ts],
         [.011+.024*math.exp(-18*t) for t in ts],2,14)
    for j in range(3):
        tube([[.037+(j-1)*t*.38,-.817-.056*j+.052*sin(t*7+j),.06*t] for t in ts],.006,2,8)
    for i in range(760):
        x=U(-1.032,1.032)
        y=U(-1.047,-.663)+.023*sin(6*x)
        z=U(-.45,.197)
        if abs(x)<.12 and z>-.006:
            continue
        r=U(.021,.046)
        ball((x,y,z),r*V([1,1.095,.944]),3,2,U(-120,120),.109)
        if not draft and z>0:
            ball((x+.006,y+.006,z+r*.55),r*.639,7,2,U(-80,80))
    for i in range(37):
        x,y,z=U(-1,1),U(-.23,1.02),U(-.37,-.13)
        tube([[x+t*(1.12-abs(x)),y+.026*sin(4*t+5*x),z+.041*sin(t*7)] for t in np.linspace(-1,1,19)],.0038,8,5)
generate({'CNS-02':cerebellum})
