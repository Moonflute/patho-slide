import {ArrowDown,ChevronLeft,ChevronRight,ExternalLink} from 'lucide-react'
import {PixelExample,ScoreExample} from './DigitalExamples'
import './digital.css'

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

export default function Digital({home}:{home:()=>void}){
  function jump(selector:string){
    const control=document.querySelector<HTMLElement>(selector)
    const pane=control?.closest<HTMLElement>('.sh-scroll')
    const demo=control?.closest('.dp-demo')
    if(!control||!pane||!demo)return
    // Only move the content pane. Centering every ancestor can displace the fixed header.
    control.focus({preventScroll:true})
    const rect=demo.getBoundingClientRect()
    pane.scrollTop+=rect.top-pane.getBoundingClientRect().top-Math.max(0,(pane.clientHeight-rect.height)/2)
  }
  return <article className="dp-intro" aria-label="디지털병리와 AI 개념 소개">
    <button className="sh-back" onClick={home}><ChevronLeft/>학습 시작</button>
    <div className="dp-title">
      <h1>디지털병리·AI</h1>
      <div>
        <button onClick={()=>jump('.dp-levels [aria-pressed=true]')}>시야 비교<ArrowDown/></button>
        <button onClick={()=>jump('#dp-cutoff')}>AI 판정 실습<ArrowDown/></button>
      </div>
    </div>
    <p>픽셀 크기를 바꿔 같은 조직을 비교하고, 판정 기준을 조절해 AI가 놓치는 병변을 찾아보세요.</p>
    {groups.map(([heading,items],i)=><section key={heading}>
      <h2><span>0{i+1}</span>{heading}</h2>
      <ol>{items.map(([name,text],j)=><li key={name}>
        <Diagram i={i*3+j}/><h3>{name}</h3><p>{text}</p>{j<2&&<ChevronRight aria-hidden="true"/>}
      </li>)}</ol>
      {i===0?<PixelExample/>:<ScoreExample/>}
    </section>)}
    <div className="dp-note">
      <p><b>민감도</b>는 병변이 있는 패치 중 양성으로 판정한 비율이고, <b>특이도</b>는 병변이 없는 패치 중 음성으로 판정한 비율입니다.</p>
      <p><b>히트맵을 읽을 때</b> 높은 점수를 보인 곳은 원본에서 조직 접힘이나 염색 상태를 확인하세요. 이 모식도의 가상 점수 0.70은 환자의 질병 확률 70%를 뜻하지 않습니다.</p>
      <p><b>성능을 검증할 때</b> 같은 환자의 패치가 학습용과 평가용에 섞이지 않게 나눕니다. 염색이나 스캐너가 다른 병원에서도 성능이 유지되는지 확인합니다.</p>
    </div>
    <div className="dp-source">더 읽기
      <a href="https://openslide.org/api/python/#openslide.PROPERTY_NAME_MPP_X" target="_blank" rel="noreferrer">OpenSlide · 픽셀 크기<ExternalLink/></a>
      <a href="https://doi.org/10.1038/s41591-019-0508-1" target="_blank" rel="noreferrer">Campanella 등 · 슬라이드 단위 학습<ExternalLink/></a>
      <a href="https://developers.google.com/machine-learning/crash-course/classification/thresholding?hl=ko" target="_blank" rel="noreferrer">Google · 임곗값과 혼동 행렬<ExternalLink/></a>
    </div>
  </article>
}
