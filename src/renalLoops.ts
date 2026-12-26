import {clamp,random} from './anatomy.ts'

// An illustrative glomerular tuft, in the model's 100 µm coordinates.
// Capillary loops fan out from a common vascular pole. Their centrelines
// are fixed in space, including when the microscope plane is tilted.
type Point={x:number;y:number;z:number}
type Segment=Point&{dx:number;dy:number;dz:number;inv:number;width:number}
const side=22,step=side/2
const bin=(n:number)=>clamp(Math.floor((1+n)*step),0,side-1)
const flat=(x:number,y:number,z:number)=>x+side*(y+side*z)
let bins:Segment[][]|undefined

function build(){
  const index:Segment[][]=Array.from({length:side**3},()=>[])
  const rand=random(41089)
  function connect(a:Point,b:Point,r:number){
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
    const s={...a,dx,dy,dz,inv:1/(dx*dx+dy*dy+dz*dz),width:1/(r*r)}
    const margin=r*1.56
    const lo=(v:number,w:number)=>bin(Math.min(v,w)-margin)
    const hi=(v:number,w:number)=>bin(Math.max(v,w)+margin)
    for(let iz=lo(a.z,b.z);iz<=hi(a.z,b.z);iz++)
      for(let iy=lo(a.y,b.y);iy<=hi(a.y,b.y);iy++)
        for(let ix=lo(a.x,b.x);ix<=hi(a.x,b.x);ix++)index[flat(ix,iy,iz)].push(s)
  }
  const pole={x:.65,y:.04,z:-.037}
  for(let i=0;i<16;i++){
    const d=(i+.55)/8-1,s=Math.sqrt(1-d*d),phi=i*2.39996+.2*rand()
    const a=Math.cos(phi),b=Math.sin(phi)
    const root={x:.114+.18*d,y:.28*s*a+.11*(rand()-.5),z:.27*s*b+.12*(rand()-.5)}
    connect(pole,root,.04+rand()*.017)
    for(let arm=0;arm<4;arm++){
      const base=arm*Math.PI/2+rand()*.85
      const radius=.045+.017*rand(),reach=.518+.242*rand()
      const bend=.124+.116*rand(),twist=rand()*3.4-1.7
      let prev=root
      for(let j=1;j<=18;j++){
        const t=j/18,k=Math.sin(Math.PI*t),phase=base+twist*k+.33*Math.sin(t*8)
        const len=reach*k
        const lateral=bend*k+.066*Math.sin(t*2*Math.PI)
        const sweep=.174*Math.sin(Math.PI*2*t)+.023*Math.sin(t*15.7)
        const u=lateral*Math.cos(phase)-sweep*Math.sin(phase)
        const v=lateral*Math.sin(phase)+sweep*Math.cos(phase)+.043*Math.sin(t*5*Math.PI)
        const x=root.x*(1-k)+len*d-s*u
        const y=root.y*(1-k)+len*s*a+d*a*u-b*v
        const z=root.z*(1-k)+len*s*b+d*b*u+a*v
        const next={x,y,z}
        connect(prev,next,radius*(.9+.15*k))
        prev=next
      }
    }
  }
  return index
}

// Grid bins avoid searching every local branch for every stain sample.
export function loopRadius(x:number,y:number,z:number){
  bins??=build()
  const near=bins[flat(bin(x),bin(y),bin(z))]
  let best=2.3
  for(let i=0;i<near.length;i++){
    const line=near[i]
    const u=x-line.x,v=y-line.y,w=z-line.z
    const t=clamp((line.dx*u+line.dy*v+line.dz*w)*line.inv)
    const a=u-t*line.dx,b=v-t*line.dy,c=w-t*line.dz
    const d=(a*a+b*b+c*c)*line.width
    if(d<best)best=d
  }
  return Math.sqrt(best)
}
