import type {Diagram} from './schema'

const blue='#245e93',rose='#a13656',ink='#33495e'
function Sampling(){
  const y=(x:number,f:number)=>90-54*Math.cos(Math.PI*2*f*x)
  const curve=(f:number)=>Array.from({length:401},(_,i)=>[36+i*1.12,y(i/100,f)].join(',')).join(' ')
  return <svg viewBox="0 0 520 211" aria-label="주파수가 다른 두 곡선이 0.5 µm 간격에서 똑같은 표본값을 만드는 예" role="img">
    {Array.from({length:9},(_,i)=><g key={i} transform={'translate('+(36+i*56)+' 0)'}>
      <path d="M0 29v130" stroke="#c1cfdc"/><text y="175" textAnchor="middle">{i/2}</text>
    </g>)}
    <polyline points={curve(1.5)} stroke={blue} strokeWidth="2.2" fill="none"/>
    <polyline points={curve(.5)} stroke={rose} strokeDasharray="6 3" strokeWidth="2.5" fill="none"/>
    {Array.from({length:9},(_,i)=><circle key={i} cx={36+i*56} cy={y(i/2,.5)} r="4.5" fill={ink} stroke="#fff"/>)}
    <text x="36" y="19" fill={blue}>실선　1.5 주기/µm</text>
    <text x="298" y="19" fill={rose}>점선　0.5 주기/µm</text>
    <text x="260" y="200" textAnchor="middle">표본면 거리 (µm)</text>
  </svg>
}
function Separation(){
  return <svg viewBox="0 0 520 212" aria-label="두 염색의 광학밀도 벡터가 합해져 관측 벡터가 되는 과정" role="img">
    <path d="M50 17v160h214" fill="none" stroke={ink} strokeWidth="1.4"/>
    <text x="14" y="16">녹색 OD</text><text x="195" y="200">적색 OD</text>
    <g strokeWidth="3" fill="none">
      <path d="M50 177l135.2-78.85" stroke={blue}/><path d="M50 177l8.42-62.37" stroke={rose}/>
      <path d="M185.2 98.15l8.42-62.37" stroke={rose} strokeDasharray="5 4"/>
      <path d="M58.42 114.63l135.2-78.85" stroke={blue} strokeDasharray="5 4"/>
      <path d="M50 177L193.62 35.78" stroke={ink}/>
    </g>
    <circle cx="193.62" cy="35.78" r="5" fill={ink}/>
    <text x="205" y="36">관측값</text>
    <text x="193" y="111" fill={blue}>0.8 h</text><text x="9" y="109" fill={rose}>0.45 e</text>
    <g transform="translate(281 55)">
      <text y="0" fill={blue}>H 성분　(0.520, 0.563)</text>
      <text y="36" fill={rose}>E 성분　(0.032, 0.446)</text>
      <path d="M0 53h220" stroke="#93a9bc"/>
      <text y="81">합성값　(0.552, 1.009)</text>
    </g>
  </svg>
}
function Field(){
  return <svg viewBox="0 0 520 214" aria-label="5칸씩인 입력을 가로세로 두 칸씩 옮기며 읽은 네 창의 범위" role="img">
    <g transform="translate(50 17)">
      {Array.from({length:25},(_,i)=><rect key={i} x={i%5*31} y={Math.floor(i/5)*31} width="30" height="30"
        fill={i===12?'#855277':i%5===2||Math.floor(i/5)===2?'#b38da9':'#e9d1df'}/>)}
      {[0,1,2,3].map(i=><rect key={i} x={i%2*62} y={(i>>1)*62} width="93" height="93" fill="none" stroke={i===0?blue:ink} strokeWidth={i===0?3:1.5} strokeDasharray={i?'5 3':undefined}/>)}
    </g>
    <path d="M219 95h45l-6-6m6 6-6 6M377 95h42l-6-6m6 6-6 6" stroke={ink} strokeWidth="2" fill="none"/>
    <text x="242" y="74" textAnchor="middle">간격 2</text>
    <g transform="translate(280 55)">
      {[3,8,6,1].map((n,i)=><g key={n} transform={'translate('+i%2*41+' '+(i>>1)*41+')'}>
        <rect width="40" height="40" fill={i===1?blue:'#cbdce9'}/><text x="20" y="26" fill={i===1?'#fff':ink} textAnchor="middle">{n}</text>
      </g>)}
    </g>
    <rect x="435" y="75" width="40" height="40" fill={blue}/><text x="455" y="101" textAnchor="middle" fill="white">8</text>
    <text x="128" y="198" textAnchor="middle">5 × 5 안의 네 창</text>
    <text x="320" y="198" textAnchor="middle">합성곱 예시</text><text x="455" y="198" textAnchor="middle">최대 풀링</text>
  </svg>
}
function Prevalence(){
  const ppv=(p:number)=>.9*p/(.9*p+.05*(100-p))
  return <svg viewBox="0 0 520 225" aria-label="민감도와 특이도를 고정했을 때 유병률과 양성예측도의 관계" role="img">
    {[0,25,50,75,100].map(v=><g key={v}>
      <path d={'M60 '+(185-1.5*v)+'H472'} stroke="#c3ced6"/>
      <text x="48" y={190-v*1.5} textAnchor="end">{v}%</text>
    </g>)}
    <polyline stroke={blue} strokeWidth="3" fill="none"
      points={Array.from({length:201},(_,i)=>[60+i*2.06,185-150*ppv(i/4)].join(',')).join(' ')}/>
    <text x="60" y="21">양성예측도</text>
    <text x="272" y="217" textAnchor="middle">유병률</text>
    {[1,10,50].map(v=><g key={v} transform={'translate('+(60+8.24*v)+' '+(185-150*ppv(v))+')'}>
      <path d={'M0 0v'+150*ppv(v)} stroke={rose} strokeDasharray="3 4"/>
      <circle r="4.5" fill={rose}/>
      <text x={v===50?-8:12} y={v===50?-9:14} textAnchor={v===50?'end':'start'} fill={rose}>{(100*ppv(v)).toFixed(1)}%</text>
      <text y={15+150*ppv(v)} textAnchor="middle">{v}%</text>
    </g>)}
  </svg>
}

const figures={
  sampling:[Sampling,'0.5 µm마다 한 점을 읽으면 두 곡선이 모든 검은 점에서 만난다. 저장된 점만 보고는 어느 곡선이 원래 신호였는지 결정할 수 없다.'],
  separation:[Separation,'세 채널 중 적색과 녹색의 광학밀도만 투영한 예다. 두 벡터의 합이 관측값에 가까워지도록 각 성분의 크기를 찾는다.'],
  field:[Field,'3 × 3 창을 두 칸씩 옮기면 네 창의 합집합은 5 × 5가 된다. 특정 입력에서는 최댓값 한 칸이 선택되지만, 어느 칸이 선택될지는 네 값을 모두 봐야 알 수 있다.'],
  prevalence:[Prevalence,'민감도 90%, 특이도 95%가 유지된다는 가정이다. 같은 성능의 검사도 환자군이 달라지면 경보 한 건의 의미가 달라진다.']
} as const
export function Illustration({kind}:{kind:Diagram}){
  const [Drawing,caption]=figures[kind]
  return <figure className="dt-figure"><Drawing/><figcaption>{caption}</figcaption></figure>
}
