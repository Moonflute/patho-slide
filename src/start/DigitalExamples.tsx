import {useState,type CSSProperties} from 'react'
import {classifyPatches,fold,patchPixels,pixelSizes,smallFocus} from './digitalDemo'

// Both windows show the same drawing. One SVG unit in the field represents 1 µm.
const field=<defs>
  <g id="dp-gland">
    <path fill="#db88a9" stroke="#b7749b" d="M-38 3C-37-18-21-35 3-33S39-19 38 2 28 29 7 32-40 30-38 3"/>
    <path fill="#eba8bf" d="M-32-6Q-21-33 8-26T32 10Q27 28-2 27T-32-6"/>
    {Array.from({length:25},(_,i)=>{
      const a=i*2*Math.PI/25,x=30*Math.cos(a),y=25*Math.sin(a)
      return <ellipse key={i} cx={x} cy={y} rx={4+i%3*.65} ry={1.7+i%4*.22} transform={'rotate('+(i*14.4-9+i%5*4)+' '+x+' '+y+')'} fill={i%4?'#754074':'#904c7f'}/>
    })}
    <path fill="#fff7f3" stroke="#f4c9d1" strokeWidth="2" d="M-18-2Q-19-12-6-14C8-18 24-6 17 6Q10 17-1 14T-18-2"/>
  </g>
  <g id="dp-field">
    <rect width="320" height="320" fill="#f6d2d9"/>
    <path fill="none" stroke="#ffebea" strokeWidth="6" d="M-8 80Q70 138 163 105T336 124M-8 242Q40 179 129 218T328 178M81-9Q146 50 114 122T113 330M246-8Q187 81 210 173T212 326"/>
    {Array.from({length:62},(_,i)=><ellipse key={i} transform={'translate('+(i*73%320)+' '+(i*i*13%319)+') rotate('+(i*37)+')'} rx="4" ry="1.6" fill="#975786"/>)}
    {[[49,51,-20,1.2],[157,52,27,1.05],[262,55,8,1.29],[55,162,64,1.24],[160,160,-28,1],[262,160,33,1.05],[56,269,6,1.13],[153,266,-72,1.13],[266,270,-42,1.33]].map(([x,y,angle,k])=>
      <use key={x} href="#dp-gland" transform={'translate('+x+' '+y+') rotate('+angle+') scale('+k+')'}/>)}
  </g>
</defs>
const views=[
  '샘의 일부가 시야를 채웁니다. 내강을 둘러싼 세포핵이 크게 보입니다.',
  '샘 하나의 윤곽과 주위 기질이 함께 보입니다. 가로 픽셀 수는 256으로 고정됩니다.',
  '이웃한 샘의 배열까지 보입니다. 같은 화면에서 개별 핵은 더 작게 보입니다.'
]
export function PixelExample(){
  const [level,setLevel]=useState(1)
  const mpp=pixelSizes[level],width=patchPixels*mpp,offset=(320-width)/2
  const start=2+offset*100/320,end=104-start
  return <div className="dp-demo dp-pixel" role="group" aria-label="픽셀 크기와 시야 비교">
    <div className="dp-control">
      <h3>픽셀 크기 <span>µm/px</span></h3>
      <div className="dp-levels">{pixelSizes.map((value,i)=>
        <button key={value} aria-label={value.toFixed(2)+' µm/px'} aria-pressed={level===i} onClick={()=>setLevel(i)}>{value.toFixed(2)}</button>)}</div>
      <p>1픽셀에 해당하는 조직의 길이(MPP)입니다.</p>
    </div>
    <svg className="dp-field" aria-hidden="true" viewBox="0 0 280 104">
      {field}
      <svg x="2" y="2" width="100" height="100" viewBox="0 0 320 320"><use href="#dp-field"/></svg>
      <path stroke="#607993" strokeDasharray="3 2" d={'M'+end+' '+start+' 178 2M'+end+' '+end+' 178 102'}/>
      <svg x="178" y="2" width="100" height="100" viewBox={[offset,offset,width,width].join(' ')}><use href="#dp-field"/></svg>
      <g stroke="#125d9e" strokeWidth="2" fill="none">
        <rect x={start} y={start} width={end-start} height={end-start}/>
        <rect x="178" y="2" width="100" height="100"/>
      </g>
      <text x="140" y="48" textAnchor="middle" fill="#39566d" fontSize="11">가로</text>
      <text x="140" y="63" textAnchor="middle" fill="#145ba3" fontSize="12" fontWeight="680">{width} µm</text>
    </svg>
    <div className="dp-result" role="status" aria-atomic="true">
      <h3>{patchPixels} px × {mpp.toFixed(2)} µm/px = <strong>{width} µm</strong></h3>
      <p>{views[level]}</p>
    </div>
  </div>
}

export function ScoreExample(){
  const [cutoff,setCutoff]=useState(.5)
  const rows=classifyPatches(cutoff)
  return <div className="dp-demo dp-score" role="group" aria-label="가상 패치 10개의 판정 실습">
    <div className="dp-control">
      <h3><label htmlFor="dp-cutoff">양성 판정 기준</label><strong>{cutoff.toFixed(2)} 이상</strong></h3>
      <input id="dp-cutoff" type="range" min="0" max="1" step=".05" value={cutoff} aria-valuetext={cutoff.toFixed(2)+' 이상'}
        style={{'--pct':100*cutoff+'%'} as CSSProperties} onChange={e=>setCutoff(e.currentTarget.valueAsNumber)}/>
      <div className="dp-cuts">
        <button onClick={()=>setCutoff(smallFocus)} aria-pressed={cutoff===smallFocus}>0.35 · 작은 병변 찾기</button>
        <button onClick={()=>setCutoff(.75)} aria-pressed={cutoff===.75}>0.75 · 접힘 제외</button>
      </div>
    </div>
    <table className="dp-scores">
      <caption>가상 패치 10개의 점수 <span>+ 양성으로 판정</span></caption>
      <tbody>{rows.map(({label,patches})=><tr key={label}>
        <th scope="row">{label}</th>
        {patches.map(({score,positive})=><td key={score} data-positive={positive}>
          <span aria-hidden="true">{positive?'+':''}</span>{score.toFixed(2)}
          <span className="dp-hidden">{positive?' 양성':' 음성'}</span>
        </td>)}
      </tr>)}</tbody>
    </table>
    <div className="dp-result" role="status" aria-atomic="true">
      {rows.map(({label,lesion,rate,correct,patches,errors})=><div key={label} className="dp-metric">
        <b>{lesion?'민감도':'특이도'} <strong>{rate}%</strong></b>
        <span>({correct}/{patches.length})</span><span>{lesion?'위음성':'위양성'} {errors}개</span>
      </div>)}
      <p>작은 병변({smallFocus.toFixed(2)})을 {cutoff>smallFocus?'놓쳤습니다.':'찾았습니다.'} 접힌 정상 조직({fold.toFixed(2)})은 {cutoff<=fold?'양성으로 잘못 표시했습니다.':'음성으로 판정했습니다.'}</p>
    </div>
  </div>
}
