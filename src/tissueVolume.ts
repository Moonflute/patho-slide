import {D,H,W,clamp,section,type Camera,type Cut,type Stain} from './anatomy.ts'
import {defaultAngle} from './atlasCatalog.ts'
import {cutExtent,spaceCast} from './volumeView.ts'
import {patterns} from './atlasCatalog.ts'
import {cellMaterial,field} from './microanatomy.ts'
import {cellProbe,nuclearDensity,traitAt} from './cytology.ts'
import {noise} from './slide.ts'
import {colonMaterials,dimensions,sampleVolume,type Source,type Volume} from './volumeData.ts'

export type Pose=Camera & Cut & {
  stain:Stain; open:boolean; mask:number; selected:number|null
}
export type Render=Pose & {w:number;h:number;fine:boolean}
export type ViewFrame={pixels:Uint8ClampedArray;ids:Uint8Array;scale:number}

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
    if(src.topic==='GYN-05'&&region===4)continue
    if(src.topic==='HEM-06'&&region===3&&m!==9)continue
    if(src.topic==='SK-02'&&region===2)continue
    if(src.topic==='GYN-02'&&region===3)continue
    if(src.topic==='EYE-05'&&region===3)continue
    if(src.topic==='HPB-03'&&region===4)continue
    if(src.topic==='GU-05'&&region===2)continue
    if(type==='skin'&&region===4&&m===2)continue
    if(type==='fat'&&region===2)continue
    if(src.topic==='BR-02'&&region===4&&m===15)continue
    if(type==='lymph'&&region===3&&m===2)continue
    if(src.topic==='TH-02'&&region===4&&m===2){table[code]=m;continue}
    if(m===0||m===5)continue
    if(type==='kidney'&&region>2&&(m===2||m===11))continue
    if(type==='breast'&&((region===3&&src.topic!=='BR-03')||region===4&&m!==15))continue
    if(type==='placenta'&&region===4)continue
    if(type==='bone'&&region>2)continue
    if(type==='marrow'&&region===2)continue
    if(type==='villi'&&region>=3&&m===2)continue
    if(type==='liver'&&region===3)continue
    if(m===2&&['gastric','crypt','tubule','acini','nerve','follicle','bundle','endocrine','fat'].includes(type))continue
    if(m===2&&['TH-01','AND-01'].includes(src.topic))continue
    if(src.topic==='AND-01'&&region===3)continue
    table[code]=m
  }
  return table
}

// Inner, middle and outer loop axis for a packed volume. Each palette
// entry carries the original uncut code and the dissection visibility bit.
export const volumeOrders=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]
export function unpackVolume(src:Source,tag:number,bytes:Uint8Array<ArrayBuffer>):Volume{
  const rate=tag&127
  const n=dimensions(rate),size=n[0]*n[1]*n[2]
  if(!size)throw Error('Invalid tissue dimensions')
  const lookup=materialTable(src,0)
  if(tag&128){
    if(bytes.length!==size+513||!volumeOrders[bytes[512]])throw Error('Invalid tissue palette')
    const visible=new Uint8Array(size),grid=new Uint8Array(size)
    const color=new Uint8Array(256)
    for(let i=0;i<256;i++)if(bytes[i+256])color[i]=lookup[bytes[i]]
    // Read in source order within each row while keeping both output
    // writes sequential even for a z-major or y-major compressed volume.
    const [x,y,z]=volumeOrders[bytes[512]],stride=[0,0,0]
    stride[x]=1;stride[y]=n[x];stride[z]=n[x]*n[y]
    const [dx,dy,dz]=stride,[width,height,depth]=n
    let p=0
    for(let k=0;k<depth;k++)for(let j=0;j<height;j++){
      let offset=513+k*dz+j*dy
      for(let i=0;i<width;i++,offset+=dx,p++){
        const id=bytes[offset]
        grid[p]=bytes[id];visible[p]=color[id]
      }
    }
    return {grid,rate,visible}
  }
  // Older cached assets store the dissection bit mask after the grid.
  if(bytes.length!==size+Math.ceil(size/8))throw Error('Unexpected sample size')
  const grid=bytes.subarray(0,size),visible=new Uint8Array(size)
  for(let i=0;i<size;i++)if(bytes[size+(i>>3)]&(1<<(i&7)))visible[i]=lookup[grid[i]]
  return {grid,rate,visible}
}

// A microdissection exposes structures underneath the surface. In section
// mode the sampling plane spans the specimen at its actual coordinates.
function dissection(src:Source,rate:number,nx:number,nz:number){
  const type='topic' in src?patterns[src.topic][0]:'colon'
  const id='topic' in src?src.topic:undefined
  const roof=new Int16Array(nx*nz),limit=new Float32Array(nx*nz)
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const x=(i+.5)/rate-W,z=(j+.5)/rate-D
    const w=.051*noise(x*2.9,z*2.7)+.018*noise(z*8,x*9)
    // Thin lamellae and complete vessels have their own natural outline.
    // For a biopsy, expose a face at the depth of the feature of interest.
    let edge=(x/2.27)**6+(z/1.829)**6,top=H
    switch(id){
      case 'GU-01':case 'GU-02': {
        const r=Math.hypot(x+(id==='GU-02'?1.487:.23),z+(id==='GU-02'?.518:0))
        top=id==='GU-01'?clamp(1.43*(r-1.21)+w,-.32,1.17)-.29*z+.13*Math.sin(3*x+z):
          clamp(1.28*(r-.96)+w,-.19,1.389)-.22*z
        break
      }
      case 'GU-03':top=.09-.37*z+.15*x;break
      case 'HPB-01':edge=(Math.abs(x)+Math.abs(z)*.551)**2/5.078;top=.516-.169*z;break
      case 'HPB-02':top=.097-.126*x-.164*z;break
      case 'HPB-05':top=z>.436?-.845:1.292;break
      case 'HPB-03':top=.94-.34*z+.199*x;break
      case 'BR-01':top=1.06+.36*Math.sin(2.5*x+z)+w;break
      case 'BR-02':top=1.469-.14*z;break
      case 'BR-03':top=.03-.214*z;edge=(x/2.23)**2+(z/1.762)**2;break
      case 'GI-04':top=H-clamp((z+.16*x)*2)*2.53;break
      case 'GI-09':top=.447-.19*z;break
      case 'GI-10':top=H-clamp((z+.18*x-.931)*2)*2.156;break
      case 'GI-11':top=.52-.296*x;break
      case 'GI-12':top=1.286-.21*x;break
      case 'HEM-01':top=.073-.272*z;break
      case 'HEM-03':edge=(x/2.092)**2+(z/1.624)**2;break
      case 'HEM-04':top=.143-.22*z;break
      case 'HEM-05':top=.372+.22*x;break
      case 'HEM-06':top=.468-.328*x;break
      case 'TH-01':top=z>.92&&x>-.73?.011:1.524;break
      case 'TH-02':top=1.515-clamp((Math.hypot(x,z)-.96)*3)*(1.41+.42*z)+w;break
      case 'TH-04':top=1.293-clamp((z+.24-.16*x)*1.65)*1.219;break
      case 'TH-06':top=.094-.26*x;break
      case 'HPB-06':top=clamp((Math.hypot(x-.51,z+.316)-.79)*1.41+.4*w-.28*z,.015,1.29);break
      case 'HPB-07':top=clamp(.89*Math.hypot(x-.28,z+.21)-.51-.35*z,-.312,1.26);break
      case 'CV-03':top=1.31-clamp((z+.77)*.622)*1.952;break
      case 'CV-01':top=z>.68&&x>-.364?-.31:1.277;break
      case 'CV-02':top=z>.035&&x>-.441?-.784:1.431;break
      case 'CV-04':edge=0;break
      case 'EYE-01':edge=x>-.06&&z>.033?2:0;break
      case 'CV-05':edge=(x/2.38)**2+(z/1.769)**2;break
      case 'CNS-01':case 'CNS-02':case 'EYE-03':case 'TH-05':case 'EN-04':
        if(z>.787+.135*x)edge=2
        break
      case 'CNS-03':top=.216-.213*z;break
      case 'CNS-04':top=z+.269*x>-.183?.545:H;break
      case 'CNS-05':top=H-clamp((z+.35)*2)*1.468;break
      case 'SK-01':top=z>.463?.261:H;break
      case 'SK-02':top=1.291;break
      case 'SK-03':top=z>-.04?.346:H;break
      case 'SK-04':top=z>.111?-1.071:H;break
      case 'GYN-01':top=x>-.326&&z>-.07?-.14:H;break
      case 'GYN-05':top=.026-.121*z;break
      case 'GYN-03':top=.47-.239*z;break
      case 'GYN-06':top=z>.05?-.692:H;break
      case 'GYN-08':top=.786-.218*x;break
      case 'ENT-02':top=z>.175?.073:H;break
      case 'ENT-03':top=1.484-clamp((z+.18)*2)*1.41;break
      case 'ENT-04':top=.11-.21*z;break
      case 'ENT-07':case 'GU-06':case 'GU-04':top=z>.648?-.564:1.311;break
      case 'AND-01':top=.27-.483*z;break
      case 'AND-03':top=.665+.285*x-.332*z;break
      case 'AND-04':top=1.296-.31*z;break
      case 'EN-01':top=1.241-.347*z;break
      case 'EN-02':top=.73-.29*z;break
      case 'EN-03':top=.12-.463*z;edge=(x/2.21)**2+(z/1.72)**2;break
      case 'NM-01':top=.48+.346*x-.326*z;break
      case 'NM-02':top=.84-.29*z;break
      case 'EYE-04':top=.934-.456*z;break
    }
    roof[j*nx+i]=(top+H)*rate
    limit[j*nx+i]=edge+w
  }
  return (x:number,y:number,z:number,code:number)=>{
    const i=z*nx+x,region=code>>5
    if((id==='HPB-06'||id==='HPB-07')&&region===4)return true
    if(id==='SK-02'&&region>=3||id==='SK-04'&&region===3)return true
    if(id==='GI-04'&&region===3||id==='GYN-01'&&region===3&&y<2.45*rate)return true
    if(type==='kidney'&&id!=='GU-03'){
      if(region===1)return true
      if(region===2&&y>H*rate)return false
    }
    if(type==='breast'&&region===4&&z>nz*.46&&y>rate*(.54+.23*Math.sin(x*.093)+.25*Math.cos(z*.075)))return false
    if(id==='TH-04'&&region===4)return true
    if(id==='HPB-05'&&region===4&&z<nz*.721)return true
    if(id==='ENT-07'&&region===4&&z<nz*.728)return true
    if(id==='SK-03'&&region===3)return true
    return y<=roof[i]&&limit[i]<1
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
  // A teaching dissection deliberately removes connective tissue. A
  // cut block retains it, otherwise tubules and lobules float over gaps
  // and shadows look like a second lumen under the stained plane.
  if(open&&!mask&&'topic' in src){
    for(let code=1;code<256;code++){
      const m=code&31
      lut[code]=m===5?(src.topic==='HEM-02'?6:0):m
    }
  }
  const material=dissect?(volume.visible??prepareDissection(src,volume)):new Uint8Array(grid.length)
  let x0=nx,y0=ny,z0=nz,x1=0,y1=0,z1=0,k=0
  const type='topic' in src?patterns[src.topic][0]:'colon'
  // Build the bounds, block occupancy and filtered surface together. Splat
  // each occupied voxel into its six neighbours. No work for empty areas
  // and no wrap from the right edge of a row to the left edge of the next.
  const bx=Math.ceil(nx/4)+2,by=Math.ceil(ny/4)+2,bz=Math.ceil(nz/4)+2,bs=bx*by
  const leap=new Uint8Array(bs*bz)
  const density=new Uint8Array(grid.length)
  for(let z=0;z<nz;z++)for(let y=0;y<ny;y++){
    const blockRow=1+bx*(1+(y>>2))+bs*(1+(z>>2))
    let lo=nx,hi=-1
    for(let x=0;x<nx;x++,k++){
      const m=dissect?material[k]:lut[grid[k]]
      if(!m)continue
      if(!dissect)material[k]=m
      if(x<lo)lo=x
      hi=x
      leap[blockRow+(x>>2)]=1
      density[k]+=108
      if(x)density[k-1]+=24
      if(x+1<nx)density[k+1]+=24
      if(y)density[k-nx]+=24
      if(y+1<ny)density[k+nx]+=24
      if(z)density[k-plane]+=24
      if(z+1<nz)density[k+plane]+=24
    }
    if(hi===-1)continue
    if(lo<x0)x0=lo;if(y<y0)y0=y;if(z<z0)z0=z
    if(hi>x1)x1=hi;if(y>y1)y1=y;if(z>z1)z1=z
  }
  const width=(x1-x0+1)/rate,height=(y1-y0+1)/rate,depth=(z1-z0+1)/rate
  const centre=[(x0+x1+1-nx)/(2*rate),(y0+y1+1-ny)/(2*rate),(z0+z1+1-nz)/(2*rate)]
  // A block surrounded by empty neighbours can be traversed in one step.
  for(let z=1;z<bz-1;z++)for(let y=1;y<by-1;y++)for(let x=1;x<bx-1;x++){
    const k=x+bx*y+bs*z
    if(leap[k]===1)continue
    let occupied=false
    for(let v=-1;v<=1&&!occupied;v++)for(let u=-1;u<=1;u++){
      const row=k+v*bs+u*bx
      if(leap[row]===1||leap[row-1]===1||leap[row+1]===1){occupied=true;break}
    }
    if(!occupied)leap[k]=2
  }
  return {grid,material,density,bx,bs,leap,nx,ny,nz,plane,width,height,depth,centre,type}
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
  const sample=colon?null:field(src.topic,src.altered)
  const probe=cellProbe()
  // A tissue code has three region bits and five material bits. Each
  // sample uses the same stain palette for its geometry and its colour.
  const materials=colon?null:Array.from({length:256},(_,i)=>cellMaterial(src.topic,i&31,i>>5))
  let current:ReturnType<typeof surface>|undefined,lastMask=-1,lastOpen=false
  let fullSmear:Volume|undefined
  let overview:ReturnType<typeof surface>|undefined
  function prepare(){
    return overview??=surface(src,volume,0,false)
  }
  function render(view:Render,start=0,end=view.h):ViewFrame{
    const {w,h,fine,yaw,pitch,zoom,stain,mask,open,selected}=view
    if(!current||mask!==lastMask||lastOpen!==open){
      const section=(!colon&&src.topic==='HEM-02'&&open&&!mask)
        ?(fullSmear??=sampleVolume(src,rate,false)):volume
      current=!mask&&!open?prepare():surface(src,section,mask,open)
      lastMask=mask;lastOpen=open
    }
    const {grid,nx,ny,nz,plane,bx,bs,leap,density,material,type,width,height,depth,centre}=current
    const a=Math.sin(yaw),b=Math.cos(yaw),p=Math.sin(pitch),q=Math.cos(pitch)
    const ex=a*q,ey=p,ez=b*q,rx=b,rz=-a,ux=-a*p,uy=q,uz=-b*p
    const cut=section(view),sx=cut.sin*cut.sa,sy=cut.cos,sz=cut.sin*cut.ca
    const facing=ex*sx+ey*sy+ez*sz
    const clipping=open&&!mask&&Math.abs(facing)>.00001
    const [cx,cy,cz]=!open||mask?centre:[0,0,0]
    const mark=!open&&!mask&&type!=='blood'&&(view.position!==50||view.azimuth||view.angle!==(colon?0:defaultAngle(src.topic)))
    const scale=zoom*Math.min(w/(mask?Math.max(1.45,Math.hypot(width,depth)):open?cutExtent.w:5.97),
      h/(mask?Math.max(1.45,Math.hypot(width,height,depth)):open?cutExtent.h:type==='kidney'?6.42:6.12))
    const pixels=new Uint8ClampedArray(w*(end-start)*4),ids=new Uint8Array(w*(end-start))
    const kx=nx/(2*W),ky=ny/(2*H),kz=nz/(2*D)
    const dx=ex*kx,dy=ey*ky,dz=ez*kz
    const ix=1/(ex||1e-12),iy=1/(ey||1e-12),iz=1/(ez||1e-12)
    const ax=Math.abs(ix)*W,ay=Math.abs(iy)*H,az=Math.abs(iz)*D
    const step=(fine?.72:1.04)/rate
    const advanceX=dx*step,advanceY=dy*step,advanceZ=dz*step
    const skip=fine?5:3
    const offset=1+bx+bs
    const shift=colon?3:5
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
        let exact=-1
        // On the plane itself use the continuous classifier. A single
        // nearest voxel can otherwise seal an oblique capillary or put a
        // region tag on the wrong side of its wall. Deeper hits use the
        // volume as before. Preview motion deliberately stays on the grid.
        if(fine&&sample&&planeT<near){
          const label=sample(ox+ex*planeT,oy+ey*planeT,oz+ez*planeT)
          m=label&255
          if(m===5)m=type==='blood'?6:0
          if(m){
            exact=label>>8
            index=(x|0)+nx*(y|0)+plane*(z|0)
          }else{
            t-=step;x-=advanceX;y-=advanceY;z-=advanceZ
          }
        }
        while(!m&&t>far){
          index=(x|0)+nx*(y|0)+plane*(z|0)
          m=material[index]
          if(m)break
          const jump=leap[offset+(x>>2)+bx*(y>>2)+bs*(z>>2)]===2?skip:1
          t-=step*jump;x-=advanceX*jump;y-=advanceY*jump;z-=advanceZ*jump
        }
        if(!m)continue
        const at=pixel*4,code=grid[index]
        const region=exact>=0?exact:code>>shift
        ids[pixel]=region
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
            let advance=.48/rate
            for(let n=0;n<4;n++){
              const d=densityAt(x,y,z)>110?advance:-advance
              x+=dx*d;y+=dy*d;z+=dz*d
              t+=d;advance*=.5
            }
          }
          if(fine){
            gx=densityAt(x-1,y,z)-densityAt(x+1,y,z)
            gy=densityAt(x,y-1,z)-densityAt(x,y+1,z)
            gz=densityAt(x,y,z-1)-densityAt(x,y,z+1)
          }else{
            gx=density[index-1]-density[index+1]
            gy=density[index-nx]-density[index+nx]
            gz=density[index-plane]-density[index+plane]
          }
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
        const pitchCell=spacing[m]*(type==='blood'&&!open?6:1)
        const f=(px+.234*py-.13*pz+.031*alpha)/pitchCell
        const g=(py+.16*pz-.114*px+.028*beta)/pitchCell
        const l=(pz+.17*px-.19*py+.029*alpha)/pitchCell
        const h1=Math.round(l),h0=Math.round(g+.3*h1)
        const tx=f+.46*h0-.37*h1,ty=g+.3*h1,tz=l
        const wobble=noise(Math.round(tx)+.764*h1,h0+.37*h1)
        const fx=tx-Math.round(tx)+alpha*.32+.411*wobble
        const fy=ty-Math.round(ty)+.27*beta-.358*wobble,fz=tz-h1+.314*alpha+.291*wobble
        const rr=fx*fx+fy*fy+fz*fz
        let cell=clamp(1-rr*3.9)
        let nucleus=onCell?clamp((.078+.03*grain-rr)*14)*(m===4?.91:face?.78:m===9?.57:.33):0
        const palette=m<20&&materials?materials[region*32+m]:undefined
        if(palette&&type!=='blood'){
          nucleus=0
          if(palette[3]){
            const a=noise(px*11+py*6,pz*11-py*8),b=noise(px*39-pz*7,py*31+pz*27)
            const {key,d,r2,spot}=probe(px,py,pz,palette,a,b,(m===2&&type!=='villi')||m===3)
            cell=clamp(1-r2*3.6)
            if(d<1.42&&traitAt(key+851)>.045+.093*noise(px*1.37+3-py*.91,pz*1.19+py*.66)){
              const c=noise(pz*103-py*41,px*99+py*53)
              const grains=noise(px*213+py*126,pz*239-py*173)
              const clumps=noise(px*121+py*83+17,pz*167-py*47+px*26)
              nucleus=nuclearDensity(d,key,spot,c,grains,clumps,m===4,false)*(cap?.93:m===4?.79:face?.65:.46)
            }
          }
        }
        const relief=(cap?.22:onCell?.74:m===6?.68:.12)*Math.sqrt(cell)
        gx+=fx*relief+.11*beta+.043*grain
        gy+=fy*relief+.095*alpha-.046*grain
        gz+=fz*relief-.092*beta+.048*alpha
        const inv=1/Math.sqrt(gx*gx+gy*gy+gz*gz+.0001)
        gx*=inv;gy*=inv;gz*=inv
        const ndl=gx*lx+gy*ly+gz*lz,ndv=clamp(gx*ex+gy*ey+gz*ez)
        let ambient=1,shadow=1
        if(!face){
          const jitter=1+.29*grain
          const length=.23*rate*jitter
          const nx0=x+gx*1.42,ny0=y+gy*1.42,nz0=z+gz*1.42
          shadow-=.38*shade(nx0+lx*length,ny0+ly*length,nz0+lz*length)
          ambient-=.36*shade(nx0+gx*length,ny0+gy*length,nz0+gz*length)
          if(fine){
            shadow-=.26*shade(nx0+lx*length*2.35,ny0+ly*length*2.35,nz0+lz*length*2.35)
            // Four stable taps around the surface. Keep them in view
            // coordinates so fine crevices do not shimmer between turns.
            const ax=nx0+gx*length*.53,ay=ny0+gy*length*.53,az=nz0+gz*length*.53
            const du=length*(.91+.32*grain),dv=length*(.29-.35*grain)
            const hx=rx*du+ux*dv,hy=uy*dv,hz=rz*du+uz*dv
            const vx=ux*du-rx*dv,vy=uy*du,vz=uz*du-rz*dv
            ambient-=.121*(shade(ax+hx,ay+hy,az+hz)+shade(ax-hx,ay-hy,az-hz)+
              shade(ax+vx,ay+vy,az+vz)+shade(ax-vx,ay-vy,az-vz))
          }
        }
        const contact=.41+.59*ambient
        const key=clamp(.32+.68*ndl)*shadow
        const light=contact*(.48+.607*key+.091*(gx*ux+gy*uy+gz*uz))*(.94+py*.041+t*.035)
        const rim=(1-ndv)**2
        const shine=clamp(.553*(ndl+ndv))
        const moist=m===1||m===6||m===7||m===19||m===20
        const gloss=(shine**28*(moist?55:27)*shadow+rim*(moist?51:36))*ambient*(cap?.24:1)
        const fleck=grain*12+veil*29+alpha*31+beta*19+(cell-.3)*(onCell?27:11)
        const fibrous=m===2||m===3||m===11||m===12
        const bend=veil*13+alpha*2.7+pz*4
        const fibre=!fibrous?0:m===3||m===12?
          noise(py*8+pz*13,px*91+pz*37+bend)*(m===12?19:42):
          noise(px*13+pz*17,py*72+px*11+pz*16+bend)*25
        const tint=stain==='PAS'?(m===7||m===11||m===19?1:.32):0
        const base=pigment[m]
        const delta=fleck+fibre
        let r=base[0]+delta*.68-23*tint,green=base[1]+delta-100*tint,blue=base[2]+delta*.87+18*tint
        if(fine){
          // Blend adjacent pigments within the tissue, never with the
          // background. This removes hard colour quantization at a boundary.
          for(let side=0;side<6;side++){
            const offset=side<2?1:side<4?nx:plane
            if(side===0&&x<1||side===1&&x>=nx-1||side===2&&y<1||side===3&&y>=ny-1||
              side===4&&z<1||side===5&&z>=nz-1)continue
            const other=material[index+(side%2?offset:-offset)]
            if(!other)continue
            const d=pigment[other]
            r+=(d[0]-base[0])*.113;green+=(d[1]-base[1])*.113;blue+=(d[2]-base[2])*.113
          }
        }
        // Preview the same material classes as the optical section.
        if(stain==='MT'){
          if(m===2||m===11){r-=130;green-=40;blue+=23}
          else if(m===3||m===1||m===8){green-=45;blue-=58}
        }else if(m===7||m===18){
          if(stain==='AB'||stain==='AB-PAS'){
            r-=stain==='AB'?164:119;green-=stain==='AB'?47:95;blue+=9
          }else if(m===7&&stain==='MC'){r-=28;green-=135;blue-=79}
        }
        if(type==='lung'&&!mask){
          const blood=m===6?.73:.12
          r=.6*r+87-17*blood
          green=.42*green+83-blood*38
          blue=.42*blue+85-blood*33
        }
        if(cap&&palette&&stain==='H&E'){
          r=.29*r+.71*palette[0]+.41*delta
          green=.29*green+.71*palette[1]+.5*delta
          blue=.29*blue+.71*palette[2]+.46*delta
        }
        if(nucleus>0){
          r+=(73-r)*nucleus;green+=(34-green)*nucleus;blue+=(104-blue)*nucleus
        }
        if(colon&&selected!==null){
          if(selected+1===code>>3){r*=.47;green+=65;blue+=55}
          else{r*=.78;green*=.76;blue*=.78}
        }
        if(mark&&Math.abs(px*sx+py*sy+pz*sz-cut.offset)<.84/scale){
          r=82;green=237;blue=220
        }
        pixels[at]=r*light+gloss+20*(1-ambient)+6*rim
        pixels[at+1]=green*light+gloss*.93
        pixels[at+2]=blue*light+gloss*1.09+13*rim+8*(1-ambient)
        pixels[at+3]=255
      }
    }
    return {pixels,ids,scale}
  }
  return Object.assign(render,{prepare})
}
