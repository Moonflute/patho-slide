import {useEffect,useMemo,useRef,useState} from 'react'
import {ArrowUpRight,Box,ChevronLeft,ChevronRight,Crosshair,Eye,EyeOff,Focus,GraduationCap,Layers,Minus,Pause,Play,Plus,RotateCcw,Scan,Slice,Tags} from 'lucide-react'
import {AnatomyView,initial,type CameraRef} from './AnatomyView'
import {cellFields,cellField} from './cellLinks'
import {bounded,context,decodeField,defaultTone,gridFor,labels,lookup,modelFor,pixelsFor,plane,pointFor,type Axis,type Field,type Images,type Point,type Structure} from './em'
import {Embedded,ImagePlane} from './EMImage'
import './em.css'

// The browser's streaming inflater yields directly into a single bounded array.
// Abort the previous download when switching a field or closing this window.
function useField(g:Field){
  const [source,set]=useState<Images>()
  const [fail,error]=useState(false),[version,reload]=useState(0)
  const [progress,update]=useState(0)
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    async function open(){
      error(false);update(0)
      const res=await fetch('./specimens/'+g.key+'.vol',{signal})
      if(!res.ok||!res.body)throw Error()
      const size=g.axes[0]*g.axes[1]*g.axes[2]*2
      const bytes=new Uint8Array(size)
      const stream=res.body.pipeThrough(new DecompressionStream('deflate')).getReader()
      let offset=0,last=0
      for(;;){
        const {done,value}=await stream.read()
        if(signal.aborted)return
        if(done)break
        bytes.set(value,offset)
        offset+=value.length
        if(offset/size-last>.08){last=offset/size;update(last)}
      }
      if(offset!==size)throw Error()
      set(decodeField(g,bytes.buffer))
    }
    open().catch(()=>{if(!signal.aborted)error(true)})
    return ()=>controller.abort()
  },[g,version])
  return {source,fail,progress,retry:()=>reload(n=>n+1)}
}
const codes=['X','Y','Z']
type Props={embedded?:string;id:string;start?:string;go:(s:string)=>void;link:(s:string)=>void}
export default function EMDesk({id,start,go,link,embedded:lesson}:Props){
  const [key,title,topic,sample]=cellField(id)
  const g=gridFor(key)
  const model=useMemo(()=>modelFor(g),[g]),table=useMemo(()=>lookup(g),[g])
  const {source,fail,progress,retry}=useField(g)
  const camera=useRef<CameraRef>(null)
  const first=model.parts.find(p=>p.code===start)?.index??0
  const [choice,select]=useState(first),[hidden,hide]=useState<number[]>([])
  const [focus,solo]=useState(false),[names,show]=useState(true),[marker,cross]=useState(!!first)
  const [axis,setAxis]=useState<Axis>(2)
  const [point,setPoint]=useState<Point>(()=>pointFor(g,first))
  const [tone,change]=useState(()=>defaultTone(g))
  const [tint,shade]=useState(first?65:0)
  const [cutting,clip]=useState(false),[reverse,flip]=useState(false),[embedded,embed]=useState(false)
  const [mobile,setMobile]=useState<'em'|'3d'|'notes'>('em')
  const [useMesh,loadMesh]=useState(()=>!matchMedia('(max-width:760px)').matches)
  useEffect(()=>{
    if(useMesh)return
    const mq=matchMedia('(max-width:760px)')
    const read=()=>{if(!mq.matches||mobile==='3d')loadMesh(true)}
    read();mq.addEventListener('change',read)
    return ()=>mq.removeEventListener('change',read)
  },[useMesh,mobile])
  const [running,play]=useState(false)
  const [quiz,exam]=useState(0),[answer,reply]=useState(0)
  const cut=useMemo(()=>plane(g,axis,point),[g,axis,point])
  const {current,count}=cut
  const code=choice?g.units[choice-1] as Structure:undefined
  const [what,where,why]=context[key]
  const visible=useMemo(()=>!hidden.length&&(!focus||!choice)?table:
    table.map(id=>hidden.includes(id)||focus&&choice&&choice!==id?0:id),[hidden,focus,choice,table])
  const section=useMemo(()=>{
    if(!source)return
    const pixels=pixelsFor(source,cut,visible,model.parts.map(p=>p.color),tone,tint,choice)
    const el=document.createElement('canvas')
    el.width=cut.w;el.height=cut.h
    el.getContext('2d')!.putImageData(new ImageData(pixels,cut.w,cut.h),0,0)
    return el
  },[source,visible,cut,model,tone,tint,choice])
  const planeDepth=cutting?cut.depth:0
  const flags=useMemo(()=>({...initial,choice,hidden,focus,names:names&&!quiz,
    clip:cutting,plane:{axis,depth:planeDepth,angle:0,reverse}}),[choice,hidden,focus,names,cutting,axis,planeDepth,reverse,quiz])
  const strip=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const list=strip.current,button=list?.querySelector<HTMLButtonElement>('[aria-current=true]')
    if(list&&button)list.scrollLeft=button.offsetLeft-(list.clientWidth-button.clientWidth)/2
  },[])
  function depth(i:number){
    setPoint(old=>{
      const p:Point=[...old]
      p[2-axis]=bounded(i,count)
      return p
    })
  }
  useEffect(()=>{
    if(!running)return
    const tick=window.setInterval(()=>{
      if(document.hidden)return
      setPoint(old=>{
        const p:Point=[...old]
        p[2-axis]=(p[2-axis]+1)%count
        return p
      })
    },cutting?145:95)
    return ()=>clearInterval(tick)
  },[running,axis,count,cutting])
  function choose(i:number,snap=false){
    play(false)
    if(quiz&&!answer){if(i)reply(i);return}
    if(quiz){exam(0);reply(0)}
    if(!i){select(0);solo(false);return}
    select(i)
    if(hidden.includes(i))hide(old=>old.filter(n=>n!==i))
    if(snap){
      setPoint(pointFor(g,i))
      cross(true)
      shade(old=>old||60)
    }
  }
  function toggle(i:number){
    if(i===choice){select(0);solo(false)}
    hide(h=>h.includes(i)?h.filter(n=>n!==i):[...h,i])
  }
  function reset(){
    play(false);hide([]);exam(0);reply(0);show(true);cross(false)
    select(0);solo(false);clip(false);embed(false);flip(false);camera.current?.home()
    setAxis(2);setPoint(pointFor(g,0));change(defaultTone(g));shade(0)
  }
  function test(){
    const order=model.parts.filter(p=>p.index!==quiz)
    const n=order[Math.floor(Math.random()*order.length)].index
    play(false);hide([]);select(n);setPoint(pointFor(g,n));cross(true);shade(65)
    clip(false);embed(false);solo(false);reply(0);exam(n)
    setAxis(2);camera.current?.home()
    if(mobile==='notes')setMobile('em')
  }
  function face(which:Axis,back:boolean,frontal=false){
    const offset=frontal?0:-.57
    const yaw=[Math.PI/2,0,0][which]+offset+(back&&which!==1?Math.PI:0)
    camera.current?.look(yaw,which===1?(back?-1:1)*(frontal?Math.PI/2:.91):frontal?0:.38)
  }
  function shift(n:number){play(false);depth(current+n)}
  function toggleAxis(n:Axis){
    play(false);setAxis(n)
    // Keep X/Z increasing to the right and Y/-Z increasing down on the
    // default frontal view, matching the untouched 2D acquisition.
    const back=n!==2
    flip(back)
    if(cutting)face(n,back)
  }
  return <div className={'em-desk em-mode-'+mobile}>
    {!lesson&&<div className="em-series" ref={strip} aria-label="세포주 전자현미경 구역">
      {cellFields.map(([slug,label,,line])=><button key={slug} aria-current={slug===key} onClick={()=>link('cell/'+slug)}>
        <img src={'./specimens/em-'+slug+'.webp'} alt="" loading="lazy"/>
        <span>{label}<small>{line}　FIB-SEM {slug.padStart(2,'0')}</small></span>
      </button>)}
    </div>}
    <div className="em-tabs">
      <button aria-pressed={mobile==='em'} onClick={()=>setMobile('em')}>단면<span>·3D</span></button>
      <button aria-pressed={mobile==='3d'} onClick={()=>setMobile('3d')}>3D</button>
      <button aria-pressed={mobile==='notes'} onClick={()=>setMobile('notes')}>{quiz?'정답 선택':'구조·해설'}</button>
    </div>
    <div className="em-body">
      <div className="em-left">
        <div className="ha-head"><b><Scan/>FIB-SEM</b><span>{sample} · {g.ds} · {g.step[2]} × {g.step[1]} × {g.step[0]} nm</span></div>
        <div className="em-tools">
          {codes.map((s,i)=><button key={s} aria-label={s+'축 단면'} aria-pressed={axis===i} onClick={()=>toggleAxis(i as Axis)}>{s}</button>)}
          <i/><button title="이전 단면" onClick={()=>shift(-1)} disabled={!current}><ChevronLeft/></button>
          <button title={running?'연속 보기 일시정지':'연속 보기'} aria-pressed={running} onClick={()=>play(!running)} disabled={!source}>{running?<Pause/>:<Play/>}</button>
          <button title="다음 단면" onClick={()=>shift(1)} disabled={current===count-1}><ChevronRight/></button>
          <output>{current+1} / {count}</output>
          <button title="표시와 위치 모두 초기화" className="em-push" onClick={reset}><RotateCcw/>초기화</button>
        </div>
        {section&&source?<ImagePlane key={axis} g={g} cut={cut} source={source} el={section} table={table} exam={!!quiz&&!answer}
          overlay={tint} pick={(p,i)=>{if(quiz&&!answer)return;setPoint(p);cross(true);choose(i)}} move={shift}
          mark={marker} toggle={()=>cross(!marker)}/>:<div className="em-loading">
          {fail?<button onClick={retry}>영상 다시 읽기</button>:<><progress max={1} value={progress}/>연속 단면 읽는 중　{(g.bytes/1e6).toFixed(1)} MB</>}
        </div>}
        <div className="em-settings">
          <label>{codes[axis]} 위치<input type="range" min={0} max={count-1} value={current} aria-label="단면 위치"
            onChange={e=>{play(false);depth(+e.target.value)}}/><output>{(current*g.step[2-axis]).toFixed(1)} nm</output></label>
          <label>주석<input type="range" min={0} max={100} value={tint} aria-label="주석 불투명도" onChange={e=>shade(+e.target.value)}/>
            <button aria-pressed={!!tint} onClick={()=>shade(tint?0:55)}>{tint?tint+'% · 끄기':'주석 켜기'}</button></label>
          <div><label>중심<input aria-label="명암 중심" type="range" min={0} max={255} step=".5" value={tone.level} onChange={e=>change({...tone,level:+e.target.value})}/></label>
            <label>폭<input aria-label="명암 폭" type="range" min={4} max={255} value={tone.width} onChange={e=>change({...tone,width:+e.target.value})}/></label>
            <button title="명암 초기화" onClick={()=>change(defaultTone(g))}><RotateCcw/></button></div>
        </div>
      </div>
      <div className="em-center">
        <div className="ha-head"><b><Box/>3D 재구성</b><span>{title} · 체적 일부</span></div>
        <div className="em-tools">
          <button aria-pressed={cutting} onClick={()=>{clip(!cutting);if(!cutting)face(axis,reverse)}}><Slice/>절단</button>
          <button title="단면과 같은 위치에 현미경 영상 삽입" aria-pressed={embedded&&cutting} onClick={()=>{
            if(!embedded||!cutting){clip(true);embed(true);face(axis,reverse)}
            else embed(false)
          }}><Layers/>단면 삽입</button>
          <button title="절단 방향 반전" disabled={!cutting} onClick={()=>{flip(!reverse);face(axis,!reverse)}}>반전</button>
          <button title="구조명 표시" aria-pressed={names&&!quiz} disabled={!!quiz} onClick={()=>show(!names)}><Tags/>이름</button>
          <button title="3D 방향 초기화" className="em-push" onClick={()=>camera.current?.home()}><RotateCcw/></button>
        </div>
        <div className="ha-viewport">
          {useMesh&&<AnatomyView ref={camera} model={model} flags={flags} onPick={n=>{if(!quiz||answer)choose(n,n>0)}} cap={cutting&&embedded&&section&&source?
              <Embedded g={g} table={visible} source={source} cut={cut} el={section} flip={reverse} mark={marker} onPoint={p=>{
                if(quiz&&!answer)return
                choose(table[source.ids[(p[0]*g.axes[1]+p[1])*g.axes[2]+p[2]]])
                setPoint(p);cross(true)
              }}/>:undefined}/>}
          <div className="em-float">
            <button title="3D 축소" onClick={()=>camera.current?.zoom(.8)}><Minus/></button>
            <button title="3D 확대" onClick={()=>camera.current?.zoom(1.25)}><Plus/></button>
            <button title="단면을 정면으로" onClick={()=>face(axis,reverse,true)}><Crosshair/></button>
          </div>
        </div>
        <div className="em-info">
          <b>{quiz&&!answer?'강조한 구조를 찾으세요':code?labels[code][0]:'전체 구조'}</b>
          <span>드래그 회전 · 휠 확대 · Shift 이동</span>
        </div>
        <div className="em-settings">
          <div>
            <button aria-pressed={focus} disabled={!choice} onClick={()=>solo(!focus)}><Focus/>선택 단독 표시</button>
            <button onClick={()=>{solo(false);hide([]);if(!quiz)select(0)}}>모두 표시</button>
            <button className="em-push" onClick={()=>{if(quiz){exam(0);reply(0)}else test()}}><GraduationCap/>{quiz?'복습 종료':'구조 맞히기'}</button>
          </div>
          <p>{focus||hidden.length?'숨긴 구조는 3D 표면과 색 주석에서 제외합니다. 원본 흑백 영상에는 모든 구조가 남습니다.':cutting?'전자현미경 단면과 같은 위치에서 자릅니다. 단면을 보려면 절단된 면 쪽에서 보세요.':'원본 주석에서 추출한 표면입니다. 색은 구조 구별용이며 편평한 외곽은 촬영 영역의 경계입니다.'}</p>
        </div>
      </div>
      <div className="em-side">
        <div className="ha-head"><b><Layers/>구조 {model.parts.length}</b><span>{quiz?'이름을 고르세요':'이름을 눌러 이동'}</span></div>
        <div className="em-scroll">
          {!!quiz&&<div className="em-question">
            <b>{!answer?'강조한 구조의 이름은 무엇일까요?':quiz===answer?'맞았습니다.':labels[g.units[quiz-1]][0]+'입니다.'}</b>
            {!answer?<p>3D의 금색 구조와 단면의 표시를 함께 보세요.</p>:
              <button onClick={test}>다음 문제<ChevronRight/></button>}
            <button onClick={()=>{exam(0);reply(0)}}>종료</button>
          </div>}
          <div className="em-parts">{model.parts.map(({ko,label,index:i,color})=>
            <div key={i} data-active={(!quiz||!!answer)&&i===choice} data-muted={hidden.includes(i)||focus&&choice!==i}>
              <button title={label} aria-label={ko} aria-pressed={(!quiz||!!answer)&&i===choice} onClick={()=>choose(i,true)}>
                <i style={{background:quiz&&!answer?'#a5aabd':'#'+color}}/><span>{ko}<small>{label}</small></span>
              </button>
              <button disabled={focus||!!quiz||!hidden.includes(i)&&hidden.length===model.parts.length-1} title={ko+(hidden.includes(i)?' 표시':' 숨기기')} onClick={()=>toggle(i)}>{hidden.includes(i)?<EyeOff/>:<Eye/>}</button>
            </div>)}
          </div>
          {(!quiz||!!answer)&&<div className="em-notes">
            <h3>{code?labels[code][0]:what}</h3>
            <p>{code?labels[code][3]:where}</p>
            <h3>광학현미경과 연결</h3><p>{why}</p>
            <button onClick={()=>go('diagram/'+(code==='lyso'?'C-07':topic))}>{lesson?'도식 나란히 비교':(code==='lyso'?'C-07':topic)+'　관련 실습'}<ChevronRight/></button>
            <button onClick={()=>link('barrier')}>생쥐 사구체 · FIB-SEM<ChevronRight/></button>
            <a href={'./specimens/em.html#'+g.key} target="_blank" rel="noreferrer">원자료 및 가공 내역<ArrowUpRight/></a>
          </div>}
        </div>
      </div>
    </div>
  </div>
}
