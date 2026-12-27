import {useEffect,useLayoutEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react'

export const percent=(n:number)=>Number.isFinite(n)?(100*n).toFixed(1)+'%':'계산 불가'
export function Panel({view,caption,children,read}:{view:ReactNode;caption:string;children:ReactNode;read?:ReactNode}){
  return <div className="dx-panel">
    <figure><div className="dx-stage">{view}</div><figcaption>{caption}</figcaption></figure>
    <div className="dx-controls">{children}</div>
    {read&&<div className="dx-read">{read}</div>}
  </div>
}
export function Range({name,min=0,max=100,step=1,value,set,unit=''}:{
  name:string;min?:number;max?:number;step?:number;value:number;set:(x:number)=>void;unit?:string
}){
  return <label className="dx-range"><span>{name}<b>{value}{unit}</b></span>
    <input type="range" aria-label={name} min={min} max={max} step={step} value={value}
      style={{'--pct':100*(value-min)/(max-min)+'%'} as CSSProperties} onChange={e=>set(+e.target.value)}/></label>
}
export function Pick({name,labels,value,set}:{name:string;labels:readonly string[];value:number;set:(v:number)=>void}){
  return <div className="dx-pick" role="group" aria-label={name}>{labels.map((text,i)=>
    <button key={text} aria-pressed={value===i} onClick={()=>set(i)}>{text}</button>)}</div>
}
export function Check({name,value,set}:{name:string;value:boolean;set:(v:boolean)=>void}){
  return <label className="dx-tick"><input type="checkbox" checked={value} onChange={e=>set(e.target.checked)}/>{name}</label>
}
export function Result({children}:{children:ReactNode}){
  return <div className="dx-result" role="status">{children}</div>
}
export function Table({headers,rows}:{headers:string[];rows:ReactNode[][]}){
  return <table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
    {rows.map((row,i)=><tr key={i}>{row.map((x,j)=><td key={j}>{x}</td>)}</tr>)}
  </tbody></table>
}

export function Canvas({name,w=256,h=w,paint,select}:{name:string;w?:number;h?:number;paint:(c:CanvasRenderingContext2D)=>void;select?:(x:number,y:number)=>void}){
  const canvas=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    const c=canvas.current!.getContext('2d')!
    c.save()
    c.clearRect(0,0,w,h)
    paint(c)
    c.restore()
  },[paint,w,h])
  return <canvas width={w} height={h} ref={canvas} role="img" aria-label={name} data-pick={select?(w===h?'square':'wide'):undefined}
    onClick={select?e=>{
      const r=e.currentTarget.getBoundingClientRect()
      select(Math.min(w-1,Math.floor(w*(e.clientX-r.left)/r.width)),Math.min(h-1,Math.floor(h*(e.clientY-r.top)/r.height)))
    }:undefined}/>
}

// One licensed GTEx detail tile. The full WSI, prediction engines and other
// viewers are not imported. All derived pixels are transient browser data.
export const tile='./wsi/mucosa/detail/6/34.webp'
export const spacing=1.9770481338910002/4
export type Sample={image:HTMLImageElement;rgb:Uint8ClampedArray}
export function Field({children}:{children:(s:Sample)=>ReactNode}){
  const [data,ready]=useState<Sample>()
  const [failed,fail]=useState(false)
  useEffect(()=>{
    let alive=true
    const image=new Image()
    image.src=tile
    image.decode().then(()=>{
      if(!alive)return
      if(image.width!==512||image.height!==512)throw Error('Unexpected tile size')
      const el=document.createElement('canvas')
      el.width=el.height=512
      const c=el.getContext('2d')!
      c.drawImage(image,0,0)
      ready({image,rgb:c.getImageData(0,0,512,512).data})
    }).catch(()=>{if(alive)fail(true)})
    return ()=>{alive=false}
  },[])
  return data?children(data):<p role="status">{failed?'예시 영상을 열 수 없습니다. 새로고침해 주세요.':'횡행결장 점막을 여는 중…'}</p>
}
export function Source(){
  return <a target="_blank" rel="noreferrer" href="./wsi/library.html#mucosa">횡행결장 H&amp;E · GTEx · CC BY 4.0 · 발췌 및 화면 가공 ↗</a>
}
