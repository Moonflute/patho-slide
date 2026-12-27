import {useState} from 'react'
import {areas,convolve,intensities,kernels,pool,predictiveValues,tileWindow} from './digitalDemo'
import './mechanisms.css'

export function FocusLab(){
  const [local,auto]=useState(false)
  const [z,focus]=useState(0)
  const heights=[-2,0,3]
  const errors=heights.map(h=>local?0:Math.abs(z-h))
  return <div className="dm-lab" id="dm-focus" tabIndex={-1}>
    <div className="dm-copy">
      <h3>절편이 기울어져 있다면?</h3>
      <p>대물렌즈가 만든 상을 센서가 픽셀로 기록합니다. 같은 절편에서도 조직 높이가 다르면 한 초점면에 모든 핵이 선명하게 맺히지 않습니다.</p>
      <label>초점 높이 <b>{local?'위치별 추정':z+' µm'}</b>
        <input aria-label="초점 높이" type="range" min="-3" max="3" value={z} disabled={local} onChange={e=>focus(+e.target.value)}/></label>
      <div className="dm-choice">
        <button aria-pressed={!local} onClick={()=>auto(false)}>고정 초점</button>
        <button aria-pressed={local} onClick={()=>auto(true)}>초점 지도 적용</button>
      </div>
    </div>
    <figure>
      <svg viewBox="0 0 320 164" role="img" aria-label="높이가 다른 세 구역의 초점과 핵 선명도를 보여 주는 모식도">
        <path d="M8 63H312" stroke="#8c9aab" strokeWidth="3"/>
        <path d="M8 54L55 48 160 36 265 18 312 14" fill="none" stroke="#c27196" strokeWidth="6"/>
        <path d={local?'M8 54L55 48 160 36 265 18 312 14':'M8 '+(36-z*6)+'H312'} fill="none" stroke="#075ba8" strokeWidth="2" strokeDasharray="5 3"/>
        {heights.map((v,i)=><g transform={'translate('+(i*105+5)+' 0)'} key={i}>
          <circle cx="50" cy={36-6*(local?v:z)} r="4" fill="#09599e"/>
          <text x="50" y="79" textAnchor="middle">{['A','B','C'][i]} · {v} µm</text>
          <rect y="85" width="100" height="58" fill="#efbfd0"/>
          <defs><filter id={'dm-blur'+i}><feGaussianBlur stdDeviation={errors[i]*.72}/></filter></defs>
          <g filter={errors[i]?'url(#dm-blur'+i+')':undefined}>
            <ellipse cx="50" cy="114" rx="22" ry="10" fill="#fff9f6"/>
            {Array.from({length:23},(_,j)=>{
              const a=j*2*Math.PI/23,x=50+34*Math.cos(a),y=114+19*Math.sin(a)
              return <ellipse key={j} cx={x} cy={y} rx={5+j%2} ry="2.5" transform={'rotate('+j*360/23+' '+x+' '+y+')'} fill={j%3?'#773874':'#9c5384'}/>
            })}
          </g>
          <text x="50" y="158" textAnchor="middle">오차 {errors[i]} µm</text>
        </g>)}
      </svg>
      <figcaption>분홍선은 조직 높이, 파란 점선은 초점면입니다. 흐림은 설명용으로 과장했습니다.</figcaption>
    </figure>
    <div className="dm-copy">
      <h3>자동초점과 품질 관리</h3>
      <p role="status">{local?'세 지점에서 가장 선명한 높이를 찾고 그 사이를 보간합니다. 이 예에서는 세 지점의 오차가 모두 0입니다.':'오차가 가장 큰 곳은 '+['A','B','C'].filter((_,i)=>errors[i]===Math.max(...errors)).join('·')+'입니다. 초점을 옮겨 선명해지는 구역과 흐려지는 구역을 비교하세요.'}</p>
      <p>흐린 원본을 확대해도 소실된 핵 경계는 복구되지 않습니다. 유리 표본과 대조해 누락·기포·접힘을 점검하고 필요하면 재스캔합니다.</p>
    </div>
  </div>
}

export function TileLab(){
  const [level,choose]=useState(0)
  const [x,move]=useState(320)
  const t=tileWindow(level,x)
  return <div className="dm-lab" id="dm-tiles" tabIndex={-1}>
    <div className="dm-copy">
      <h3>피라미드와 타일 요청</h3>
      <p>원본은 65,536 × 32,768 px, 0.25 µm/px입니다. 단계마다 가로와 세로를 절반으로 줄입니다. 각 단계에서 768 × 512 px만 표시해 보세요.</p>
      <div className="dm-choice">{[0,1,2].map(l=><button key={l} aria-pressed={l===level} onClick={()=>choose(l)}>L{l} · 1/{2**l}</button>)}</div>
      <label>시야 이동 <b>{x} px</b><input type="range" min="0" max="1280" step="64" aria-label="타일 시야 이동" value={x} onChange={e=>move(+e.target.value)}/></label>
    </div>
    <figure>
      <svg viewBox="0 0 340 147" role="img" aria-label="두 행 여덟 열의 타일과 화면 범위">
        {Array.from({length:16},(_,i)=>{
          const col=i%8,overlap=col>=t.first&&col<=t.last
          return <g key={i} transform={'translate('+(10+col*40)+' '+(15+Math.floor(i/8)*40)+')'}>
            <rect width="40" height="40" fill={overlap?col<3?'#addbcf':'#97c2ed':'#e2e9ee'} stroke="white"/>
            <text x="20" y="24" textAnchor="middle">{col+1},{Math.floor(i/8)+1}</text>
          </g>
        })}
        <rect x={10+x*40/256} y="15" width="120" height="80" stroke="#154978" strokeWidth="2.5" fill="none"/>
        <g transform="translate(10 110)">
          <rect width="11" height="11" fill="#addbcf"/><text x="17" y="10">재사용 {t.reused}</text>
          <rect x="112" width="11" height="11" fill="#97c2ed"/><text x="129" y="10">새 요청 {t.count-t.reused}</text>
          <text x="316" y="10" textAnchor="end">총 {t.count}장</text>
          <text y="31">표시할 조직의 가로 길이 {t.field} µm</text>
        </g>
      </svg>
      <figcaption>각 칸은 256 × 256 px입니다. 같은 단계의 맨 왼쪽 6장만 저장된 상태를 기준으로 계산합니다.</figcaption>
    </figure>
    <div className="dm-copy">
      <h3>화면보다 큰 이미지를 여는 방법</h3>
      <p role="status">L{level} · {t.width.toLocaleString('en-US')} × {t.height.toLocaleString('en-US')} px<br/>
        RGB 8비트 3채널 기준 <b>{(t.bytes/2**30).toFixed(3).replace(/\.?0+$/,'')} GiB</b>입니다. 이 값은 압축 전 한 단계만 계산합니다.</p>
      <p>서버에서 시야에 걸친 타일만 받아 붙입니다. 경계를 조금만 넘겨도 한 열을 더 읽습니다. 이미 받은 타일은 캐시에서 꺼내고 이동 중에는 축소본을 먼저 보여줄 수 있습니다.</p>
    </div>
  </div>
}

export function FilterLab(){
  const [mode,change]=useState(0)
  const [at,select]=useState(3)
  const output=convolve(mode),{sum,activation,indices,products}=output[at]
  const max=Math.max(...output.map(v=>v.activation),1)
  return <div className="dm-lab dm-cnn" id="dm-filter" tabIndex={-1}>
    <div className="dm-copy">
      <h3>픽셀에서 특징으로 · CNN</h3>
      <p>가상의 핵 주변을 5 × 5칸에 표시했습니다. 0은 밝은 배경, 4는 진하게 염색된 곳입니다. 작은 필터를 한 칸씩 옮겨 주변의 농도 차이를 계산합니다.</p>
      <div className="dm-choice">{kernels.map(({name},i)=><button key={name} aria-pressed={mode===i} onClick={()=>change(i)}>{name}</button>)}</div>
      <p>오른쪽 특징 맵의 숫자를 누르면 그 값에 기여한 아홉 칸이 표시됩니다.</p>
    </div>
    <div className="dm-fields">
      <div><b>입력 농도</b><div className="dm-array dm-input">
        {intensities.map((v,i)=><span key={i} style={{background:['#fff9fb','#f1cbdf','#d38db9','#94538d','#5c3566'][v],color:v>=3?'white':'#283948'}} data-window={indices.includes(i)}>{v}</span>)}
      </div></div>
      <div><b>필터 가중치</b><div className="dm-array">{kernels[mode].values.map((v,i)=><span key={i}>{v}</span>)}</div></div>
      <div><b>특징 맵</b><div className="dm-array dm-map">
        {output.map(({activation:v},i)=><button key={i} aria-pressed={i===at} onClick={()=>select(i)}
          aria-label={'특징 맵 '+(Math.floor(i/3)+1)+'행 '+(i%3+1)+'열 값 '+v}
          style={{background:'hsl(207 57% '+(96-60*v/max)+'%)',color:v/max>.6?'white':'#163052'}}>{v}</button>)}
      </div></div>
    </div>
    <div className="dm-copy">
      <h3>곱하고 더한 뒤 음수 제거</h3>
      <output className="dm-formula">{products.map(n=>n<0?'('+n+')':n).join(' + ')} = {sum}<br/>ReLU({sum}) = <b>{activation}</b></output>
      <p>입력과 필터의 같은 자리끼리 곱한 아홉 값의 합입니다. 여기서는 편향과 패딩을 생략했습니다. ReLU는 음수를 0으로 바꿉니다.</p>
      <p>방향을 바꾸면 경계의 반응도 바뀝니다. 실제 신경망은 여러 필터의 가중치를 학습하며, 층을 거치며 더 넓은 영역의 정보를 합칩니다.</p>
    </div>
  </div>
}

export function PoolLab(){
  const [exclude,mask]=useState(false)
  const p=pool(exclude)
  return <div className="dm-lab" id="dm-pool" tabIndex={-1}>
    <div className="dm-copy">
      <h3>패치에서 슬라이드로 · MIL</h3>
      <p>다중 인스턴스 학습은 패치를 하나의 묶음으로 보고 슬라이드에 붙은 정답으로 학습할 수 있습니다. 여기서는 각 패치 특징을 숫자 하나로 단순화했습니다.</p>
      <div className="dm-choice">{['전체 패치','접힘 제외'].map((name,i)=><button key={name} aria-pressed={exclude===!!i} onClick={()=>mask(!!i)}>{name}</button>)}</div>
    </div>
    <div className="dm-bars">
      <div><span>조직</span><span>특징값</span><span>가중치</span></div>
      {areas.map(([name,v],i)=><div key={i} data-omit={p.weights[i]===0}><span>{name}</span><span>{v.toFixed(2)}</span>
        <span><i style={{width:p.weights[i]*100+'%'}}/>{(100*p.weights[i]).toFixed(1)}%</span></div>)}
    </div>
    <div className="dm-copy">
      <h3>같은 패치, 다른 집계 방식</h3>
      <p className="dm-formula" role="status">평균 {p.mean.toFixed(2)} · 최댓값 {p.max.toFixed(2)}<br/>가중합 Σ(가중치 × 특징값) = <b>{p.score.toFixed(2)}</b></p>
      <p>어텐션 점수에 softmax를 적용해 가중치의 합을 1로 맞췄습니다. {exclude?'접힘을 제외하면 나머지 다섯 패치에 가중치가 다시 배분됩니다.':'접힌 조직이 작은 병변보다 큰 가중치를 받습니다. 병변이 아닌 곳도 집계에 큰 영향을 줄 수 있습니다.'}</p>
      <p>이 예의 가중합과 어텐션 가중치는 질병 확률로 해석할 수 없습니다.</p>
    </div>
  </div>
}

export function ValidationLab(){
  const [rate,change]=useState(1)
  const p=predictiveValues(rate)
  return <div className="dm-lab" id="dm-validation" tabIndex={-1}>
    <div className="dm-copy">
      <h3>양성 알림 중 몇 명이 실제 양성일까?</h3>
      <p>패치 실험과 별개로, 환자 10,000명에게 민감도 90%, 특이도 95%인 가상 검사를 적용합니다. 유병률만 바꿔 보세요.</p>
      <div className="dm-choice">{[1,10,50].map(n=><button key={n} aria-pressed={rate===n} onClick={()=>change(n)}>유병률 {n}%</button>)}</div>
    </div>
    <table className="dm-counts"><caption>환자 단위 혼동 행렬 · 명</caption>
      <thead><tr><th scope="col">AI 판정</th><th scope="col">질병 있음</th><th scope="col">질병 없음</th></tr></thead>
      <tbody><tr><th scope="row">양성</th><td>TP {p.tp}</td><td>FP {p.fp}</td></tr>
      <tr><th scope="row">음성</th><td>FN {p.fn}</td><td>TN {p.tn}</td></tr></tbody>
    </table>
    <div className="dm-copy">
      <h3>양성예측도 · PPV</h3>
      <output className="dm-formula">{p.tp} / ({p.tp} + {p.fp}) = <b>{p.ppv.toFixed(1)}%</b></output>
      <p>양성으로 표시된 {p.tp+p.fp}명 중 {p.fp}명이 위양성입니다. 질병이 드문 집단에서는 비질환자가 많아 작은 위양성률도 큰 검토 부담으로 이어집니다.</p>
    </div>
  </div>
}
