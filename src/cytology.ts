import {clamp,random} from './anatomy.ts'

// One repeatable population in block space. Both the surface shader and
// the optical section probe these sites. Distances are in 100 µm units.
// The sites represent simulated cells, not measured segmentations.
const rng=random(214369)
const sites=Float32Array.from({length:65536},rng)
export const traitAt=(k:number)=>sites[k&65535]
const axisX=new Float32Array(4096),axisY=new Float32Array(4096),axisZ=new Float32Array(4096)
for(let i=0;i<4096;i++){
  const y=2*rng()-1,r=Math.sqrt(1-y*y),a=rng()*Math.PI*2
  axisX[i]=r*Math.cos(a);axisY[i]=y;axisZ[i]=r*Math.sin(a)
}

// A scratch probe per rasterizer avoids allocating objects for every
// ellipsoid test. Stagger adjacent layers, then test across a layer boundary
// too. A nucleus grazed near its pole gives a small cross-section.
export function cellProbe(){
  const hit={key:0,r2:0,d:0,body:0,spot:0}
  function sample(x:number,y:number,z:number,p:number[],a:number,b:number,fibre:boolean,atypical=false){
    const pitch=p[3],stretch=fibre?1.48:1
    const s=(x+.193*y-.222*z+.046*a+.009*b)/(pitch*stretch)
    const t=(y-.17*x+.319*z+.038*b-.021*a)*stretch/pitch
    const u=(z+.216*x-.302*y+.024*a-.012*b)*1.19/pitch
    const k=Math.round(u),du=u-k
    let d=10,q=0,dist=0,spot=0,body=0
    const width=p[4]*(fibre?1.33:1.19)+(atypical?.055:0)
    const n=Math.abs(du)>.87-width?2:1
    for(let l=0;l<n;l++){
      const layer=l?k+(du>0?1:-1):k
      const v=t+.513*layer,j=Math.round(v)
      const h=s+.47*j-.37*layer,i=Math.round(h)
      const key=i+j*197+layer*11863
      const dx=h-i-.31*(traitAt(key)-.5)
      const dy=v-j-.34*(traitAt(key+113)-.5)
      const dz=u-layer-.29*(traitAt(key+31)-.5)
      const rr=dx*dx+dy*dy+dz*dz
      const ix=key&4095
      const proj=fibre?dx:dx*axisX[ix]+dy*axisY[ix]+dz*axisZ[ix]
      const elong=fibre?1.23:p[5]*(.83+.33*traitAt(key+21))
      const radius=width*(.82+.36*traitAt(key+865)+(atypical?.41*(traitAt(key+71)-.5):0))
      const offset=(.71*traitAt(key+822)-.355)*radius
      const r=(rr*elong+proj*proj*(1/(elong*elong)-elong))/(radius*radius)
      if(r<d){
        d=r;q=key;dist=rr;body=radius
        spot=(rr+offset*(offset-2*proj))/(radius*radius)
      }
    }
    hit.key=q;hit.r2=dist;hit.d=d;hit.body=body;hit.spot=spot
    return hit
  }
  return sample
}

// Density is sampled in specimen space too. Use three different projection
// axes so a longitudinal cut cannot collapse all the grain into stripes.
export function nuclearDensity(d:number,key:number,spot:number,c:number,grain:number,
  clumps:number,small:boolean,atypical:boolean){
  const r=d+.27*c+.12*grain
  if(r>=1.23)return 0
  const rim=clamp((r-.52)*2.45)
  const nucleolus=!small&&spot<.043&&traitAt(key+88)>(atypical?.18:.55)
  const chromatin=clamp((c*.81+grain*.46+clumps-.12)*2.72)
  const uptake=.41+.33*traitAt(key+87)+.19*rim+.35*chromatin+.24*clumps+.17*grain
  return clamp(1.23-r,0,.28)*3.57*clamp(uptake+(small?.21:atypical?.11:0)+(nucleolus?.41:0))
}

// Blood smear, with one shared centre and radial profile for each disk.
// The centre of a biconcave erythrocyte is thinner than its rim.
// Regional warp and row offsets break the regular spacing of a lattice.
export function smearSite(x:number,z:number){
  const v=z*9.96+.25*Math.sin(8*x+5*z)+.09*Math.cos(17*x-2*z)
  const row=Math.round(v)
  const u=x*9.78+.46*row+.21*Math.sin(7*z-3*x)+.072*Math.sin(16*z+7*x)
  const col=Math.round(u),key=col+311*row
  const rx=u-col+.278*(traitAt(key+39)-.5),rz=v-row+.292*(traitAt(key+47)-.5)
  const stretch=.909+.19*traitAt(key+75)
  const rr=rx*rx*stretch+rz*rz/stretch+.114*rx*rz
  return {rx,rz,rr,key}
}
