import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {Crosshair,Link2,MousePointer2} from 'lucide-react'
import {alignment,structures,type Pdb} from './structures'
import {bar,markPair} from './marks'
import {Details,SiteList,Zoom,type ModeLink} from './Controls'
import {colors,fetchModel,identify,localScene,measure,type Model,type Scope,type RenderStyle,type SiteScene} from './model'
import {framing} from './camera'
import {surface,type Surface} from './surface'

type Props={id:Pdb;site:number;open:ModeLink;linked:boolean}
type Marks={names:boolean;picked:number[]}
const groups:Record<Scope,string>={pair:'선택 잔기',near:'주변 4.2 Å',shell:'주변 6.5 Å'}
const styles:Record<RenderStyle,string>={ball:'구와 막대',stick:'막대',space:'공간 채움'}

function atomText(m:Model,id:number){
  const p=m.atoms[id]
  const suffix=(p[9]?' · 대체 '+p[9]:'')+(p[8]!==100?' · 점유율 '+p[8]+'%':'')
  return identify(m,id)+' · #'+p[0]+suffix
}
function Measurements({scene,picked,choose}:{scene:SiteScene;picked:number[];choose:(v:number[])=>void}){
  const model=scene.model
  const [x,y]=picked.length?picked:scene.pair
  const caption=y===undefined?'두 번째 원자 선택':measure(model,[x,y]).toFixed(2)+' Å'
  return <section className="ma-measure">
    <strong><Crosshair/>{picked.length?'직접 측정':'기준 원자쌍'}<output aria-live="polite">{caption}</output></strong>
    {[x,y].map((v,index)=><label key={index}>
      <span>{index+1}</span>
      <select aria-label={'측정 원자 '+(index+1)} value={v??''} title={v!==undefined?atomText(model,v):''} onChange={e=>{
        const id=Number(e.target.value)
        choose(index===1?[x,id]:y===undefined?[id]:[id,y])
      }}>
        <option value="" disabled>원자 선택</option>
        {scene.balls.map(({id})=><option key={id} value={id} disabled={id===(index===0?y:x)}>{identify(model,id)}</option>)}
      </select>
    </label>)}
    {picked.length>0?<button onClick={()=>choose([])}>기준 쌍으로 복원</button>:<small>원자 두 개를 누르거나 목록에서 선택해 거리를 잴 수 있습니다.</small>}
  </section>
}
function Legend({scene}:{scene:SiteScene}){
  const types=new Set(scene.balls.map(b=>scene.model.atoms[b.id][2]))
  return <div className="ma-legend">
    {Object.entries(colors).filter(([k])=>types.has(k)).map(([k,v])=><span key={k}>
      <i style={{backgroundColor:'#'+v.toString(16)}}/>{k==='C'?'C':k[0]+k.slice(1).toLowerCase()}
    </span>)}
    <span><i style={{background:'#ffcd83'}}/>C · 상대 분자</span>
    {scene.model.residues.some(r=>r[3]===3)&&<span><i style={{background:'#aab7fd'}}/>C · 제3 성분</span>}
  </div>
}
function panelInfo(id:Pdb){
  const info=structures[id]
  return id+' · '+info.count.toLocaleString('en-US')+'개 원자'+(info.omitted?' · 점유율 0인 '+info.omitted+'개 제외':'')+
    (info.other?' · 대체 위치 '+info.other+'개 제외':'')
}

function LinkedNote({site}:{site:number}){
  return <>
    <strong><Link2/> 회전·이동·확대 동기화</strong>
    <p>{[
      'β 인산과 Lys16은 양쪽에서 가깝습니다. 같은 방향에서 고리와 인산기의 배치를 비교하세요.',
      'Thr35 산소와 Mg²⁺ 사이가 오른쪽에서 좁아집니다. 두 구조의 각도를 같이 돌려 깊이 차이를 확인하세요.',
      'Gly60 질소와 말단 인산 산소를 봅니다. 왼쪽은 β 인산, 오른쪽은 γ 인산이므로 서로 다른 산소입니다.',
    ][site]}</p>
    <small>Switch I·II를 제외한 Cα {alignment.core}개로 정렬했습니다. 겹친 골격의 RMSD는 {alignment.rmse.toFixed(2)} Å입니다.</small>
  </>
}

function fit(scenes:SiteScene[],el:HTMLElement){
  const canvas=el.querySelector('canvas')
  const aspect=canvas&&canvas.clientWidth&&canvas.clientHeight?canvas.clientWidth/canvas.clientHeight:1
  return framing(scenes,aspect)
}
function Inspector({models,site,id,open,linked}:Props&{models:Model[]}){
  const mount=useRef<HTMLDivElement>(null),control=useRef<Surface|null>(null)
  const label=useRef<HTMLOutputElement>(null)
  const [style,selectStyle]=useState<RenderStyle>('ball')
  const [scope,selectScope]=useState<Scope>('near')
  const [zoom,setZoom]=useState(1)
  const [failed,fail]=useState(false)
  const [names,setNames]=useState(true)
  const [picked,setPicked]=useState<number[]>([])
  const marks=useRef<Marks>({names,picked})
  const scenes=useMemo(()=>models.map(m=>localScene(m,site,scope,style,linked&&m.code==='6GOD')),[models,site,scope,style,linked])
  const active=useRef(scenes),page=useRef(site)
  const [first]=scenes
  useLayoutEffect(()=>{
    marks.current={names,picked}
    control.current?.label()
  },[names,picked])
  useEffect(()=>{
    const canvases=Array.from(mount.current!.querySelectorAll('canvas'))
    const instance=surface(canvases,active.current,fit(active.current,mount.current!),{
      zoom:setZoom,failure:()=>fail(true),
      overlay(ctx,cam,i,_,layer){
        const scene=layer as SiteScene
        const {picked,names}=marks.current
        markPair(ctx,cam,scene,picked.length&&!linked?picked:scene.pair,names,!linked&&!!picked.length)
        bar(ctx,cam.w,cam.h,cam.scale)
        canvases[i].dataset.atoms=String(scene.balls.length)
        canvases[i].dataset.pair=scene.pair.join(',')
      },
      hover:(i,n)=>{
        if(!label.current)return
        const scene=active.current[i]
        label.current.textContent=n<0?'':(linked?scene.model.code+' · ':'')+atomText(scene.model,n)
      },
      pick:linked?undefined:(_,n)=>{
        if(n<0)return
        setPicked(old=>old.length===1&&old[0]!==n?[old[0],n]:[n])
      },
    })
    control.current=instance
    return ()=>{instance.dispose();control.current=null}
  },[models,linked])
  useEffect(()=>{
    if(scenes===active.current)return
    const reframe=page.current!==site
    page.current=site
    active.current=scenes
    if(label.current)label.current.textContent=''
    control.current?.scene(scenes,false,reframe?fit(scenes,mount.current!):undefined)
    if(reframe||picked.some(id=>!first.balls.some(p=>p.id===id)))setPicked([])
  },[scenes,site,first,picked])

  return <>
    <div className={'ma-grid'+(linked?' ma-linked':'')}>
      <div className="ma-left">
        <div className={'ma-views'+(linked?' ma-two':'')} ref={mount}>
          {models.map((m,i)=><div key={m.code} className="rb-stage">
            <canvas data-id={m.code} tabIndex={0} aria-label={m.code+' 원자 모형 · 방향키로 회전'}/>
            <div className="ma-corner">{linked?i?'6GOD · GppNHp':'4OBE · GDP':m.code+' · '+first.balls.length+'개 원자'}</div>
          </div>)}
          <Zoom factor={zoom} zoom={n=>control.current?.zoom(n)} reset={()=>{setPicked([]);control.current?.reset()}}/>
          <output ref={label} className="ma-tip"/>
        </div>
        <div className="ma-config">
          <select value={style} aria-label="원자 표현" onChange={e=>selectStyle(e.target.value as RenderStyle)}>
            {Object.entries(styles).map(([k,v])=><option key={k} value={k}>{v}</option>)}
          </select>
          <select value={scope} aria-label="표시 범위" onChange={e=>selectScope(e.target.value as Scope)}>
            {Object.entries(groups).map(([k,v])=><option key={k} value={k}>{v}</option>)}
          </select>
          <label><input type="checkbox" checked={names} onChange={e=>setNames(e.target.checked)}/>원자명</label>
          <small><MousePointer2/>회전 · Shift 이동</small>
        </div>
        {failed&&<p role="alert">원자 그리기에 실패했습니다. 전체 구조 탭에서 원문을 열어 보세요.</p>}
        <Legend scene={first}/>
      </div>
      <SiteList id={id} linked={linked} selected={site} choose={i=>{
        if(i===site){control.current?.reset();setPicked([])}
        else open(linked?'compare':'atoms',i)
      }}>
        {linked?<LinkedNote site={site}/>:<>
          <Measurements scene={first} picked={picked} choose={setPicked}/>
          <Details id={id} site={site}/>
        </>}
      </SiteList>
    </div>
    <p className="ma-caption">{linked?'독립된 두 결정 구조입니다. GppNHp는 GTP 유사체이며 중간 반응 단계는 표시하지 않습니다. ':
      '두 원자의 중심 사이 공간 거리를 잽니다. 점선은 결합이나 결합 세기를 의미하지 않습니다. ' }
      숫자의 소수 자릿수와 실험 정밀도는 다릅니다.</p>
    <details className="ma-method"><summary>좌표 선택과 측정 기준</summary>
      {models.map(m=><p key={m.code}>{panelInfo(m.code)} · 해상도 {structures[m.code].resolution.toFixed(2)} Å</p>)}
      <p>결정에서 선택한 사슬, 리간드와 일부 금속의 비수소 원자입니다. 물은 생략했습니다. 대체 위치는 점유율이 최대인 한 곳을 택하며 동점에서는 파일 순서를 따릅니다.</p>
      <p>기준 쌍이 속한 잔기 전체와 두 원자 중 하나에서 선택한 거리 이내에 있는 원자를 표시합니다. 잘린 원자의 연결 방향을 보이기 위해 범위 밖의 바로 이웃한 원자도 덧붙입니다. 연결선은 PDB 연결 정보와 고분자의 근접 거리로 단순화했습니다. 공간 채움은 표시용 근사 반지름입니다.</p>
    </details>
  </>
}

export default function Atoms(props:Props){
  const {id,linked}=props
  const [models,set]=useState<Model[]>()
  const [failed,fail]=useState(false)
  const [retry,reload]=useState(0)
  useEffect(()=>{
    const controller=new AbortController()
    const list:Pdb[]=linked?['4OBE','6GOD']:[id]
    Promise.all(list.map(code=>fetchModel(code,controller.signal)))
      .then(rows=>{if(!controller.signal.aborted)set(rows)})
      .catch(()=>{if(!controller.signal.aborted)fail(true)})
    return ()=>controller.abort()
  },[id,linked,retry])
  if(failed)return <div className="ma-wait" role="alert">원자 좌표를 읽을 수 없습니다.
    <button onClick={()=>{fail(false);reload(n=>n+1)}}>다시 읽기</button></div>
  if(!models)return <div className="ma-wait" role="status">원자 좌표 읽는 중…</div>
  return <Inspector {...props} models={models}/>
}
