// The example uses square pixels and a fixed 256 × 256 input at three sampling levels.
export const patchPixels=256
export const pixelSizes=[.25,.50,1] as const

// These are illustrative patch scores, not predictions or patient-level measurements.
// Keep the tiny focus and the fold in opposite rows so a cutoff alone can't separate them.
export const smallFocus=.35
export const fold=.70
const reference=[
  {label:'병변 있음',lesion:true,scores:[.95,.85,.65,.50,smallFocus]},
  {label:'병변 없음',lesion:false,scores:[fold,.40,.25,.15,.05]}
]

export function classifyPatches(cutoff:number){
  return reference.map(({label,lesion,scores})=>{
    const patches=scores.map(score=>({score,positive:score>=cutoff}))
    const correct=patches.filter(p=>p.positive===lesion).length
    return {label,lesion,patches,correct,errors:patches.length-correct,rate:Math.round(100*correct/patches.length)}
  })
}

// A virtual RGB slide, with no compression, padding, metadata or extra planes.
// The diagram below shows a local strip of tiles from a much larger image.
export function tileWindow(level:number,offset:number){
  const factor=2**level,mpp=.25*factor,tile=256
  const width=65536/factor,height=32768/factor
  const first=Math.floor(offset/tile),last=Math.ceil((offset+768)/tile)-1
  const count=(last-first+1)*2
  const reused=Math.max(0,Math.min(2,last)-first+1)*2
  return {mpp,width,height,first,last,count,reused,bytes:width*height*3,field:768*mpp}
}

// A scalar, synthetic stain-intensity field. A CNN layer conventionally
// uses cross-correlation, with no kernel reversal. Stride 1, no padding.
export const intensities=[
  0,0,1,1,0,
  0,1,3,3,1,
  0,1,4,4,1,
  0,0,2,3,1,
  0,0,0,1,0
]
export const kernels=[
  {name:'세로 경계',values:[-1,0,1,-2,0,2,-1,0,1]},
  {name:'가로 경계',values:[-1,-2,-1,0,0,0,1,2,1]},
  {name:'중심 강조',values:[0,-1,0,-1,4,-1,0,-1,0]}
]
export function convolve(filter:number){
  return Array.from({length:9},(_,output)=>{
    const start=Math.floor(output/3)*5+output%3
    const indices=Array.from({length:9},(_,i)=>start+Math.floor(i/3)*5+i%3)
    const products=indices.map((id,i)=>intensities[id]*kernels[filter].values[i])
    const sum=products.reduce((a,b)=>a+b,0)
    return {indices,products,sum,activation:Math.max(0,sum)}
  })
}

// A one-dimensional illustration of attention pooling. Each feature value
// and each attention logit is fixed for the demonstration.
export const areas=[
  ['정상샘',.08,0],['기질',.12,.1],['염증',.33,.4],
  ['작은 병변',.84,1.8],['조직 접힘',.96,2.4],['정상샘',.09,0]
] as const
export function pool(excludeFold:boolean){
  const exp=areas.map(([, ,z],i)=>excludeFold&&i===4?0:Math.exp(z))
  const weights=exp.map(v=>v/exp.reduce((a,b)=>a+b,0))
  const score=weights.reduce((total,w,i)=>total+w*areas[i][1],0)
  const eligible=areas.filter((_,i)=>exp[i]>0).map(a=>a[1])
  return {weights,score,mean:eligible.reduce((a,b)=>a+b,0)/eligible.length,max:Math.max(...eligible)}
}

// Patient-level example, intentionally independent of the 10 patch scores.
export function predictiveValues(percent:number){
  const disease=percent*100,controls=10000-disease
  const tp=Math.round(.90*disease),fp=Math.round(.05*controls)
  return {tp,fp,fn:disease-tp,tn:controls-fp,ppv:100*tp/(tp+fp)}
}
