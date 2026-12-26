// The meshes use half the longest physical dimension as one model unit.
// Choose a 1–2–5 interval without tying the bar to the backing-store DPR.
export function ruler(pxPerMM:number,max=66){
  const limit=max/pxPerMM
  if(!Number.isFinite(limit)||limit<=0)return {width:0,label:''}
  const power=10**Math.floor(Math.log10(limit))
  const mm=(limit>=5*power?5:limit>=2*power?2:1)*power
  const label=mm>=1?mm+' mm':mm>=.001?Math.round(mm*1000)+' μm':Math.round(mm*1e6)+' nm'
  return {width:pxPerMM*mm,label}
}
