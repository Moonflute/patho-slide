import {D,H,W,clamp,section,type Camera,type Cut,type Stain} from './anatomy.ts'
import {spaceCast} from './volumeView.ts'
import {patterns} from './atlasCatalog.ts'
import {noise} from './slide.ts'
import {colonMaterials,dimensions,sampleVolume,type Source,type Volume} from './volumeData.ts'

export type Pose=Camera & Cut & {
  stain:Stain; open:boolean; mask:number; selected:number|null
}
export type Render=Pose & {w:number;h:number;fine:boolean}
export type ViewFrame={pixels:Uint8ClampedArray;ids?:Uint8Array;scale:number}

// An isolated lumen is a cast of the negative space. In the anatomical
// view omit loose supporting tissue between tubules and adipose lobules.
// Keep the connective cores of villi and the thin septa of alveoli.
function materialTable(src:Source,mask:number){
  const table=new Uint8Array(256)
  for(let code=1;code<256;code++){
    if('specimen' in src){table[code]=colonMaterials[code&7];continue}
    const region=code>>5,m=code&31,type=patterns[src.topic][0]
    if(mask){
      if(region===mask)table[code]=m||(spaceCast(src.topic,region)?20:0)
      continue
    }
    if(type==='blood'&&m===5){table[code]=6;continue}
    if(type==='skin'&&region===4&&m===2)continue
    if(type==='fat'&&region===2)continue
    if(type==='lymph'&&src.topic!=='HEM-04'&&region===3)continue
    if(src.topic==='TH-02'&&region===4&&m===2){table[code]=m;continue}
    if(m===0||m===5)continue
    if(type==='kidney'&&region>2&&(m===2||m===11))continue
    if(type==='breast'&&(region===3||region===4&&m!==15))continue
    if(type==='placenta'&&region===4)continue
    if(type==='bone'&&region>2)continue
    if(type==='marrow'&&region===2)continue
    if(type==='villi'&&region>=3&&m===2)continue
    if(type==='liver'&&region===3)continue
    if(m===2&&['gastric','crypt','tubule','acini','vessel','nerve','follicle','bundle','airway','endocrine','tooth','fat','lymph'].includes(type))continue
    table[code]=m
  }
  return table
}

// One rate byte precedes a DEFLATE stream containing the uncut grid
// and one visibility bit per sample for the initial dissection.
export function unpackVolume(src:Source,rate:number,bytes:Uint8Array<ArrayBuffer>):Volume{
  const [nx,ny,nz]=dimensions(rate),size=nx*ny*nz
  if(!size||bytes.length!==size+Math.ceil(size/8))throw Error('Unexpected sample size')
  const grid=bytes.subarray(0,size),visible=new Uint8Array(size),lookup=materialTable(src,0)
  for(let i=0;i<size;i++)if(bytes[size+(i>>3)]&(1<<(i&7)))visible[i]=lookup[grid[i]]
  return {grid,rate,visible}
}

// A microdissection exposes structures underneath the surface. In section
// mode the sampling plane spans the specimen at its actual coordinates.
function dissection(src:Source,rate:number,nx:number,nz:number){
  const type='topic' in src?patterns[src.topic][0]:'colon'
  const centre=type==='kidney'&&'topic' in src&&src.topic==='GU-02'?-.98:-.23
  const roof=new Int16Array(nx*nz),limit=new Float32Array(nx*nz)
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const x=(i+.5)/rate-W,z=(j+.5)/rate-D
    const a=noise(x*2.9,z*2.7),b=noise(z*8,x*9),w=.21*a+.09*b
    const edge=(x/2.25)**6+(z/1.81)**6
    let top=H
    if(type==='kidney'){
      const r=Math.hypot(x-centre,z)
      top=clamp(1.43*(r-1.21)+w,-.32,1.17)-.29*z+.13*Math.sin(3*x+z)+.07*b
    }else if(type==='liver'){
      top=.61+.08*Math.cos(1.7*x+z*.67)+.38*w+.06*Math.sin(2.4*z)-.15*z
    }else if(type==='breast'){
      top=1.06+.36*Math.sin(2.5*x+z)+w
    }else if('topic' in src&&src.topic==='HEM-04'){
      top=.31-.22*z+.73*w
    }else if('topic' in src&&src.topic==='TH-02'){
      top=1.57-clamp((Math.hypot(x,z)-1.24)*3)*(.87+.42*z)+w
    }else if(type==='acini'&&'topic' in src&&src.topic.startsWith('HPB-')){
      top=clamp((Math.hypot(x-.51,z+.316)-.79)*1.41+.4*w-.28*z,.015,1.29)
    }else if(type==='skin'||type==='lining'){
      // Open a window through the superficial layers and preserve the
      // adnexa in the window. Keep the epidermal contour along the back.
      top=1.56-clamp((z+.29+x*.24+w)*1.34)*(type==='skin'?2.43:1.68)
    }else if(type==='membrane'||type==='retina'||type==='brain'||type==='cortex'){
      top=H-Math.floor(clamp((z+.37*x+1.21)/3.7,0,.99)*4)*.78+w*.3
    }else if(type==='cordbrain'){
      top=.37+.29*w
    }else if(type==='lung'||type==='bone'||type==='acini'||type==='follicle'){
      top=1.39+w+.16*Math.cos(3*x-2*z)
    }
    roof[j*nx+i]=(top+H)*rate
    limit[j*nx+i]=edge+.53*w
  }
  return (x:number,y:number,z:number,code:number)=>{
    const i=z*nx+x,region=code>>5
    if(type==='acini'&&region===4)return true
    if(type==='skin'&&'topic' in src&&src.topic==='SK-02'&&region>=3)return true
    if(type==='kidney'&&region===1&&'topic' in src&&src.topic!=='GU-03')return true
    if(type==='kidney'&&region===2&&y>H*rate)return false
    if(type==='breast'&&region===4&&z>nz*.46&&y>rate*(.54+.23*Math.sin(x*.093)+.25*Math.cos(z*.075)))return false
    const edge=limit[i]
    if(edge>1.48||y>roof[i])return false
    if(edge<.54)return true
    const u=y/rate-H
    return edge+.25*(u/H)**6+.33*noise(x*.1+u*2,z*.084-u*1.8)+.14*noise(z*.17+u*6,x*.23+u*6)<1
  }
}

// Discard small fragments severed at the edge of a dissection. Do not
// run this on sections, blood or isolated structures (cells can be free).
function trim(material:Uint8Array,nx:number,plane:number,rate:number){
  const visited=new Uint8Array(material.length)
  const queue=new Uint32Array(material.length)
  const minimum=.017*rate**3
  for(let i=0;i<material.length;i++){
    if(!material[i]||visited[i])continue
    let head=0,end=1
    visited[i]=1;queue[0]=i
    while(head<end){
      const k=queue[head++]
      for(let d=0;d<6;d++){
        const step=d<2?1:d<4?nx:plane
        const j=k+(d%2?step:-step)
        if(material[j]&&!visited[j]){visited[j]=1;queue[end++]=j}
      }
    }
    if(end<minimum)for(let j=0;j<end;j++)material[queue[j]]=0
  }
}

export function prepareDissection(src:Source,volume:Volume){
  const {grid,rate}=volume
  const [nx,ny,nz]=dimensions(rate)
  const expose=dissection(src,rate,nx,nz)
  const visible=new Uint8Array(grid.length)
  const lut=materialTable(src,0)
  let k=0
  for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++,k++){
    const code=grid[k]
    if(lut[code]&&expose(x,y,z,code))visible[k]=lut[code]
  }
  if(!('topic' in src)||!['blood','bone','marrow','lymph','acini','placenta','endocrine'].includes(patterns[src.topic][0]))trim(visible,nx,nx*ny,rate)
  return visible
}

function surface(src:Source,volume:Volume,mask:number,open:boolean){
  const {grid,rate}=volume
  const [nx,ny,nz]=dimensions(rate),plane=nx*ny
  const lut=materialTable(src,mask)
  const dissect=!open&&!mask
  const material=dissect?(volume.visible??prepareDissection(src,volume)):new Uint8Array(grid.length)
  let x0=nx,y0=ny,z0=nz,x1=0,y1=0,z1=0,k=0
  const type='topic' in src?patterns[src.topic][0]:'colon'
  if(!dissect)for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++,k++){
    const m=lut[grid[k]]
    if(!m)continue
    material[k]=m
    if(x<x0)x0=x;if(y<y0)y0=y;if(z<z0)z0=z
    if(x>x1)x1=x;if(y>y1)y1=y;if(z>z1)z1=z
  }
  const width=(x1-x0+1)/rate,height=(y1-y0+1)/rate,depth=(z1-z0+1)/rate
  const centre=[(x0+x1+1-nx)/(2*rate),(y0+y1+1-ny)/(2*rate),(z0+z1+1-nz)/(2*rate)]
  // A one-voxel tent filter suppresses the stepped silhouette while
  // preserving a one-voxel capillary or septum at the isosurface.
  const density=new Uint8Array(grid.length)
  for(let i=0;i<grid.length;i++){
    const row=i%plane
    density[i]=(material[i]?108:0)+
      (i%nx&&material[i-1]?24:0)+((i+1)%nx&&material[i+1]?24:0)+
      (row>=nx&&material[i-nx]?24:0)+(row<plane-nx&&material[i+nx]?24:0)+
      (material[i-plane]?24:0)+(material[i+plane]?24:0)
  }
  return {grid,material,density,nx,ny,nz,plane,width,height,depth,centre,type}
}

// Pigments are defined in tissue coordinates, including the microrelief.
// They never move on the surface when the eye or plane changes.
const pigment=[
  [0,0,0],[232,140,143],[235,160,153],[187,77,82],[163,98,145],
  [252,175,155],[177,32,50],[235,177,163],[216,124,139],[175,98,128],
  [237,123,108],[238,166,162],[249,213,181],[244,196,147],[70,44,62],
  [242,195,143],[204,97,85],[249,184,164],[179,163,193],[221,102,116],[124,196,205],
]
const spacing=[1,.083,.177,.126,.073,1,.078,.09,.104,.085,.131,.123,.162,.19,.12,.47,.19,.116,.179,.246,.155]

export function tissueRenderer(src:Source,volume:Volume){
  const {rate}=volume
  const colon='specimen' in src
  let current:ReturnType<typeof surface>|undefined,lastMask=-1,lastOpen=false
  let fullSmear:Volume|undefined
  return function render(view:Render,start=0,end=view.h):ViewFrame{
    const {w,h,fine,yaw,pitch,zoom,stain,mask,open,selected}=view
    if(!current||mask!==lastMask||lastOpen!==open){
      const section=(!colon&&src.topic==='HEM-02'&&open&&!mask)
        ?(fullSmear??=sampleVolume(src,rate,false)):volume
      current=surface(src,section,mask,open)
      lastMask=mask;lastOpen=open
    }
    const {grid,nx,ny,nz,plane,density,material,type,width,height,depth,centre}=current
    const a=Math.sin(yaw),b=Math.cos(yaw),p=Math.sin(pitch),q=Math.cos(pitch)
    const ex=a*q,ey=p,ez=b*q,rx=b,rz=-a,ux=-a*p,uy=q,uz=-b*p
    const cut=section(view),sx=cut.sin*cut.sa,sy=cut.cos,sz=cut.sin*cut.ca
    const facing=ex*sx+ey*sy+ez*sz
    const clipping=open&&!mask&&Math.abs(facing)>.00001
    const [cx,cy,cz]=mask?centre:[0,!open&&type==='liver'?-.24:!open&&type==='kidney'?-.17:0,0]
    const scale=zoom*Math.min(w/(mask?Math.max(1.45,Math.hypot(width,depth)):open?6.4:5.97),
      h/(mask?Math.max(1.45,Math.hypot(width,height,depth)):open?6.49:type==='kidney'?6.42:6.12))
    const pixels=new Uint8ClampedArray(w*(end-start)*4),ids=colon?new Uint8Array(w*(end-start)):undefined
    const kx=nx/(2*W),ky=ny/(2*H),kz=nz/(2*D)
    const dx=ex*kx,dy=ey*ky,dz=ez*kz
    const ix=1/(ex||1e-12),iy=1/(ey||1e-12),iz=1/(ez||1e-12)
    const ax=Math.abs(ix)*W,ay=Math.abs(iy)*H,az=Math.abs(iz)*D
    const step=(fine?.69:1)/rate
    // Key, fill and a cool grazing light. Probe nearby matter along the
    // incident light and the surface normal for contact and cavity shadows.
    const lx=ex*.64+ux*.62-rx*.45,ly=ey*.64+uy*.62,lz=ez*.64+uz*.62-rz*.45
    function densityAt(x:number,y:number,z:number){
      const i=x|0,j=y|0,k=z|0
      const i0=i+j*nx+k*plane,i1=i0+nx,i2=i0+plane,i3=i2+nx
      const u=x-i,v=y-j,t=z-k
      const m0=density[i0]*(1-u)+density[i0+1]*u,m1=density[i1]*(1-u)+density[i1+1]*u
      const m2=density[i2]*(1-u)+density[i2+1]*u,m3=density[i3]*(1-u)+density[i3+1]*u
      return (m0*(1-v)+m1*v)*(1-t)+(m2*(1-v)+m3*v)*t
    }
    function shade(x:number,y:number,z:number){
      if(x<0||y<0||z<0||x>=nx||y>=ny||z>=nz)return 0
      return density[(x|0)+nx*(y|0)+plane*(z|0)]/252
    }
    let pixel=0
    for(let j=start;j<end;j++){
      const v=(h*.5-j-.5)/scale
      const oy=cy+uy*v,top=ay-oy*iy,bottom=-ay-oy*iy
      for(let i=0;i<w;i++,pixel++){
        const u=(i+.5-w*.5)/scale,ox=cx+rx*u+ux*v,oz=cz+rz*u+uz*v
        const sideX=ax-ox*ix,sideZ=az-oz*iz
        const near=Math.min(top,sideX,sideZ),far=Math.max(bottom,-ax-ox*ix,-az-oz*iz)
        if(near<=far)continue
        const planeT=clipping?(cut.offset-ox*sx-oy*sy-oz*sz)/facing:Infinity
        const front=Math.min(near,planeT)
        if(front<=far)continue
        let t=front-.00001
        let x=(ox+W)*kx+t*dx,y=(oy+H)*ky+t*dy,z=(oz+D)*kz+t*dz
        let index=0,m=0
        for(;t>far;t-=step,x-=dx*step,y-=dy*step,z-=dz*step){
          index=(x|0)+nx*(y|0)+plane*(z|0)
          m=material[index]
          if(m)break
        }
        if(!m)continue
        const at=pixel*4,code=grid[index]
        if(ids)ids[pixel]=code>>3
        // Refine the first hit against continuous density. At the physical
        // and section faces the normal is analytical, even at oblique cuts.
        const face=t>=front-.00002,cap=face&&planeT<near
        let gx=0,gy=0,gz=0
        if(cap){
          const sign=facing>0?1:-1
          gx=sign*sx;gy=sign*sy;gz=sign*sz
        }else if(face){
          if(near===sideX)gx=Math.sign(ex)
          else if(near===top)gy=Math.sign(ey)
          else gz=Math.sign(ez)
        }else if(x>2&&x<nx-2&&y>2&&y<ny-2&&z>2&&z<nz-2){
          x-=.5;y-=.5;z-=.5
          if(fine){
            let advance=.52/rate
            for(let n=0;n<4;n++){
              const d=densityAt(x,y,z)>110?advance:-advance
              x+=dx*d;y+=dy*d;z+=dz*d
              t+=d;advance*=.5
            }
          }
          gx=densityAt(x-1,y,z)-densityAt(x+1,y,z)
          gy=densityAt(x,y-1,z)-densityAt(x,y+1,z)
          gz=densityAt(x,y,z-1)-densityAt(x,y,z+1)
          const length=1/Math.sqrt(gx*gx+gy*gy+gz*gz+1e-8)
          gx*=length;gy*=length;gz*=length
          x+=.5;y+=.5;z+=.5
        }else{gx=ex;gy=ey;gz=ez}
        const px=ox+ex*t,py=oy+ey*t,pz=oz+ez*t
        if(!fine){
          const base=pigment[m]
          const diffuse=clamp(gx*lx+gy*ly+gz*lz)
          const shadow=face?0:shade(x+gx*2+lx*6,y+gy*2+ly*6,z+gz*2+lz*6)
          const light=(.54+.53*diffuse-.15*shadow)*(1+py*.07+t*.032)
          pixels[at]=base[0]*light;pixels[at+1]=base[1]*light;pixels[at+2]=base[2]*light
          pixels[at+3]=255
          continue
        }
        const veil=noise(2*px+py,2*pz-py),grain=noise(px*89+pz*73,py*111-pz*35)
        const alpha=noise(px*9+py*4,pz*11+py*8)
        const beta=noise(px*19-pz*11,py*23+pz*17)
        const onCell=m!==2&&m!==3&&m!==6&&m!==11&&m!==15&&m!==19&&m!==20
        const pitchCell=spacing[m]*(type==='blood'&&!open?5:1)
        const f=(px+.234*py-.13*pz+.031*alpha)/pitchCell
        const g=(py+.16*pz-.114*px+.028*beta)/pitchCell
        const l=(pz+.17*px-.19*py+.029*alpha)/pitchCell
        const h1=Math.round(l),h0=Math.round(g+.3*h1)
        const tx=f+.46*h0-.37*h1,ty=g+.3*h1,tz=l
        const fx=tx-Math.round(tx)+alpha*.19,fy=ty-Math.round(ty)+.19*beta,fz=tz-h1+.22*alpha
        const rr=fx*fx+fy*fy+fz*fz
        const cell=clamp(1-rr*3.9)
        const nucleus=onCell?clamp((.078+.03*grain-rr)*14)*(m===4?.92:face?.81:.42):0
        const relief=(onCell?1.25:m===6?.81:.49)*Math.sqrt(cell)
        gx+=fx*relief+.22*beta+.17*grain
        gy+=fy*relief+.2*alpha-.15*grain
        gz+=fz*relief-.19*beta+.11*alpha
        const inv=1/Math.sqrt(gx*gx+gy*gy+gz*gz+.0001)
        gx*=inv;gy*=inv;gz*=inv
        const ndl=gx*lx+gy*ly+gz*lz,ndv=clamp(gx*ex+gy*ey+gz*ez)
        let ambient=1,shadow=1
        if(!face){
          const jitter=1+.29*grain
          const length=.219*rate*jitter
          const nx0=x+gx*1.42,ny0=y+gy*1.42,nz0=z+gz*1.42
          shadow-=.38*shade(nx0+lx*length,ny0+ly*length,nz0+lz*length)
          ambient-=.36*shade(nx0+gx*length,ny0+gy*length,nz0+gz*length)
          if(fine){
            shadow-=.26*shade(nx0+lx*length*2.35,ny0+ly*length*2.35,nz0+lz*length*2.35)
            for(let s=0;s<6;s++){
              const t0=s*2.4+grain*5
              const du=Math.cos(t0)*length,dv=Math.sin(t0)*length
              ambient-=.083*shade(nx0+gx*length*.54+rx*du+ux*dv,ny0+gy*length*.54+uy*dv,nz0+gz*length*.54+rz*du+uz*dv)
            }
          }
        }
        const contact=.23+.77*ambient
        const key=clamp(.32+.68*ndl)*shadow
        const light=contact*(.44+.665*key+.11*(gx*ux+gy*uy+gz*uz))*(.935+py*.049+t*.039)
        const rim=(1-ndv)**2
        const shine=clamp(.553*(ndl+ndv))
        const gloss=(shine**38*41*shadow+rim*51)*ambient
        const fleck=grain*22+veil*35+alpha*37+beta*25+(cell-.3)*(onCell?35:13)
        const fibre=m===2||m===3||m===11?noise(px*9+pz*16,py*91+px*33+pz*16+alpha*4)*51:0
        const tint=stain==='PAS'?(m===7||m===11||m===19?1:.32):0
        const base=pigment[m]
        const delta=fleck+fibre
        let r=base[0]+delta*.68-23*tint,green=base[1]+delta-100*tint,blue=base[2]+delta*.87+18*tint
        if(fine){
          // Blend adjacent pigments within the tissue, never with the
          // background. This removes hard colour quantization at a boundary.
          for(let side=0;side<6;side++){
            const offset=side<2?1:side<4?nx:plane
            const other=material[index+(side%2?offset:-offset)]
            if(!other)continue
            const d=pigment[other]
            r+=(d[0]-base[0])*.113;green+=(d[1]-base[1])*.113;blue+=(d[2]-base[2])*.113
          }
        }
        if(type==='lung'&&!mask){
          const blood=m===6?.73:.12
          r=.6*r+87-17*blood
          green=.42*green+83-blood*38
          blue=.42*blue+85-blood*33
        }
        if(nucleus>0){
          r+=(73-r)*nucleus;green+=(34-green)*nucleus;blue+=(104-blue)*nucleus
        }
        if(colon&&selected!==null){
          if(selected+1===code>>3){r*=.47;green+=65;blue+=55}
          else{r*=.78;green*=.76;blue*=.78}
        }
        if(!open&&!mask&&type!=='blood'&&Math.abs(px*sx+py*sy+pz*sz-cut.offset)<.84/scale){
          r=82;green=237;blue=220
        }
        pixels[at]=r*light+gloss+12*(1-ambient)
        pixels[at+1]=green*light+gloss*.93
        pixels[at+2]=blue*light+gloss*1.09+13*rim+8*(1-ambient)
        pixels[at+3]=255
      }
    }
    return {pixels,ids,scale}
  }
}
