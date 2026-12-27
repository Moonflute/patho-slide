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
