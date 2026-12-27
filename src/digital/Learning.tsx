import {useMemo,useState} from 'react'
import {Canvas,Check,Panel,Pick,Range,Result,Table,percent,type Sample} from './Desk'
import {aggregate,attention,learn,patches,tokens,trainingRows} from './models'

const filters=[[-1,0,1,-2,0,2,-1,0,1],[0,-1,0,-1,4,-1,0,-1,0],Array(9).fill(1)]
export function ConvLab({image,rgb}:Sample){
  const [kernel,kernelAt]=useState(0),[pad,padding]=useState(true),[s,stride]=useState(0),[pool,pooling]=useState(false)
  const [point,pick]=useState([8,9])
  const step=s+1,n=Math.floor((32+2*Number(pad)-3)/step)+1,m=pool?Math.floor(n/2):n
  const col=Math.min(point[0],m-1),row=Math.min(point[1],m-1)
  const weights=filters[kernel],scale=kernel===2?9:1
  const base=pool?2:1
  const values=Array.from({length:32*32},(_,i)=>255-rgb[4*((165+(i>>5))*512+378+i%32)+1])
  const input=(x:number,y:number)=>x<0||y<0||x>=32||y>=32?0:values[y*32+x]
  const box=(u:number,v:number)=>Array.from({length:9},(_,i)=>input(u*step-Number(pad)+i%3,v*step-Number(pad)+Math.floor(i/3)))
  const dot=(arr:number[])=>arr.reduce((a,v,i)=>a+v*weights[i],0)/scale
  const map=Array.from({length:n*n},(_,i)=>Math.max(0,dot(box(i%n,Math.floor(i/n)))))
  const outputs=Array.from({length:m*m},(_,i)=>{
    const k=(Math.floor(i/m)*n+i%m)*base
    return pool?Math.max(map[k],map[k+1],map[k+n],map[k+n+1]):map[k]
  })
  const patch=box(col*base,row*base),response=dot(patch),reach=3+(pool?step:0)
  const x=col*base*step-Number(pad),y=row*base*step-Number(pad)
  return <Panel caption="실제 핵 주변 32 × 32 px · 왼쪽은 원본, 오른쪽은 양의 응답을 밝게 표시한 출력입니다. 노란 사각형은 서로 대응합니다."
    view={<div><Canvas name="수용영역과 합성곱 응답" w={544} h={256} paint={c=>{
      c.imageSmoothingEnabled=false;c.drawImage(image,378,165,32,32,0,0,256,256)
      const peak=Math.max(...outputs,1)
      outputs.forEach((v,i)=>{
        const g=v/peak*255;c.fillStyle='rgb('+g+','+g+','+g+')'
        c.fillRect(288+i%m*256/m,Math.floor(i/m)*256/m,Math.ceil(256/m),Math.ceil(256/m))
      })
      c.strokeStyle='#ffde3b';c.lineWidth=3;c.strokeRect(x*8,y*8,reach*8,reach*8);c.strokeRect(288+col*256/m,row*256/m,256/m,256/m)
    }}/><Table headers={['입력 × 커널 1열','2열','3열']} rows={[0,1,2].map(j=>[0,1,2].map(i=>patch[j*3+i]+' × '+weights[j*3+i]))}/></div>}
    read={<p><b>출력 한 칸</b>　입력은 255에서 녹색 채널을 뺀 값입니다. 커널을 이동하며 곱의 합을 구하고 평균 필터는 9로 나눕니다. ReLU는 음수를 0으로 바꿉니다. 2 × 2 최대 풀링은 네 응답 중 가장 큰 값을 남기며, 표에는 그중 왼쪽 위 계산을 표시합니다. 실제 CNN은 여러 채널의 커널을 오차로 학습합니다. 여기서는 손으로 정한 필터를 씁니다.</p>}>
    <Pick name="커널" labels={['수직 경계','중심 강조','평균']} value={kernel} set={kernelAt}/>
    <Pick name="이동 간격" labels={['Stride 1','Stride 2']} value={s} set={stride}/>
    <Check name="가장자리 0 채우기" value={pad} set={padding}/>
    <Check name="2 × 2 최대 풀링" value={pool} set={pooling}/>
    <Range name="출력 열" max={m-1} value={col} set={i=>pick([i,row])}/>
    <Range name="출력 행" max={m-1} value={row} set={j=>pick([col,j])}/>
    <Result>합성곱 {response.toFixed(1)} → ReLU {Math.max(0,response).toFixed(1)}<br/>
      출력 {m} × {m} · 선택값 <strong>{outputs[row*m+col].toFixed(1)}</strong><br/>수용영역 {reach} × {reach} px</Result>
  </Panel>
}

const initial=[-.2,.4,0]
export function TrainLab(){
  const [rate,set]=useState(1),[t,gate]=useState(.5)
  const [{w,last,steps},update]=useState({w:initial,last:initial,steps:0})
  const state=learn(w,rate),old=learn(last,rate)
  const times=(n:number)=>{
    let a=w
    for(let i=0;i<n;i++)a=learn(a,rate).next
    update({last:w,w:a,steps:steps+n})
  }
  function line([a,b,c]:number[]){
    const v=Math.log(t/(1-t))-c
    const y=(x:number)=>10+260*(1-(v-a*x)/b)/2
    if(Math.abs(b)<1e-7)return 'M'+(34+130*(1+v/(a||.001)))+' 10v260'
    return 'M34 '+y(-1)+' L294 '+y(1)
  }
  return <Panel caption="가상 패치 14개 · 주황은 양성, 하늘색은 음성입니다. 오분류에는 흰 테두리가 생깁니다. 점선은 갱신 전 경계입니다."
    view={<svg viewBox="0 0 320 306" role="img" aria-label="분류 경계">
      <defs><clipPath id="dx-boundary"><rect x="34" y="10" width="260" height="260"/></clipPath></defs>
      <rect x="34" y="10" width="260" height="260" fill="#17222e" stroke="#899dad"/>
      <g clipPath="url(#dx-boundary)">
        <path d={line(last)} stroke="#fff" strokeDasharray="5 5"/><path d={line(w)} stroke="#87deaa" strokeWidth="2.5"/>
        {trainingRows.map(([x,y,l],i)=><circle key={i} cx={34+x*260} cy={270-y*260} r="6" fill={l?'#ffac69':'#68bbfe'} strokeWidth="2" stroke={Number(state.scores[i]>=t)!==l?'white':'none'}/>)}
      </g>
      <g fill="#eee" fontSize="12"><text x="126" y="293">핵 밀도 →</text><text transform="translate(19 191) rotate(-90)">평균 핵 면적 →</text></g>
    </svg>}
    read={<><p><b>역전파와 경사 하강</b>　중심을 맞춘 두 특징 x로 p = sigmoid(w·x + b)를 구합니다. 이진 교차엔트로피를 로짓에 대해 미분하면 p − y입니다. 가중치의 기울기는 (p − y)x의 평균이며, 각 가중치에서 학습률 × 기울기를 뺍니다. 깊은 신경망도 연쇄법칙으로 앞쪽 층에 오차를 전달합니다.</p>
      <p>학습을 멈추고 기준만 옮기세요. 경계는 움직이지만 점수와 손실은 같습니다. 아래 수치는 학습 자료의 결과라 새 환자에서의 성능을 보장하지 않습니다.</p></>}>
    <Range name="학습률" min={.1} max={12} step={.1} value={rate} set={set}/>
    <div className="dx-actions"><button onClick={()=>times(1)}>1회 학습</button><button onClick={()=>times(10)}>10회 학습</button><button onClick={()=>update({w:initial,last:initial,steps:0})}>초기화</button></div>
    <Table headers={['변수','현재 값','기울기','다음 값']} rows={['밀도','면적','편향'].map((name,i)=>[name,w[i].toFixed(3),state.gradient[i].toFixed(3),state.next[i].toFixed(3)])}/>
    <Range name="예측 기준" min={.05} max={.95} step={.05} value={t} set={gate}/>
    <Result>{steps}회 학습 · 손실 {old.loss.toFixed(4)} → <strong>{state.loss.toFixed(4)}</strong><br/>오분류 {trainingRows.filter((p,i)=>Number(state.scores[i]>=t)!==p[2]).length} / 14</Result>
  </Panel>
}

export function MapView({image,values,at,pick,skip=[]}:{image:HTMLImageElement;values:number[];at:number;pick:(i:number)=>void;skip?:number[]}){
  return <Canvas name="4 × 4 패치 지도" w={384} select={(x,y)=>pick(Math.floor(y/96)*4+Math.floor(x/96))} paint={c=>{
    c.drawImage(image,0,0,384,384)
    const max=Math.max(...values,.001)
    values.forEach((v,i)=>{
      const x=i%4*96,y=(i>>2)*96
      c.fillStyle=skip.includes(i)?'#15202bef':'rgba(217,67,4,'+(.62*v/max)+')'
      c.fillRect(x,y,96,96)
      c.strokeStyle='#fff9';c.lineWidth=1;c.strokeRect(x,y,96,96)
      c.fillStyle='#142333dc';c.fillRect(x+5,y+5,62,22)
      c.fillStyle='white';c.font='13px sans-serif'
      c.fillText((i+1)+'  '+(skip.includes(i)?'—':v.toFixed(2)),x+9,y+21)
    })
    c.lineWidth=4;c.strokeStyle='#ffe456';c.strokeRect(at%4*96+2,(at>>2)*96+2,92,92)
  }}/>
}
export function EmbedLab({image,rgb}:Sample){
  const [mode,change]=useState(1),[pos,add]=useState(false),[at,pick]=useState(8),[show,toggle]=useState(false)
  const vectors=useMemo(()=>tokens(rgb),[rgb])
  const rows=attention(vectors,mode,pos),{weights,sim}=rows[at]
  const near=sim.map((v,i)=>({v,i})).filter(a=>a.i!==at).sort((a,b)=>b.v-a.v).slice(0,3)
  return <Panel caption="실제 H&E 픽셀에서 만든 단순 특징 · 지도는 선택한 토큰의 어텐션입니다. 행렬의 행은 질의, 열은 참조 패치입니다."
    view={show?<svg viewBox="0 0 256 256" role="img" aria-label="16 × 16 어텐션 행렬">
      {rows.map(({weights},i)=>weights.map((w,j)=><rect key={i*16+j} x={16*j} y={i*16} width="15" height="15" fill={'rgba(115,207,254,'+Math.sqrt(w)+')'}/>))}
      <rect x="0" y={16*at} width="255" height="15" fill="none" stroke="#ffdc65"/>
    </svg>:<MapView image={image} values={weights} at={at} pick={pick}/>}
    read={<><p><b>토큰과 문맥</b>　패치마다 색(평균 녹색과 청색−적색) 또는 형태의 근사치(어두운 픽셀 비율과 방향별 경계 강도)를 표준화합니다. 이웃은 코사인 유사도로 찾습니다. 여기서 Q와 K는 같은 벡터입니다. softmax(QKᵀ/√d)로 각 행을 정규화한 뒤 V를 가중합합니다.</p>
      <p>ViT는 패치 투영과 Q·K·V를 학습합니다. 자기지도학습에서는 가린 영역을 예측하거나 한 패치의 두 변형이 비슷한 표현을 갖게 합니다. 이렇게 사전학습한 기반 모델도 기관과 과제에 맞춘 검증이 필요합니다. 이 예제에는 사전학습 모델이 없습니다.</p></>}>
    <Pick name="특징" labels={['염색색','형태 근사']} value={mode} set={change}/>
    <Check name="위치 좌표 추가" value={pos} set={add}/>
    <Check name="전체 어텐션 행렬" value={show} set={toggle}/>
    <Range name="질의 패치" min={1} max={16} value={at+1} set={v=>pick(v-1)}/>
    <Table headers={['가까운 이웃','유사도','어텐션']} rows={near.map(({i,v})=>[i+1,v.toFixed(3),percent(weights[i])])}/>
    <Result>어두운 픽셀 비율 · V 한 채널<br/>{percent(vectors[at][2])} → 문맥 반영 후 <strong>{percent(weights.reduce((s,w,i)=>s+w*vectors[i][2],0))}</strong></Result>
  </Panel>
}
export function MilLab({image}:Sample){
  const [mode,set]=useState(1),[small,hide]=useState(false),[fold,exclude]=useState(false),[at,pick]=useState(11)
  const skip=[...(small?[4]:[]),...(fold?[11]:[])]
  const {weights,parts,mean,max,score}=aggregate(skip)
  const scores=patches.map(p=>p[0])
  return <Panel caption="실제 영상 위에 임의로 배치한 가상 점수입니다. 5번 작은 병소와 12번 접힘은 시나리오이며 영상의 판독 소견이 아닙니다."
    view={<MapView image={image} at={at} pick={pick} values={[scores,weights,parts][mode]} skip={skip}/>}
    read={<p><b>다중 인스턴스 학습(MIL)</b>　슬라이드에만 정답이 주어질 때 여러 패치의 표현을 한 묶음으로 집계합니다. 여기서는 이해를 위해 벡터를 점수 하나로 줄였습니다. 어텐션은 패치 간 상대적 비중입니다. 점수와 가중치의 순위가 다를 수 있고 높은 가중치도 병소의 인과적 근거가 되지는 않습니다. 패치를 가리면 남은 가중치를 다시 정규화합니다.</p>}>
    <Pick name="히트맵" labels={['점수','어텐션','기여량']} value={mode} set={set}/>
    <Range name="선택 패치" min={1} max={16} value={at+1} set={v=>pick(v-1)}/>
    <Check name="5번 작은 병소 제외" value={small} set={hide}/>
    <Check name="12번 접힘 제외" value={fold} set={exclude}/>
    <Result>{at+1}번 · {scores[at].toFixed(2)} × {weights[at].toFixed(3)} = {parts[at].toFixed(3)}<br/>
      가중치 합 {weights.reduce((a,b)=>a+b,0).toFixed(3)} · 가중합 <strong>{score.toFixed(3)}</strong></Result>
    <Table headers={['단순 평균','최댓값','가중합']} rows={[[mean.toFixed(3),max.toFixed(3),score.toFixed(3)]]}/>
  </Panel>
}
