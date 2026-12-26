import {useMemo,useRef,type CSSProperties} from 'react'
import {ChevronRight,Columns2,ExternalLink,LocateFixed,Maximize2,Minus,Plus,RotateCw,Scan,SquareArrowOutUpRight} from 'lucide-react'
import {scaleBar} from '../studio/optics'
import {windowTiles} from '../atlasIndex'
import {screenPoint,start,type View,type Point} from '../clinical/photoView'
import {usePhoto} from '../clinical/usePhoto'
import {aim,slidePoint,slidePath} from './geometry'
import {clinicalPhoto,imageInfo} from './media'
import {observations,isReference,type FieldId} from './observations'
type Props={
  id:FieldId;options:FieldId[];slot:0|1;selected:boolean;choose:()=>void;alone:boolean
  select:(key:FieldId)=>void;onSize:()=>void;hidden:boolean;examples:boolean;view:View;update:(v:View)=>void
  notesHidden?:boolean;selectExample:()=>void;mark?:Point;place?:(p:Point)=>void;go:(code:string)=>void
}
export default function Field({id,options,slot,selected,choose,alone,select,onSize,hidden,examples,view,update,mark,place,go,selectExample,notesHidden}:Props){
  const obs=observations[id],isSlide=isReference(id)
  const [w,h]=isSlide?[1000,600]:imageInfo[id]
  const {area,pose,size,state,events,x,y,scale,version,publish,retry,zoom,change,turnRight,focus}=usePhoto(w,h,view,update,choose,place)
  const prefix=(slot?'B':'A')+'창',number=options.indexOf(id)
  const label=hidden?'시야 '+(number+1):obs.title
  // The select list is fixed while the camera moves.
  const items=useMemo(()=>options.map((k,i)=><option key={k} value={k}>{hidden?'시야 '+(i+1):observations[k].title}</option>),[options,hidden])
  const example=aim(id)
  const spot=screenPoint(pose,size,w,h,example)
  const pin=mark&&screenPoint(pose,size,w,h,mark)
  const shown=examples&&!hidden
  const radius=example.r*Math.min(w,h)*scale
  const onScreen=(p:Point)=>p.x>=0&&p.y>=0&&p.x<=size.w&&p.y<=size.h
  const tiles=useMemo(()=>obs.wsi?windowTiles(obs.wsi[0],obs.wsi[2],obs.wsi[1]):[],[id])
  const loaded=useRef(new Set<string>())
  const credentials=isReference(id)?null:imageInfo[id]
  const url=credentials?'./specimens/cases.html#'+id:'./sources.html#slide-'+obs.wsi![0]
  const credit=credentials?credentials[3]+' 외 · '+credentials[4]:'전장 출처'
  function open(){
    const p=slidePoint(id,mark??pose)
    if(!p||!obs.wsi)return
    const width=document.querySelector('.ps-pane.current .ps-field')?.clientWidth||Math.max(290,innerWidth-(innerWidth>800?285:0))
    go(slidePath(p.scan,p,obs.wsi[2]/pose.zoom,width))
  }
  const transform:CSSProperties={width:w,height:h,transform:'translate('+x+'px,'+y+'px) rotate('+pose.turn*90+'deg) scale('+scale+')'}
  const canMark=!!place&&state==='ready'
  const ruler=obs.wsi&&scaleBar(obs.wsi[2]/(w*scale),size.w)
  return <section className="as-pane dx-pane" data-active={selected} data-item={id} aria-label={prefix+' '+label} onPointerDownCapture={choose} onFocusCapture={choose}>
    <div className="as-bar">
      <b>{slot?'B':'A'}</b>
      <select aria-label={prefix+' 시야 선택'} value={id} onChange={e=>select(e.target.value as FieldId)}>
        {items}
      </select>
      <button title={prefix+' 다음 시야'} onClick={()=>select(options[(number+1)%options.length])}><ChevronRight/></button>
      <button title={alone?'두 창으로 복귀':prefix+'만 크게 보기'} onClick={onSize}>{alone?<Columns2/>:<Maximize2/>}</button>
    </div>
    <div ref={area} className="as-field dx-field" data-state={state} data-mark={canMark}
      style={{touchAction:pose.zoom<=1?'pan-y':'none'}} role="group" tabIndex={0} {...events}
      aria-label={prefix+' '+label+' · 방향키 이동, +와 − 확대 축소, R 회전, 0 맞춤'+(canMark?', Enter로 중앙 표시':'')}>
      {isReference(id)?<div key={version} className="dx-tiles" style={transform}>
        {tiles.map(t=><img key={t.src} {...t} draggable="false" alt="" onLoad={()=>{
          loaded.current.add(t.src)
          if(loaded.current.size===tiles.length)publish('ready')
        }} onError={()=>publish('error')}/>)}
      </div>:<img key={version} width={w} height={h} draggable="false" style={transform} alt={label} src={clinicalPhoto(id)}
        onLoad={e=>publish(e.currentTarget.naturalWidth===w&&e.currentTarget.naturalHeight===h?'ready':'error')} onError={()=>publish('error')}/>}
      {state==='ready'&&<>
        {shown&&onScreen(spot)&&<i className="dx-example" aria-hidden style={{left:spot.x,top:spot.y,width:radius*2,height:radius*2}}/>}
        {pin&&onScreen(pin)&&<i className="dx-pin" aria-hidden style={{left:pin.x,top:pin.y}}/>}
        {canMark&&<i className="dx-cursor" aria-hidden/>}
        {ruler&&<span className="dx-scale" style={{width:ruler.pixels}}>{ruler.label}</span>}
      </>}
      {state==='loading'&&<span role="status">사진 불러오는 중…</span>}
      {state==='error'&&<button onPointerDown={e=>e.stopPropagation()} onClick={()=>{loaded.current.clear();publish('loading');retry(v=>v+1)}}>사진 다시 불러오기</button>}
    </div>
    <div className="as-bar as-tools">
      {!hidden?<a href={url} target="_blank" rel="noreferrer" title={prefix+' 자료 출처 · '+obs.stain+' · '+credit}><span className="dx-dye">{obs.stain}</span><span>{credit}</span><ExternalLink/></a>:<span className="dx-blind">명칭 가림</span>}
      {!hidden&&obs.wsi&&<button title={prefix+' 위치에서 전장 열기'} onClick={open}><SquareArrowOutUpRight/></button>}
      <button title={prefix+' 축소'} disabled={pose.zoom<=1} onClick={()=>zoom(1/1.4)}><Minus/></button>
      <output title="맞춤 기준 상대 확대율">{pose.zoom===1?'맞춤':pose.zoom.toFixed(1)+'×'}</output>
      <button title={prefix+' 확대'} disabled={pose.zoom>=10} onClick={()=>zoom(1.4)}><Plus/></button>
      <button title={prefix+' 오른쪽 90° 회전'} onClick={turnRight}><RotateCw/></button>
      <button title={prefix+' 원위치'} onClick={()=>change(start)}><Scan/></button>
    </div>
    {!hidden&&!notesHidden&&<div className="dx-hint">
      <button title={prefix+' 예시 중심으로 확대'} onClick={()=>{
        selectExample()
        focus(example.x,example.y,Math.max(2,Math.min(5,.425/example.r)))
        area.current?.scrollIntoView({block:'nearest'})
      }}><LocateFixed/>{prefix} · {obs.spot[3]}</button>
      <p>{obs.note}</p>
    </div>}
  </section>
}
