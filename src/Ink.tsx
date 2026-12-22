import {useLayoutEffect,useRef,useState,type PointerEvent,type RefObject} from 'react'
import {planeBox,readLocal,writeLocal} from './plane'
import {SlidersHorizontal,RotateCw,CircleDot,Download,Lasso,PenLine,Ruler,SquareDashed,Trash2,Undo2,X} from 'lucide-react'
import {measureText,type Measurement,type Point} from './Navigation'

type Kind='pen'|'region'|'count'|'length'|'area'
type Stroke={kind:Kind;points:Point[];color:string}
const tools=[['pen','자유 필기',PenLine],['region','영역 표시',Lasso],['count','세포 수동 계수',CircleDot]] as const
const calibrated=[...tools,['length','표본 길이 측정',Ruler],['area','표본 면적 측정',SquareDashed]] as const
const original={turn:0,brightness:100,contrast:100,saturate:100}
const sliders=[['brightness','밝기'],['contrast','대비'],['saturate','채도']] as const
type Props={storage?:string;scan?:boolean;canvas:RefObject<HTMLCanvasElement|null>;center:Point;span:number;caption:string;credit?:string;mark?:Measurement|null;scale?:number;locked?:boolean}

// Store all marks in specimen space. Drawing or undoing does not trigger
// another tissue render. The optional overlay is absent until first use.
export function Ink({storage,scan,canvas,center,span,caption,credit,mark,scale,locked}:Props){
  const [open,toggle]=useState(false)
  const [active,set]=useState<Kind>()
  const id='patho-slide:ink:v2:'+(storage??caption)
  const [strokes,show]=useState<Stroke[]>(()=>readLocal(id,[]))
  const [failed,warn]=useState(false)
  const [adjust,expand]=useState(false)
  const [display,configure]=useState(()=>readLocal(id+':display',original))
  const filter=display.brightness===100&&display.contrast===100&&display.saturate===100?'none':
    'brightness('+display.brightness+'%) contrast('+display.contrast+'%) saturate('+display.saturate+'%)'
  function update(items:Stroke[]){
    show(items)
    warn(!writeLocal(id,items))
  }
  function apply(next:typeof display){
    configure(next)
    warn(!writeLocal(id+':display',next))
  }
  useLayoutEffect(()=>{
    const el=canvas.current,root=el?.parentElement
    if(!el||!root)return
    root.dataset.turn=String(display.turn)
    el.style.filter=filter
    return ()=>{delete root.dataset.turn;el.style.filter=''}
  },[canvas,filter,display.turn])
  const [color,pick]=useState('#007e79')
  const layer=useRef<HTMLCanvasElement>(null)
  const count=strokes.filter(s=>s.kind==='count').length
  const mode=locked?undefined:active
  function draw(c:CanvasRenderingContext2D,w:number,h:number,ratio:number,items:Stroke[],exporting=false){
    c.setTransform(ratio,0,0,ratio,0,0)
    const x=(p:Point)=>w/2+(p.u-center.u)*w/span
    const y=(p:Point)=>h/2+(p.v-center.v)*w/span
    let index=0
    c.lineJoin=c.lineCap='round'
    c.font='bold 12px sans-serif';c.textAlign='center';c.textBaseline='middle'
    function measure({kind,a,b}:Measurement,color:string){
      c.lineWidth=2.3;c.strokeStyle=color;c.beginPath();c.moveTo(x(a),y(a))
      if(kind==='length')c.lineTo(x(b),y(b))
      else c.rect(x(a),y(a),x(b)-x(a),y(b)-y(a))
      c.stroke()
      const tx=(x(a)+x(b))/2,ty=(y(a)+y(b))/2
      const label=measureText({kind,a,b}),width=c.measureText(label).width+16
      c.fillStyle='#142939';c.fillRect(tx-width/2,ty-12,width,24)
      c.fillStyle='white';c.fillText(label,tx,ty)
    }
    for(const {points,kind,color} of items){
      if(kind==='length'||kind==='area'){
        measure({kind,a:points[0],b:points[points.length-1]},color)
        continue
      }
      const p=points[0]
      c.beginPath()
      if(kind==='count'){
        c.arc(x(p),y(p),10,0,Math.PI*2)
        c.fillStyle=color;c.fill();c.strokeStyle='white';c.lineWidth=1.6;c.stroke()
        c.fillStyle='white';c.fillText(String(++index),x(p),y(p),19)
        continue
      }
      c.moveTo(x(p),y(p))
      for(const a of points)c.lineTo(x(a),y(a))
      if(kind==='region'){c.closePath();c.fillStyle=color+'38';c.fill()}
      c.lineWidth=4;c.strokeStyle='#ffffffaa';c.stroke()
      c.lineWidth=2.3;c.strokeStyle=color;c.stroke()
    }
    if(!exporting)return
    if(mark)measure(mark,'#006860')
    if(scale){
      const bar=scale*w/span
      c.fillStyle='#142939';c.fillRect(10,h-42,bar+28,32)
      c.fillStyle='white';c.fillText(Math.round(scale*100)+' µm',24+bar/2,h-30)
      c.fillRect(24,h-20,bar,2)
    }
  }
  useLayoutEffect(()=>{
    const el=layer.current
    if(!el)return
    function redraw(){
      if(!el)return
      const w=el.clientWidth,h=el.clientHeight,d=Math.min(2,devicePixelRatio)
      el.width=Math.round(w*d);el.height=Math.round(h*d)
      draw(el.getContext('2d')!,w,h,d,strokes)
    }
    const watch=new ResizeObserver(redraw);watch.observe(el);redraw()
    return ()=>watch.disconnect()
  },[strokes,center.u,center.v,span,mode])
  function start(e:PointerEvent<HTMLCanvasElement>){
    if(e.button!==0||!mode||!e.isPrimary)return
    const el=e.currentTarget,b=planeBox(el)
    const point=(p:{clientX:number;clientY:number})=>{
      const [x,y]=b.offsets(b.point(p))
      return {u:center.u+x*span,v:center.v+y*span}
    }
    const stroke={color,kind:mode,points:[point(e)]},next=[...strokes,stroke]
    if(mode==='count'){update(next);return}
    el.setPointerCapture(e.pointerId)
    const c=el.getContext('2d')!,ratio=el.width/b.width
    let frame=0
    el.onpointermove=p=>{
      if(mode==='length'||mode==='area')stroke.points[1]=point(p)
      else {
        const prev=stroke.points[stroke.points.length-1],next=point(p)
        if(Math.hypot(prev.u-next.u,prev.v-next.v)*b.width/span<1)return
        stroke.points.push(next)
      }
      if(!frame)frame=requestAnimationFrame(()=>{
        frame=0;c.resetTransform();c.clearRect(0,0,el.width,el.height)
        draw(c,b.width,b.height,ratio,next)
      })
    }
    el.onlostpointercapture=()=>{
      cancelAnimationFrame(frame)
      el.onpointermove=el.onlostpointercapture=null
      if(stroke.points.length>1)update(next)
    }
  }
  function save(){
    const image=canvas.current
    if(!image||!image.width||!image.clientWidth)return
    const turn=display.turn
    const w=turn%2?image.clientHeight:image.clientWidth,h=turn%2?image.clientWidth:image.clientHeight
    const d=Math.min(3,Math.max(1,760/w,image.width/image.clientWidth))
    const out=document.createElement('canvas')
    out.width=Math.round(w*d);out.height=Math.round((h+(credit?62:42))*d)
    const c=out.getContext('2d')!
    c.fillStyle='#f6f4f1';c.fillRect(0,0,out.width,out.height)
    const slide=document.createElement('canvas')
    slide.width=Math.round(image.clientWidth*d);slide.height=Math.round(image.clientHeight*d)
    const tissue=slide.getContext('2d')!
    tissue.filter=filter
    tissue.drawImage(image,0,0,slide.width,slide.height)
    tissue.filter='none'
    draw(tissue,image.clientWidth,image.clientHeight,d,strokes,true)
    c.setTransform(d,0,0,d,0,0);c.save()
    c.translate(w/2,h/2);c.rotate(turn*Math.PI/2)
    c.drawImage(slide,-image.clientWidth/2,-image.clientHeight/2,image.clientWidth,image.clientHeight)
    c.restore();c.font='bold 12px sans-serif';c.textBaseline='middle'
    c.fillStyle='#142939';c.fillRect(0,h,w,63)
    c.textAlign='left';c.fillStyle='white'
    c.fillText(caption+(count?' · 수동 계수 '+count+'개':''),10,h+12,w-20)
    c.font='11px sans-serif'
    c.fillText('Patho Slide · 교육용 · '+(credit?'사진 발췌 및 주석':'모의 조직 및 주석'),10,h+30,w-20)
    if(credit)c.fillText(credit,10,h+49,w-20)
    out.toBlob(blob=>{
      if(!blob)return
      const a=document.createElement('a')
      a.href=URL.createObjectURL(blob);a.download='Patho-Slide-'+Date.now()+'.png';a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),10000)
    })
  }
  return <>
    {(mode||strokes.length>0)&&<div className="ink-layer"><canvas ref={layer} data-mode={mode} onPointerDown={start}/></div>}
    <div className="ink-tools">
      {open?<>
        {(scan?calibrated:tools).map(([kind,label,Icon])=><button key={kind} aria-label={label} title={label} disabled={locked} aria-pressed={mode===kind} onClick={()=>set(mode===kind?undefined:kind)}><Icon/></button>)}
        <button title="색상 변경" aria-label="필기 색상 변경" onClick={()=>pick(color==='#007e79'?'#bd3438':'#007e79')}><i style={{background:color}}/></button>
        <button disabled={!strokes.length} aria-label="필기 실행 취소" title="실행 취소" onClick={()=>update(strokes.slice(0,-1))}><Undo2/></button>
        <button disabled={!strokes.length} aria-label="필기 모두 지우기" title="모두 지우기" onClick={()=>update([])}><Trash2/></button>
        <button aria-label="PNG 저장" title="관찰 이미지 PNG 저장" onClick={save}><Download/></button>
        <button aria-label="필기 도구 닫기" onClick={()=>{set(undefined);toggle(false)}}><X/></button>
      </>:<><button title="필기 · 영역 · 세포 계수 · PNG 저장" aria-label="필기 및 이미지 저장" onClick={()=>{expand(false);toggle(true)}}><PenLine/></button>
        <button title="회전과 색상" aria-label="회전과 색상" aria-expanded={adjust} onClick={()=>expand(!adjust)}><SlidersHorizontal/></button></>}
      {adjust&&<div className="adjust">
        <button onClick={()=>apply({...display,turn:(display.turn+1)%4})} aria-label="오른쪽으로 90도 회전"><RotateCw/>{display.turn*90}°</button>
        <button onClick={()=>apply(original)}>원본 복원</button>
        {sliders.map(([key,title])=><label key={key}>{title}
          <input type="range" min={key==='saturate'?0:50} max="160" value={display[key]} aria-label={title} onChange={e=>apply({...display,[key]:Number(e.target.value)})}/>
          {display[key]}%</label>)}
      </div>}
      {failed&&<small role="alert">기기 저장 실패</small>}
      {(count>0||mode==='count')&&<output>계수 {count}</output>}
    </div>
  </>
}
