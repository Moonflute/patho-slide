import {useState} from 'react'
import {ArrowLeft,ChevronLeft,ChevronRight,Columns2,Eye,EyeOff,LocateFixed,Maximize,Minus,Plus,RotateCw,Scan} from 'lucide-react'
import {usePhoto} from '../clinical/usePhoto'
import {screenPoint,start} from '../clinical/photoView'
import {companion,combination,stains,type Stain} from './stains'
import {sizes} from './stainSizes'
import './stains.css'

type Slot=0|1
type PaneProps={
  id:Stain;slot:Slot;single:boolean;blind:boolean;select:(id:Stain)=>void;expand:()=>void
}

function Section({id,slot,single,blind,select,expand}:PaneProps){
  const {name,sites}=companion[id],prefix=slot?'B창':'A창'
  const [w,h]=sizes[id]
  const [view,move]=useState(start)
  const [at,mark]=useState(-1)
  const {area,events,pose,state,publish,version,retry,size,focus,x,y,scale,zoom,change,turnRight}=usePhoto(w,h,view,move,()=>{})
  const spot=sites[at],point=spot&&screenPoint(pose,size,w,h,spot)
  const d=spot&&Math.min(w,h)*scale*2*spot.r
  function visit(i:number){
    mark(i)
    const s=sites[i]
    if(s)focus(s.x,s.y,Math.min(8,.28/s.r))
    else change(start)
  }
  return <section className="td-pane" aria-label={prefix+' '+name} data-stain={id}>
    <div className="gb-sub">
      <b>{slot?'B':'A'}</b>
      <select aria-label={prefix+' 염색 선택'} value={id} onChange={e=>select(e.target.value as Stain)}>
        {stains.map(s=><option key={s} value={s}>{companion[s].name}</option>)}
      </select>
      <div className="gb-gap"/>
      <button title={prefix+' 축소'} disabled={pose.zoom<=1} onClick={()=>zoom(1/1.4)}><Minus/></button>
      <output title="화면 맞춤 대비 확대율">{pose.zoom===1?'맞춤':pose.zoom.toFixed(1)+'×'}</output>
      <button title={prefix+' 확대'} disabled={pose.zoom>=10} onClick={()=>zoom(1.4)}><Plus/></button>
      <button title={prefix+' 오른쪽으로 회전'} onClick={turnRight}><RotateCw/></button>
      <button title={prefix+' 전체 사진 보기'} onClick={()=>visit(-1)}><Scan/></button>
      <button title={single?'두 창으로 복귀':prefix+'만 크게 보기'} onClick={expand}>{single?<Columns2/>:<Maximize/>}</button>
    </div>
    <div ref={area} className="gb-field td-field" role="group" tabIndex={0} data-state={state}
      aria-label={prefix+' '+name+' · 방향키 이동, +와 − 확대 축소, R 회전, 0 맞춤'} {...events}>
      <img key={version} alt={'기증 췌장 코어 · '+name} draggable={false} decoding="async"
        style={{width:w,height:h,transform:'translate('+x+'px,'+y+'px) rotate('+pose.turn*90+'deg) scale('+scale+')'}}
        src={'./specimens/tissue-'+id+'.webp'} onLoad={e=>publish(e.currentTarget.naturalWidth===w&&e.currentTarget.naturalHeight===h?'ready':'error')}
        onError={()=>publish('error')}/>
      {state==='ready'&&point&&<i aria-hidden style={{left:point.x,top:point.y,width:d,height:d}}/>}
      {state==='loading'&&<span className="ha-wait" role="status">절편 읽는 중…</span>}
      {state==='error'&&<button className="gb-retry" onClick={()=>{publish('loading');retry(v=>v+1)}}>염색 사진 다시 받기</button>}
    </div>
    <div className="td-focus">
      <button title={prefix+' 이전 지점'} onClick={()=>visit(at<=0?sites.length-1:at-1)}><ChevronLeft/></button>
      <button onClick={()=>visit(at<0?0:at)} title={prefix+' 관찰점으로 이동'}>
        <LocateFixed/>{spot?blind?(at+1)+'번 지점':spot.title:'관찰 지점 확대'}
      </button>
      <button title={prefix+' 다음 지점'} onClick={()=>visit((at+1)%sites.length)}><ChevronRight/></button>
      <small>{spot?(at+1)+' / ':''}{sites.length}곳</small>
    </div>
    <p>{spot?(blind?spot.question:spot.note):'관찰 지점을 선택하거나 사진을 두 번 눌러 확대하세요.'}</p>
  </section>
}

type Props={start:string;link:(key:string)=>void;close:()=>void}
export default function Companion({start,link,close}:Props){
  const [blind,hide]=useState(false)
  const [active,only]=useState<Slot>()
  const items=combination(start)
  function pick(slot:Slot,id:Stain){
    const peer=slot?0:1
    if(items[peer]===id)items[peer]=items[slot]
    items[slot]=id
    link('tissue/acinus/stains-'+items.join('-'))
  }
  return <div className="gb-work td-photos">
    <header className="gb-head">
      <button onClick={close}><ArrowLeft/>미세 CT</button>
      <h3>췌장 코어 염색</h3><small>H&amp;E · 인슐린 · Ki-67</small>
      <div className="gb-gap"/>
      <button title="관찰 지점의 해설 가리기" aria-pressed={blind} onClick={()=>hide(!blind)}>
        {blind?<Eye/>:<EyeOff/>}{blind?'해설 보기':'해설 가리기'}
      </button>
    </header>
    <div className="td-context">기증 췌장 P_6_10_2 · 같은 코어의 서로 다른 절편입니다. <span>절편마다 조직의 위치와 모양이 달라 두 창이 따로 움직입니다.</span></div>
    <div className="td-panes" data-single={active}>
      {([0,1] as const).map(slot=><Section key={items[slot]} id={items[slot]} slot={slot} blind={blind} single={active===slot}
        select={s=>pick(slot,s)} expand={()=>only(active===slot?undefined:slot)}/>)}
    </div>
  </div>
}
