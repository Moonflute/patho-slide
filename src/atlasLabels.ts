// Choose anchor pixels in the actually visible region, never a projected
// centroid in empty space. Prefer wide, continuous patches near each side.
export type Anchor={id:number;x:number;y:number;side:'left'|'right';row:number}
export function anchors(ids:Uint8Array,w:number,h:number,limit=4,focus=0):Anchor[]{
  const step=Math.max(1,Math.floor(Math.min(w,h)/192))
  const best:number[]=[]
  const points:Anchor[]=[]
  const area:number[]=[]
  const radii=[step,3*step,6*step]
  for(let y=step;y<h-step;y+=step)for(let x=step;x<w-step;x+=step){
    const at=y*w+x,id=ids[at]
    if(!id||id>limit)continue
    area[id]=(area[id]??0)+1
    let score=-Math.abs(.5-y/h)*1.6+Math.abs(.5-x/w)*2.6
    for(const distance of radii){
      if(x<distance||x>=w-distance||y<distance||y>=h-distance)break
      const dy=distance*w
      score+=Number(ids[at-distance]===id)+Number(ids[at+distance]===id)+
        Number(ids[at-dy]===id)+Number(ids[at+dy]===id)
    }
    if(score<=(best[id]??-Infinity))continue
    best[id]=score
    points[id]={id,x:x/w,y:y/h,side:x<w/2?'left':'right',row:0}
  }
  const sorted=points.filter(Boolean)
    .sort((a,b)=>a.id===focus?-1:b.id===focus?1:area[b.id]-area[a.id]).slice(0,limit>4?6:4)
    .sort((a,b)=>a.x-b.x)
  if(sorted.length>=2){
    const mid=Math.ceil(sorted.length/2)
    sorted.forEach((p,i)=>p.side=i<mid?'left':'right')
  }
  for(const side of ['left','right']){
    const column=sorted.filter(p=>p.side===side).sort((a,b)=>a.y-b.y)
    column.forEach((p,i)=>p.row=column.length===1?Math.max(.28,Math.min(.72,p.y)):i?.71:.29)
  }
  if(limit>4)for(const side of ['left','right']){
    const column=sorted.filter(p=>p.side===side).sort((a,b)=>a.y-b.y)
    if(column.length>2)column.forEach((p,i)=>p.row=(i+.65)/(column.length+.3))
  }
  return sorted
}
