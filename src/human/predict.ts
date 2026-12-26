// Lossless residual stream from scripts/human/predict.py. Predecessors
// are flat offsets, including at row boundaries. The first prefix is raw.
// Streaming allows the worker to overlap reconstruction with the download.
export function restoreGrid(data:Uint8Array,width:number,height:number,start:number,end:number){
  const plane=width*height,corner=plane+width+1
  let i=Math.max(start,corner)
  if(i>=end)return
  let left=data[i-1]
  for(;i<end;i++){
    const top=i-width,back=i-plane,edge=back-width
    const near=left+data[top]+data[back]
    const diagonal=data[top-1]+data[back-1]+data[edge]
    left=(data[i]+((10*near-5*diagonal+data[edge-1]+8)>>4))&255
    data[i]=left
  }
}
