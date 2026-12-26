// Procedural finishing for *illustrated* gross sections. This worker never
// receives, edits, or decodes clinical volumes, slides or segmentation maps.
const n=256
let seed=1845978
function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296
}

// Periodic value noise. The signed contrast is stored as warm or dark
// transparent pigment, so that the part's assigned colour stays legible.
function field(size:number){
  const a=Float32Array.from({length:size*size},()=>random()-.5),wrap=size-1
  const k=size/n
  const out=new Float32Array(n*n)
  for(let y=0,i=0;y<n;y++){
    const row=y*k|0,t=y*k-row,dy=t*t*(3-2*t),j=row*size,h=((row+1)&wrap)*size
    for(let x=0;x<n;x++,i++){
      const col=x*k|0,b=x*k-col,dx=b*b*(3-2*b),next=(col+1)&wrap
      out[i]=(1-dy)*((1-dx)*a[j+col]+dx*a[j+next])+dy*((1-dx)*a[h+col]+dx*a[h+next])
    }
  }
  return out
}
function boundaries(cells:number,warp:Float32Array){
  const u=Float32Array.from({length:cells*cells*2},()=>.07+.86*random())
  const out=new Float32Array(n*n)
  for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i++){
    const a=x*cells/n+.4*warp[i],b=y*cells/n+.35*warp[(i+21832)&65535]
    let low=5,second=5
    for(let v=Math.floor(b)-1;v<=Math.floor(b)+1;v++)for(let t=Math.floor(a)-1;t<=Math.floor(a)+1;t++){
      const j=2*(((v+cells)%cells)*cells+(t+cells)%cells)
      const dx=t+u[j]-a,dy=v+u[j+1]-b
      const d=dx*dx+dy*dy
      if(d<low){second=low;low=d}
      else if(d<second)second=d
    }
    const s=Math.sqrt(second)-Math.sqrt(low)
    out[i]=Math.max(0,1-s*8)-.19
  }
  return out
}
const haze=field(8),cloud=field(16),patch=field(32),soft=field(64),detail=field(128),grain=field(256)
const coarse=boundaries(15,patch),fine=boundaries(46,soft)
function tile(sample:(i:number)=>number){
  const data=new Uint8ClampedArray(n*n*4)
  for(let i=0,j=0;i<n*n;i++,j+=4){
    const f=sample(i),light=f>0
    data[j]=light?255:49
    data[j+1]=light?238:9
    data[j+2]=light?209:16
    data[j+3]=Math.min(125,Math.abs(f)*(light?226:273))
  }
  return data
}
const tissue=(i:number)=>.15*haze[i]+.14*cloud[i]+.12*patch[i]+.16*soft[i]+.17*detail[i]+.29*grain[i]
const result={
  tissue:tile(tissue),
  muscle:tile(i=>.6*tissue(i)+.34*detail[i]+.26*grain[i]),
  sponge:tile(i=>.77*tissue(i)+.2*patch[i]+.18*soft[i]+.25*fine[i]-.18*Math.max(0,grain[i]-.22)),
  lobular:tile(i=>.81*tissue(i)+.31*coarse[i]+.127*fine[i]),
  mineral:tile(i=>.9*tissue(i)-.3*fine[i]+.19*detail[i])
}
self.postMessage(result,{transfer:Object.values(result).map(p=>p.buffer)})
export {}
