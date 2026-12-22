import {D,H,W,clamp,cryptAxis,glands,lumenRadius,profile,type Specimen} from './anatomy.ts'
import {primary,type TopicCode} from './atlasCatalog.ts'
import {volumeName} from './volumeView.ts'
import {field} from './microanatomy.ts'
import {noise} from './slide.ts'

export type Source={topic:TopicCode;altered:boolean}|{specimen:Specimen}
export const bakedName=(src:Source)=>'specimen' in src||primary.some(([id])=>src.topic===id)?volumeName(src):null
export const sampleRate=(source:Source)=>'topic' in source&&source.topic==='HEM-02'?36:24
export const dimensions=(rate:number)=>[W,H,D].map(extent=>Math.round(2*extent*rate))

// The high five bits of a colon sample identify a selectable crypt. The
// remaining bits distinguish lumen, basal cells, mucin, vessels and muscle.
export const colonMaterials=[0,1,2,3,6,7,9,11]
function colonField(specimen:Specimen){
  const axes=glands.map(g=>cryptAxis(g,0,specimen))
  let level=Infinity
  const near:number[]=[]
  return (x:number,y:number,z:number)=>{
    if(level!==y){
      const shape=profile(specimen,y)
      near.length=0
      for(const g of glands){
        const a=axes[g.id]=cryptAxis(g,y,specimen,shape)
        if(Math.abs(z-a.z)<a.rz*1.1)near.push(g.id)
      }
      level=y
    }
    const drift=noise(x*3+y,z*3-y*.6),grain=noise(z*15+x*2,y*16+x*10)
    if(y< -1.465+drift*.08)return 3
    let d=1.15,which=-1,dx=0,dz=0
    for(const id of near){
      const a=axes[id]
      const w=(z-a.z)/a.rz,u=(x-a.x)/a.rx+a.shear*w
      const t=Math.max(0,(glands[id].bottom-y)/a.ry)
      const r=u*u+w*w+t*t
      if(r<d){which=id;d=r;dx=u;dz=w}
    }
    const r=Math.sqrt(d)+.048*drift+.035*grain
    if(y>H-.133+.095*drift+.094*grain-.135*clamp((.72-r)*2))return 0
    if(which>=0&&r<.98){
      const a=axes[which],theta=Math.atan2(dz,dx)
      const lumen=lumenRadius(y,theta,glands[which].phase,a.folds,a.dilation,a.bore+.066*drift)
      const t=(r-lumen)/(1-lumen)
      if(t<0)return 0
      const mucus=noise(theta*4.7+which*5,y*12.8+which)
      return (which+1)*8+(t>.72?6:t<.63&&mucus>(specimen==='adenoma'?.33:-.11)?5:1)
    }
    if(y>1.32+.15*drift || y< -1.36+.12*drift)return 2
    const u=x+.13*Math.sin(y*3+z*4)+.092*drift
    const w=z+.11*Math.sin(y*4-x*3)+.052*grain
    return (u-Math.round(u))**2+(w-Math.floor(w)-.5)**2<.005?4:0
  }
}

// Organ samples retain both the slide region (including empty lumina)
// and its material. Never threshold a stained RGB image to obtain geometry.
// The smear is only a few µm thick. At the default camera sample a
// central 83 × 67 µm field at six times the ordinary spatial resolution.
export function sampleVolume(src:Source,rate:number,detail=true){
  const smear='topic' in src&&src.topic==='HEM-02'
  const magnification=smear&&detail?6:1
  const [nx,ny,nz]=dimensions(rate)
  const grid=new Uint8Array(nx*ny*nz)
  const sample='specimen' in src?colonField(src.specimen):field(src.topic,src.altered)
  const organ='topic' in src
  let k=0
  for(let iz=0;iz<nz;iz++)for(let iy=0;iy<ny;iy++){
    const y=(iy+.5)*2*H/ny-H,z=(iz+.5)*2*D/nz-D
    if(smear&&Math.abs(y)>.09*magnification){k+=nx;continue}
    for(let ix=0;ix<nx;ix++){
      const code=sample(((ix+.5)*2*W/nx-W)/magnification,y/magnification,z/magnification)
      grid[k++]=organ?((code>>8)<<5)|(code&31):code
    }
  }
  return {grid,rate}
}
export type Volume=ReturnType<typeof sampleVolume> & {visible?:Uint8Array}
