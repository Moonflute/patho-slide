import {useEffect,useRef,useState} from 'react'
import type {MeshData} from './sculptGL'
import type {Specimen} from './sculptCatalog'
import type {Outline} from './meshSlice'

type Slice={paths:Outline[];cut:number;axis:number;serial:number}
type Props={mesh:MeshData|null;spec:Specimen;axis:number;cut:number;group:number}
export function MeshSection({mesh,spec,axis,cut,group}:Props){
  const [slice,accept]=useState<Slice>()
  const [zoom,magnify]=useState(1)
  const ref=useRef<HTMLCanvasElement>(null)
  const task=useRef<Worker|null>(null)
  const request=useRef(0)
  useEffect(()=>{
    if(!mesh)return
    const worker=new Worker(new URL('./meshSliceWorker.ts',import.meta.url),{type:'module'})
    task.current=worker
    worker.onmessage=({data}:MessageEvent<Slice>)=>{if(data.serial===request.current)accept(data)}
    worker.postMessage(mesh)
    return ()=>{worker.terminate();task.current=null}
  },[mesh])
  useEffect(()=>{
    const serial=++request.current
    const id=setTimeout(()=>task.current?.postMessage({axis,cut,serial}),45)
    return ()=>clearTimeout(id)
  },[mesh,axis,cut])
  useEffect(()=>{
    if(!slice)return
    const el=ref.current!,ctx=el.getContext('2d')!
    const scale=el.width*.404*zoom
    ctx.setTransform(scale,0,0,scale,el.width/2,el.height/2)
    ctx.fillStyle='#f9f6f6'
    ctx.fillRect(-2,-2,4,4)
    let used=0
    for(const {material,path,closed} of slice.paths){
      const [color,id]=spec.materials[material]
      if(group&&id!==group)continue
      used++
      ctx.beginPath()
      ctx.moveTo(path[0],path[1])
      for(let i=2;i<path.length;i+=2)ctx.lineTo(path[i],path[i+1])
      if(closed){
        ctx.closePath()
        ctx.fillStyle='#'+color+'c9'
        ctx.fill()
      }
      ctx.strokeStyle=closed?'#54284491':'#'+color
      ctx.lineWidth=(closed?1.5:3)/scale
      ctx.stroke()
    }
    el.dataset.paths=String(used)
    el.dataset.plane=slice.axis+'/'+slice.cut
  },[spec,slice,zoom,group])
  const empty=slice&&!slice.paths.some(p=>!group||spec.materials[p.material][1]===group)
  const ready=slice&&slice.axis===axis&&slice.cut===cut
  return <aside className="micro-photo mesh-cut">
    <div><strong>같은 위치의 단면</strong><span>{['X','Y','Z'][axis]} · {Math.round(50*(cut+1))}%</span>
      <button onClick={()=>magnify(zoom===1?1.6:1)}>{zoom===1?'확대':'맞춤'}</button></div>
    <div className="micro-field">
      <canvas width={960} height={960} ref={ref} aria-label="정밀 모형 절단 윤곽" style={{opacity:ready?1:.44}}/>
      {(!ready||empty)&&<span>{!ready?'단면 계산 중…':'이 위치에 교차하는 구조가 없습니다.'}</span>}
    </div>
    <p>절단축을 따라 본 구조색 도식입니다. 열린 표면은 선으로 표시합니다.</p>
  </aside>
}
