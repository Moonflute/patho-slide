import {useRef,useState} from 'react'
import {ArrowDown,BookOpenText,ChevronLeft,ChevronRight,ExternalLink,X} from 'lucide-react'
import {PixelExample,ScoreExample} from './DigitalExamples'
import {FocusLab,TileLab,FilterLab,PoolLab,ValidationLab} from './Mechanisms'
import './digital.css'
import {loadView} from '../loadView'
import {labs,sections} from '../digital/guide'

const Workbench=loadView(()=>import('../digital/Workbench'),<p role="status">실습을 여는 중…</p>)
const Reader=loadView(()=>import('../digital/book/Reader'),<p role="status">이론 교재를 여는 중…</p>)

// The same hand-drawn outline identifies the specimen through the diagrams.
// No image, coordinates or scores are read from the slide viewer.
function Tissue(){
  return <g stroke="#9c537c" strokeWidth=".85" strokeLinejoin="round">
    <path fill="#edb4c4" d="M7 13Q8 2 20 6L32 1Q43 1 53 8L62 5Q72 3 77 14L93 18Q99 34 88 39L75 35 72 46Q69 53 51 49L45 42Q38 49 25 42L22 33 12 35Q0 29 7 13Z"/>
    <path fill="#ca7097" d="M14 14Q24 8 35 8L43 17 39 25 24 24 21 30 12 25ZM55 13Q69 5 73 18L82 23 81 33 64 29 55 36 47 32 53 23Z"/>
    <path fill="none" stroke="#ffe5ea" strokeWidth="2" d="M14 33Q26 26 28 31T42 35L47 20 39 6M50 42Q59 45 64 34M79 19L89 31"/>
    {[[21,18],[33,14],[31,31],[53,42],[61,20],[72,25],[84,30]].map(([x,y])=>
      <ellipse key={x} cx={x} cy={y} rx="4" ry="2.8" fill="#fff3f0" stroke="#83416d" transform={'rotate('+(x-55)+' '+x+' '+y+')'}/>)}
  </g>
}
function Grid({strong=false}:{strong?:boolean}){
  return <path d="M0 0H100V50H0Z M0 12.5H100M0 25H100M0 37.5H100M12.5 0V50M25 0V50M37.5 0V50M50 0V50M62.5 0V50M75 0V50M87.5 0V50" stroke={strong?'#607994':'#fff'} fill="none" strokeWidth=".7"/>
}
function Patch(){
  return <g>
    <rect width="52" height="52" fill="#efbecb"/>
    <path d="M0 29C21 18 5 4 31 0M13 52C10 39 41 54 52 21M18 0Q7 11 0 9" fill="none" stroke="#ffe5e3" strokeWidth="4"/>
    <ellipse cx="28" cy="25" rx="14" ry="12" fill="#d689ac" transform="rotate(-34,28,25)"/>
    <ellipse cx="28" cy="25" rx="7" ry="5" fill="#fcebee" transform="rotate(-34,28,25)"/>
    {Array.from({length:15},(_,i)=><ellipse key={i} cx={28+12*Math.sin(i*.419)} cy={25+10*Math.cos(i*.419)} rx="1.2" ry="2.1" fill="#703d72"/>)}
    {[[6,32],[7,15],[13,44],[44,9],[32,4],[38,39],[48,32],[21,45]].map(([x,y])=>
      <ellipse key={x} cx={x} cy={y} rx="1.25" ry="2.3" fill="#7d487e" transform={'rotate('+x*3+' '+x+' '+y+')'}/>)}
  </g>
}
function Arrow({x}:{x:number}){
  return <path d="M0 0H29M24 -5 29 0 24 5" transform={'translate('+x+',43)'} stroke="#667b90" strokeWidth="1.5" fill="none"/>
}
function Diagram({i}:{i:number}){
  return <svg className="dp-art" aria-hidden="true" viewBox="0 0 230 86" fill="none">
    {i===0?<g>
      <rect x="17" y="18" width="155" height="52" rx="1" fill="#f7fcff" stroke="#7b94a8"/>
      <path fill="#cbd8e4" d="M18 19H51V69H18Z"/><path d="M25 27H43M25 32H40M25 37H43" stroke="#7b94a8"/>
      <g transform="translate(58 21) scale(.89)"><Tissue/></g>
      <rect x="100" y="17" width="17" height="54" fill="#3685c6" fillOpacity=".19" stroke="#1b699f"/>
      <path d="M71 11H146M141 7 146 11 141 15" stroke="#365d80"/>
      <path d="M174 25H205V62H174" stroke="#7d93ac" strokeDasharray="3 2"/>
      <g transform="translate(186 35) scale(.33)"><Patch/></g>
    </g>:i===1?<g>
      {[.45,.75,1].map((scale,j)=><g key={j} transform={'translate('+(108-55*scale)+' '+(5+20*j)+') scale('+scale+')'}>
        <g transform="matrix(1 -.062 .48 .55 -9 6)">
          <rect x="-3" y="-3" width="106" height="56" fill="#fff9fb" stroke="#8499ac" strokeWidth="1.4"/>
          <Tissue/>{j===2&&<Grid/>}
        </g>
      </g>)}
      <path d="M195 12V74M190 69 195 74 200 69" stroke="#365d80"/>
      <g fill="#39566d" fontSize="10"><text x="32" y="17">저배율</text><text x="9" y="73">고배율</text></g>
    </g>:i===2?<g>
      <g transform="translate(13 18)"><Tissue/><Grid strong/>
        <rect x="50" y="12.5" width="25" height="25" fill="#fff" fillOpacity=".18" stroke="#125d9e" strokeWidth="2"/>
      </g>
      <path d="M88 30 151 14M88 56 151 72" stroke="#6c8099" strokeDasharray="3 3"/>
      <g transform="translate(155 17)"><Patch/><rect width="52" height="52" stroke="#125d9e" strokeWidth="2"/></g>
    </g>:i===3?<g>
      <g transform="translate(13 18)"><Tissue/><Grid/><rect x="12.5" y="12.5" width="12.5" height="12.5" stroke="#144b76" strokeWidth="1.5"/></g>
      <Arrow x={120}/>
      <g transform="translate(161 16) scale(.44)"><Patch/></g><g transform="translate(188 16) scale(.44)"><Patch/></g>
      <g transform="translate(184 67) rotate(180) scale(.44)"><Patch/></g><rect x="188" y="44" width="23" height="23" fill="#fcf6f6" stroke="#9aa4b5"/>
    </g>:i===4?<g>
      <g transform="translate(19 17)"><Patch/></g><Arrow x={81}/>
      {[0,1,2].map(j=><g transform={'translate('+(120+j*9)+' '+(30-j*8)+')'} key={j}>
        <rect width="29" height="36" fill={['#c0d4e8','#99bbd9','#f9fcff'][j]} stroke="#486b89"/>
        {j===2&&<path d="M5 29 16 25 22 14 11 7 3 14Z" stroke="#27587f" strokeWidth="2"/>}
      </g>)}
      {[.3,.87,.45,.22,1,.71,.54].map((s,k)=><rect key={k} x={180+k*5} width="3" height={41*s} y={64-41*s} fill="#356e9d"/>)}
    </g>:<g>
      <g transform="translate(21 15) scale(1.12)"><Tissue/><Grid/>
        {[[1,1],[2,1],[3,1],[2,2],[5,1],[6,1],[5,2],[6,2],[4,2],[5,3]].map(([x,y],j)=>
          <rect key={j} x={x*12.5} y={y*12.5} width="12" height="12" fill={j<4?'#104fba':j<8?'#df4a17':'#f5ae36'} opacity=".78"/>)}
      </g>
      {['#df4a17','#f5ae36','#b9bdba','#7aabd3','#104fba'].map((c,j)=><rect key={j} x="153" y={19+j*9} width="8" height="9" fill={c}/>)}
      <g fill="#39566d" fontSize="10"><text x="166" y="27">높은 점수</text><text x="166" y="63">낮은 점수</text></g>
    </g>}
  </svg>
}
const groups=[
  ['유리 슬라이드가 화면에 보이기까지',[
    ['스캔','스캐너가 여러 시야를 촬영해 전장 슬라이드 이미지(WSI)를 만듭니다. 먼저 초점이 흐리거나 빠진 조직이 있는지 확인합니다.'],
    ['해상도 피라미드','같은 표본을 여러 해상도로 저장합니다. 저배율에서는 축소본을, 확대하면 세부가 남은 큰 이미지를 씁니다.'],
    ['타일과 시야','큰 이미지를 작은 사각형인 타일로 나눕니다. 뷰어는 현재 배율과 화면 위치에 필요한 타일부터 읽어 옵니다.']
  ]],
  ['AI는 조직 이미지를 어떻게 읽을까?',[
    ['패치 추출','조직이 있는 곳을 골라 일정한 크기로 자릅니다. AI가 입력으로 받는 패치는 뷰어가 읽는 타일과 크기나 위치가 다를 수 있습니다.'],
    ['특징 학습','모델은 핵의 배열이나 샘 모양 같은 특징을 숫자로 표현합니다. 학습할 때는 예측과 정답의 차이가 줄도록 가중치를 조정합니다.'],
    ['점수와 히트맵','패치별 점수를 원래 위치에 색으로 표시하면 히트맵이 됩니다. 슬라이드 전체를 판정할 때는 여러 패치의 정보를 종합합니다.']
  ]]
] as const

const notes=[
  [
    ['표본에서 화면까지 · 스캔과 저장','바코드와 의뢰 정보를 대조하고 저배율 개요 영상에서 조직 범위를 잡습니다. 선을 따라 연속으로 읽거나 여러 시야를 찍은 뒤 겹치는 구조를 정렬해 이어 붙입니다. 조직 검출에서 작은 생검 조각을 놓치면 고해상도 영상에도 남지 않습니다.','WSI는 검체·염색·이미지의 관계와 픽셀 간격, 좌표를 함께 관리해야 합니다. DICOM WSI는 큰 픽셀 행렬을 프레임으로 나누고 각 타일을 원래 위치에 놓는 방법을 규정합니다. 실제 파일은 제조사별 형식과 압축 방식을 쓰기도 합니다.'],
    ['광학 해상도 · MPP · Z 스택','MPP는 조직 위에서 픽셀 하나가 차지하는 길이입니다. 분해능은 빛의 파장과 대물렌즈의 개구수(NA) 등에도 영향을 받습니다. 표시 배율을 높여도 광학계가 구분하지 못한 두 점이 분리되지는 않습니다.','초점 지도는 위치별로 한 높이를 선택할 수 있게 합니다. Z 스택은 같은 위치에서 여러 높이를 촬영합니다. 겹친 세포를 초점별로 볼 수 있지만 같은 해상도와 압축 조건이라면 촬영 시간과 저장량이 늘어납니다.'],
    ['색이 달라 보이는 이유 · 검사실 QC','절편 두께와 염색 시간, 조명, 센서, 압축, 모니터가 색과 핵 경계에 영향을 줍니다. ICC 프로파일은 장치 사이 색 변환을 돕습니다. 염색 정규화는 알고리즘의 입력 분포를 맞추는 전처리이며 별도의 검증이 필요합니다.','스캔을 마친 뒤 조직 면적과 절편 개수, 초점, 타일 이음선, 접힘, 기포, 과다 압축을 확인합니다. 표본 식별 오류나 조직 누락이 의심되면 해석에 앞서 원본과 대응 관계를 다시 확인합니다.']
  ],[
    ['학습과 추론 · 무엇이 바뀌는가','훈련 단계에서는 예측과 정답의 차이를 손실 함수로 계산합니다. 예를 들어 양성 정답의 이진 교차 엔트로피는 −ln(p)입니다. 모델이 양성에 0.9를 부여하면 손실은 약 0.11, 0.1을 부여하면 약 2.30입니다.','역전파는 각 가중치가 손실에 미친 영향을 미분으로 구합니다. 최적화 알고리즘이 가중치를 갱신하고 이 과정을 반복합니다. 추론에서는 학습한 가중치를 고정하고 새 입력을 계산합니다. 판정 기준을 옮겨도 가중치는 바뀌지 않습니다.'],
    ['분류 · 검출 · 분할 · 히트맵','분류는 패치나 슬라이드에 범주 또는 점수를 부여합니다. 검출은 개별 세포처럼 위치가 필요한 대상을 점이나 상자로 찾고, 분할은 각 픽셀에 조직 종류를 지정해 경계를 만듭니다.','패치 분류 점수를 좌표에 되돌린 히트맵의 해상도는 패치 크기와 이동 간격에 좌우됩니다. 어텐션 지도는 집계 시의 상대적 가중치를 나타냅니다. 두 지도 모두 세포 경계나 인과적인 판단 근거로 단정하면 안 됩니다.'],
    ['검증 설계 · 데이터 누출과 외부 검증','같은 환자의 연속 절편과 패치를 한 집합에 묶어 훈련·검증·시험 환자가 겹치지 않게 나눕니다. 검증 집합에서 임곗값을 선택한 후 시험 집합은 최종 평가에 사용합니다. 패치 성능과 환자 단위 성능을 구분합니다.','양성 표본에만 특정 펜 표시나 스캐너 특성이 있으면 모델이 엉뚱한 단서를 학습할 수 있습니다. 다른 기관과 기종에서 성능을 재확인하고, 질환 아형·표본 품질별 위음성과 위양성을 원본에서 검토합니다.'],
    ['ROC · 정밀도와 재현율 · 보정','임곗값에 따라 민감도와 위양성률이 어떻게 변하는지 그리면 ROC 곡선입니다. AUROC는 순위 판별력을 요약하지만 운영할 임곗값을 지정해 주지는 않습니다. 양성이 드물 때는 정밀도(PPV)와 재현율(민감도)도 함께 봅니다.','확률 보정은 예측값이 실제 빈도와 맞는지를 봅니다. 예측 확률이 0.7인 환자군에서 실제 양성 비율도 약 70%인지 확인하는 방식입니다. 기관이나 유병률이 바뀌면 다시 평가해야 합니다.']
  ]
]
const experiments=[
  ['스캔·초점','#dm-focus'],['시야 비교','.dp-levels [aria-pressed=true]'],['타일 요청','#dm-tiles'],
  ['합성곱','#dm-filter'],['슬라이드 집계','#dm-pool'],['AI 판정 실습','#dp-cutoff'],['환자 단위 검증','#dm-validation']
]
export default function Digital({home,lab,chapter,go}:{home:()=>void;lab?:string;chapter?:string;go:(path:string)=>void}){
  const index=labs.findIndex(([id])=>id===lab)
  const section=Math.floor(index/4)
  const reading=lab==='theory'
  const dialog=useRef<HTMLDialogElement>(null)
  const [opened,show]=useState(false)
  function consult(){
    if(!dialog.current?.showModal){go('start/digital/theory/'+lab);return}
    show(true)
    dialog.current.showModal()
  }
  const visit=(i:number)=>go('start/digital'+(i<0?'':'/'+labs[i][0]))
  function jump(selector:string){
    const control=document.querySelector<HTMLElement>(selector)
    const pane=control?.closest<HTMLElement>('.sh-scroll')
    const demo=control?.closest('.dp-demo,.dm-lab')
    if(!control||!pane||!demo)return
    // Only move the content pane. Centering every ancestor can displace the fixed header.
    control.focus({preventScroll:true})
    const rect=demo.getBoundingClientRect()
    pane.scrollTop+=rect.top-pane.getBoundingClientRect().top-Math.max(0,(pane.clientHeight-rect.height)/2)
  }
  return <article className="dp-intro" aria-label="디지털병리와 AI 개념 소개">
    <button className="sh-back" onClick={home}><ChevronLeft/>홈</button>
    <div className="dp-title">
      <h1>디지털병리·AI</h1>
      <small>이론 16장 · 기초 7개 · 심화 실습 16개</small>
    </div>
    <nav className="dx-nav" aria-label="디지털병리 이론과 실습">
      <button aria-current={!reading&&index<0?'page':undefined} onClick={()=>visit(-1)}>기초 개념</button>
      <button aria-current={reading?'page':undefined} onClick={()=>go('start/digital/theory')}><BookOpenText/>이론 교재</button>
      {sections.map((name,i)=><button key={name} aria-current={i===section?'page':undefined} onClick={()=>visit(4*i)}>{name}</button>)}
    </nav>
    {reading?<Reader chapter={chapter}/>:index<0?<><div className="dt-start">
      <a href="#start/digital/theory"><BookOpenText/>이론 교재 <span>16장</span></a>
      {['검체와 광학계','조직 영상 정량','AI의 학습 원리','성능과 임상 검증'].map((name,i)=>
        <a key={name} href={'#start/digital/theory/'+labs[i*4][0]}><small>{i+1}부</small>{name}<ChevronRight/></a>)}
    </div>
    <p>아래에서 기초 원리를 직접 조절해 보세요. 심화 실습에서는 설정을 유지한 채 관련 이론을 읽을 수 있습니다.</p>
    <div className="dm-jumps" role="navigation" aria-label="작동 원리 실습">
      {experiments.map(([title,selector])=><button key={title} onClick={()=>jump(selector)}>{title}<ArrowDown/></button>)}
    </div>
    {groups.map(([heading,items],i)=><section key={heading}>
      <h2><span>0{i+1}</span>{heading}</h2>
      <ol>{items.map(([name,text],j)=><li key={name}>
        <Diagram i={i*3+j}/><h3>{name}</h3><p>{text}</p>{j<2&&<ChevronRight aria-hidden="true"/>}
      </li>)}</ol>
      {i===0?<><FocusLab/><PixelExample/><TileLab/></>:<><FilterLab/><PoolLab/><ScoreExample/><ValidationLab/></>}
      <div className="dm-notes">
        {notes[i].map(([title,a,b])=><details key={title}>
          <summary>{title}</summary><p>{a}</p><p>{b}</p>
        </details>)}
      </div>
    </section>)}
    <div className="dp-note">
      <p><b>민감도</b>는 병변이 있는 패치 중 양성으로 판정한 비율이고, <b>특이도</b>는 병변이 없는 패치 중 음성으로 판정한 비율입니다.</p>
      <p><b>히트맵을 읽을 때</b> 높은 점수를 보인 곳은 원본에서 조직 접힘이나 염색 상태를 확인하세요. 이 모식도의 가상 점수 0.70은 환자의 질병 확률 70%를 뜻하지 않습니다.</p>
      <p><b>성능을 검증할 때</b> 같은 환자의 패치가 학습용과 평가용에 섞이지 않게 나눕니다. 염색이나 스캐너가 다른 병원에서도 성능이 유지되는지 확인합니다.</p>
    </div>
    <div className="dp-source">더 읽기
      <a href="https://dicom.nema.org/medical/dicom/current/output/chtml/part03/sect_A.32.8.html" target="_blank" rel="noreferrer">DICOM · WSI<ExternalLink/></a>
      <a href="https://pubmed.ncbi.nlm.nih.gov/34003251/" target="_blank" rel="noreferrer">CAP · WSI 검증 지침<ExternalLink/></a>
      <a href="https://cs231n.github.io/convolutional-networks/" target="_blank" rel="noreferrer">Stanford · 합성곱<ExternalLink/></a>
      <a href="https://proceedings.mlr.press/v80/ilse18a.html" target="_blank" rel="noreferrer">Ilse 등 · 어텐션 기반 MIL<ExternalLink/></a>
      <a href="https://openslide.org/api/python/#openslide.PROPERTY_NAME_MPP_X" target="_blank" rel="noreferrer">OpenSlide · 픽셀 크기<ExternalLink/></a>
      <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC7418463/" target="_blank" rel="noreferrer">Campanella 등 · 슬라이드 단위 학습<ExternalLink/></a>
      <a href="https://developers.google.com/machine-learning/crash-course/classification/thresholding?hl=ko" target="_blank" rel="noreferrer">Google · 임곗값과 혼동 행렬<ExternalLink/></a>
    </div>
    </>:<>
      <nav className="dx-nav dx-sub" aria-label={sections[section]}>
        {labs.map(([id,name],i)=>Math.floor(i/4)===section&&<button key={id} aria-current={i===index?'step':undefined} onClick={()=>visit(i)}>{name}</button>)}
      </nav>
      <Workbench key={index} index={index} visit={visit} consult={consult}/>
      <dialog className="dt-popup" ref={dialog} aria-label="관련 이론" onClose={()=>show(false)}>
        <div className="dt-popbar"><b><BookOpenText/>관련 이론</b>
          <button autoFocus onClick={()=>dialog.current?.close()}>실습으로 돌아가기<X/></button>
        </div>
        {opened&&<div className="dt-reading"><Reader chapter={lab} compact/></div>}
      </dialog>
    </>}
  </article>
}
