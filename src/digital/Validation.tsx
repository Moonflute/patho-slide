import {useMemo,useState} from 'react'
import {Canvas,Check,Panel,Pick,Range,Result,Table,percent,type Sample} from './Desk'
import {cohort,curve,evaluate,interval,patches} from './models'

const patchData=patches.map(([score,,label],i)=>({id:String(i+1),score,label}))
export function ErrorsLab({image}:Sample){
  const [t,gate]=useState(.5),[at,pick]=useState(11),[width,span]=useState(128),[step,stride]=useState(128)
  const {tp,fp,tn,fn}=evaluate(patchData,t)
  const flags=patchData.map(({score,label})=>(Number(score>=t)===label?'T':'F')+(score>=t?'P':'N'))
  const x=at%4*128+64,y=(at>>2)*128+64
  const count=Math.floor((512-width)/step)+1
  const cover=Array.from({length:count*count},(_,i)=>[i%count*step,Math.floor(i/count)*step])
    .filter(([a,b])=>x>=a&&x<a+width&&y>=b&&y<b+width)
  return <Panel caption="실제 조직의 좌표 위에 얹은 가상 정답과 점수입니다. 왼쪽은 16개 고정 위치, 오른쪽은 선택 지점 주변부입니다."
    view={<div><Canvas w={524} h={256} name="오류 위치와 주변부" paint={c=>{
      c.drawImage(image,0,0,256,256)
      for(let i=0;i<16;i++){
        const a=i%4*64,b=(i>>2)*64
        c.fillStyle=flags[i]==='FP'?'#da4409aa':flags[i]==='FN'?'#0067b8aa':'#18233488'
        c.fillRect(a,b,64,64);c.fillStyle='white';c.font='bold 13px sans-serif'
        c.fillText((i+1)+' '+flags[i],a+9,b+36)
      }
      c.strokeStyle='#ffda56';c.lineWidth=3;c.strokeRect(x/2-31,y/2-31,62,62)
      c.save();c.beginPath();c.rect(268,0,256,256);c.clip();c.translate(396-x,128-y)
      c.drawImage(image,0,0)
      for(const [a,b] of cover){c.strokeStyle='#fff';c.lineWidth=1.5;c.strokeRect(a,b,width,width)}
      c.strokeStyle='#ffe449';c.lineWidth=2;c.beginPath();c.arc(x,y,6,0,Math.PI*2);c.stroke();c.restore()
    }}/><small>주황 FP · 파랑 FN · 선택 좌표 ({x}, {y}) px</small></div>}
    read={<p><b>오류의 위치</b>　5번은 작은 병소(0.35), 12번은 접힘(0.70)으로 가정합니다. 5번을 포함하려고 기준을 낮추면 12번도 계속 경보에 들어옵니다. 아래 추출 격자는 선택한 좌표를 덮는 창의 수만 계산합니다. 창이 좁거나 간격이 크면 빈틈이 생깁니다. 고정된 16개 가상 점수는 새로 추론하지 않습니다.</p>}>
    <Range name="경보 기준" min={0} max={1} step={.05} value={t} set={gate}/>
    <div className="dx-grid">{flags.map((flag,i)=><button key={i} aria-pressed={i===at} onClick={()=>pick(i)}>{i+1} {flag}</button>)}</div>
    <Result>{at+1}번 {at===4?'작은 병소':at===11?'접힘':''} · 점수 {patches[at][0].toFixed(2)} · <strong>{flags[at]}</strong><br/>TP {tp} · FP {fp} · FN {fn} · TN {tn}</Result>
    <Range name="추출 폭" min={64} max={192} step={32} value={width} set={span} unit=" px"/>
    <Range name="이동 간격" min={32} max={160} step={32} value={step} set={stride} unit=" px"/>
    <p>창 {count*count}개 중 선택한 좌표를 덮는 창 {cover.length}개</p>
  </Panel>
}

type Pair=[number,number]
function Plot({line,at,axes,dots=false}:{line:Pair[];at?:Pair;axes:string[];dots?:boolean}){
  const px=(v:number)=>40+250*v,py=(v:number)=>265-250*v
  return <svg viewBox="0 0 320 310" role="img" aria-label={axes.join(' 대 ')}>
    {[0,.25,.5,.75,1].map(t=><g key={t} stroke="#50616f">
      <path d={'M40 '+py(t)+'h250M'+px(t)+' 15v250'}/>
      <g fill="white" stroke="none" fontSize="10" textAnchor="middle"><text x={px(t)} y={280}>{t}</text><text x={26} y={py(t)+3}>{t}</text></g>
    </g>)}
    {dots&&<path d="M40 265L290 15" stroke="#ddd" strokeDasharray="5 4"/>}
    <polyline points={line.map(([x,y])=>px(x)+','+py(y)).join(' ')} strokeWidth="2.4" stroke="#8cd1ff" fill="none"/>
    {dots&&line.map(([x,y],i)=><circle key={i} cx={px(x)} cy={py(y)} r="4" fill="#ffbd5d"/>)}
    {at&&Number.isFinite(at[1])&&<circle cx={px(at[0])} cy={py(at[1])} r="6" fill="#ffbb54" stroke="#332621"/>}
    <text fill="white" fontSize="12" textAnchor="middle" x="165" y="301">{axes[0]}</text>
    <text fill="white" fontSize="12" textAnchor="middle" transform="translate(9 139) rotate(-90)">{axes[1]}</text>
  </svg>
}

export function MetricsLab(){
  const [t,gate]=useState(.5),[pr,plot]=useState(0),[site,choose]=useState(0)
  const data=useMemo(()=>cohort(site+1).data,[site])
  const {points,auc,ap}=useMemo(()=>curve(data),[data])
  const result=evaluate(data,t)
  const xy=(v:typeof result):Pair=>pr?[v.recall,v.ppv]:[v.fpr,v.recall]
  return <Panel caption="가상 환자 60명 · 주황 점은 현재 기준입니다. 각 환자에서 점수 한 개만 사용합니다."
    view={<Plot axes={pr?['재현율','정밀도']:['위양성률','민감도']} line={points.map((v,i)=>pr&&!i?[0,1]:xy(v))} at={xy(result)}/>}
    read={<p><b>곡선 읽기</b>　ROC는 민감도와 위양성률을, PR은 정밀도(양성예측도)와 재현율(민감도)을 연결합니다. AUROC는 순위 구별 능력을 요약합니다. AP는 재현율 증가량으로 정밀도를 가중한 평균입니다. 경보가 하나도 없으면 정밀도는 정의되지 않습니다. 실제 평가에서는 개발 자료에서 정한 기준을 고정하고 별도 환자군에서 검증합니다.</p>}>
    <Pick name="환자 집단" value={site} set={choose} labels={['기관 A','기관 B']}/>
    <Pick name="성능 곡선" value={pr} set={plot} labels={['ROC','PR']}/>
    <Range name="환자 점수 기준" min={0} max={1} step={.01} value={t} set={gate}/>
    <Table headers={['기준 판독','경보','경보 없음']} rows={[[ '양성','TP '+result.tp,'FN '+result.fn],['음성','FP '+result.fp,'TN '+result.tn]]}/>
    <Result>민감도 {percent(result.recall)} · 특이도 {percent(result.specificity)}<br/>양성예측도 {percent(result.ppv)} · 재검토 <strong>{result.tp+result.fp}명</strong><br/>AUROC {auc.toFixed(3)} · AP {ap.toFixed(3)}</Result>
  </Panel>
}

export function SplitLab(){
  const [mode,select]=useState(1)
  const sets=useMemo(()=>[0,1,2].map(cohort),[])
  const {overlap,data}=sets[mode]
  const bins=Array.from({length:5},(_,i)=>data.filter(x=>Math.min(4,Math.floor(x.score*5))===i)).filter(b=>b.length)
  const line=bins.map((b):Pair=>[b.reduce((s,v)=>s+v.score,0)/b.length,b.reduce((s,v)=>s+v.label,0)/b.length])
  const v=evaluate(data,.5),ci=interval(v.accuracy,data.length)
  const names=['패치 분리','환자 분리','기관 분리']
  return <Panel caption="가상 환자 · 점선은 이상적인 보정입니다. 각 점은 점수 구간 하나이며 빈 구간은 생략합니다."
    view={<div><Plot line={line} axes={['구간 평균 예측값','관찰된 양성 비율']} dots/><small>점수 구간별 인원　{bins.map(b=>b.length+'명').join(' / ')}</small></div>}
    read={<><p><b>같은 환자의 패치</b>　기관 A의 100명을 학습에 쓰는 7-최근접 이웃 예시입니다. 형태와 환자 특유의 질감을 거리로 비교해 가까운 패치에 큰 가중치를 줍니다. 패치 분리 시 평가 환자 60명의 다른 패치가 학습에 들어갑니다. 환자별 분리는 같은 수의 독립된 학습 환자를 씁니다. 기관 B에는 색 변화에 해당하는 특징 이동을 적용했습니다.</p>
      <p>정확도 구간은 환자 독립을 가정한 Wilson 95% 구간입니다. 누수가 있으면 이 구간으로 편향을 해결할 수 없습니다. 보정 곡선에서 대각선보다 아래라면 예측값이 실제 빈도보다 높습니다.</p></>}>
    <Pick name="분할 단위" labels={names} value={mode} set={select}/>
    <Table headers={['분리 방식','중복 환자','정확도']} rows={sets.map((s,i)=>[names[i],s.overlap+'명',percent(evaluate(s.data,.5).accuracy)])}/>
    <Result>기준 0.50 고정 · 중복 <strong>{overlap}명</strong><br/>위양성 {v.fp}명 · 미탐 {v.fn}명<br/>{mode===0?'학습 자료 중복으로 독립 검증 불가':'정확도 95% 구간 '+ci.map(percent).join(' – ')}</Result>
    <p>학습 환자와 겹치지 않는 경우에도 다른 기관에서 보정과 오분류가 달라지는지 비교하세요.</p>
  </Panel>
}

export function DriftLab(){
  const [month,when]=useState(4),[review,verify]=useState(false),[at,pick]=useState(0)
  const color=[.41,.43,.42,.44,.58,.61,.59,.62],hold=[4,6,5,6,9,12,10,11],fp=[2,3,2,3,4,8,9,7]
  const known=month<4||review
  const names=['평균 광학밀도','보류율','위양성률']
  const values=[color,hold,fp][at]
  return <Panel caption="가상 검사실 8개월 · 5월 스캐너 교체 · 월별 100건의 보류 기록과 별도 음성 대조 100건을 가정합니다."
    view={<svg viewBox="0 0 368 240" role="img" aria-label="월별 품질 변화">
      <rect x="191" y="20" width="164" height="188" fill="#304b60"/>
      <path d="M191 18v190" stroke="#f3bc61" strokeDasharray="5 4"/>
      <text x="197" y="14" fill="#ffca73" fontSize="11">스캐너 교체 후</text>
      {values.map((v,i)=>{
        const h=v/(at===0 ? .8 : 16)*176,visible=i<4||at!==2||review
        return <g key={i} transform={'translate('+(35+i*41)+' 208)'}>
          {visible&&<rect y={-h} width="23" height={h} fill={month===i?'#ffc863':'#91c8ed'}/>}
          <g fill="white" fontSize="11" textAnchor="middle"><text x="11" y={visible?-h-6:-8}>{visible?v:'?'}</text>
            <text x="11" y="18">{i+1}월</text></g></g>
      })}
    </svg>}
    read={<p><b>변화 감시</b>　염색이나 스캐너 변화로 입력 분포가 움직여도 정확도 하락이 자동으로 입증되지는 않습니다. 원본과 재스캔 쌍을 대조하고 독립 판독으로 오류를 확인합니다. 사례 구성과 버전을 기록하고, 확인된 오류가 늘면 적용 범위와 재검증 필요성을 검토합니다.</p>}>
    <Pick name="추적 지표" labels={names} value={at} set={pick}/>
    <Range name="검토 월" min={1} max={8} value={month+1} set={v=>when(v-1)} unit="월"/>
    <Check name="교체 후 독립 재판독 결과 공개" value={review} set={verify}/>
    <Result>평균 OD {color[month]} · 보류 {hold[month]}%<br/>위양성률 <strong>{known?fp[month]+'%':'정답 미확보'}</strong></Result>
    <p>검토 기록 Q-{month+1}01 · 스캐너 {month<4?'A':'B'} · 모형 v1<br/>{month<4?'교체 전 대조 시야입니다.':!review?'염색색 변화가 관찰됩니다. 독립 판독을 요청하세요.':fp[month]>5?'음성 표본의 경보가 많습니다. 접힘과 염색 배치를 나누어 원인을 확인하세요.':'색 변화와 위양성 추세를 따로 추적하세요.'}</p>
    <a href="#start/digital/errors">접힘이 있는 가상 오탐 사례 다시 보기 ›</a>
  </Panel>
}
