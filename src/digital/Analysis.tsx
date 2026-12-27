import {useMemo,useState} from 'react'
import {Canvas,Check,Panel,Pick,Range,Result,percent,type Sample} from './Desk'
import {coordinates,example,locate,overlap,segment,separate,targets} from './pixels'

export function ColorLab({rgb,image}:Sample){
  const [white,light]=useState(250),[cut,gate]=useState(18),[mode,view]=useState(1)
  const [pen,mark]=useState(false),[at,pick]=useState([88,149])
  const [x,y]=at
  const {pixels,rate,probe}=useMemo(()=>{
    const pixels=new Uint8ClampedArray(256*256*4)
    let count=0
    for(let i=0;i<65536;i++){
      const j=((i>>8)*1024+(i&255)*2)*4
      const ink=pen&&i%256<46&&Math.abs((i>>8)-18-i%256*.24)<4
      const r=ink?36:rgb[j],g=ink?70:rgb[j+1],b=ink?149:rgb[j+2]
      const {h,e,error,od}=separate(r,g,b,white)
      const keep=od>=cut/100
      if(keep)count++
      const value=mode===1?h:mode===2?e:error
      const v=255*Math.exp(-value*(mode===3?3:1.5))
      const raw=mode===0||mode===4&&keep
      pixels[4*i]=raw?r:mode===4?24:v
      pixels[4*i+1]=raw?g:mode===4?39:v
      pixels[4*i+2]=raw?b:mode===4?52:v
      pixels[4*i+3]=255
    }
    function probe(x:number,y:number){
      const p=(y*1024+x*2)*4
      const color=pen&&x<46&&Math.abs(y-18-x*.24)<4?[36,70,149]:[rgb[p],rgb[p+1],rgb[p+2]]
      return {...separate(color[0],color[1],color[2],white),color}
    }
    return {pixels,rate:count/65536,probe}
  },[white,cut,mode,rgb,pen])
  const p=probe(x,y)
  return <Panel caption="왼쪽은 H&E, 오른쪽은 변환 결과입니다. 영상을 누르면 두 영상의 같은 지점에서 값을 읽습니다."
    view={<div><Canvas name="H&E와 색 분리" w={512} h={256} select={(i,j)=>pick([i%256,j])} paint={c=>{
      for(let side=0;side<2;side++){
        if(side===1)c.putImageData(new ImageData(pixels,256),256,0)
        else{
          c.drawImage(image,0,0,256,256)
          if(pen){c.strokeStyle='#244695';c.lineWidth=8;c.beginPath();c.moveTo(0,18);c.lineTo(46,29);c.stroke()}
        }
        c.strokeStyle='#ffde59';c.lineWidth=2;c.beginPath();c.arc(side*256+x,y,7,0,Math.PI*2);c.stroke()
      }
    }}/><small>RGB ({p.color.join(', ')})　평균 OD {p.od.toFixed(3)}</small></div>}
    read={<><p><b>광학밀도</b>　OD = −ln((I+1)/(I₀+1)). 백색 기준 I₀에서 멀어질수록 빛이 많이 흡수된 것으로 봅니다. RGB 세 채널을 고정된 두 염색 벡터의 음이 아닌 가중합으로 근사했습니다. 진할수록 추정량이 큽니다.</p>
      <p>잔차는 두 벡터로 설명하지 못한 색입니다. 스캐너나 염색 배치가 바뀌면 같은 핵도 값이 달라집니다. 마스크에서 밝은 점액을 잃거나 펜 자국을 조직에 포함하는지 확인하세요.</p></>}>
    <Pick name="분리 채널" labels={['RGB','핵 H','세포질 E','잔차','마스크']} value={mode} set={view}/>
    <Pick name="표본점" labels={['핵 주변','점액','유리']} value={[[88,149],[83,169],[20,23]].findIndex(([u,v])=>u===x&&v===y)} set={i=>pick([[88,149],[83,169],[20,23]][i])}/>
    <Range name="백색 기준 I₀" min={195} max={255} value={white} set={light}/>
    <Range name="마스크 기준 OD" max={1} step={.01} value={cut/100} set={v=>{gate(Math.round(v*100));view(4)}}/>
    <Check name="가상 펜 자국 추가" value={pen} set={mark}/>
    <Result>H {p.h.toFixed(2)} · E {p.e.toFixed(2)} · 잔차 {p.error.toFixed(2)}<br/>조직으로 남은 면적 <strong>{percent(rate)}</strong> · 선택점 {p.od>=cut/100?'포함':'제외'}</Result>
  </Panel>
}

export function SegmentLab({rgb}:Sample){
  const [real,source]=useState(0),[level,gate]=useState(.43),[radius,space]=useState(22),[mode,view]=useState(3)
  const {signal,truth}=useMemo(()=>{
    if(!real)return example()
    const signal=Float32Array.from({length:128*128},(_,i)=>{
      const p=((127+(i>>7))*512+360+i%128)*4
      return separate(rgb[p],rgb[p+1],rgb[p+2],250).h/2.4
    })
    return {signal,truth:undefined}
  },[real,rgb])
  const {labels,mask,dist,top,count}=useMemo(()=>segment(signal,128,level,radius,mode===3),[signal,level,radius,mode])
  const match=truth&&overlap(mask,truth)
  return <Panel caption={real?'횡행결장 · 128 × 128 px · 추정 윤곽입니다. 실제 핵 개수는 검증되지 않았습니다.':'가상 핵 6개 · 청록색은 기준 경계, 노란색은 추정 경계입니다.'}
    view={<Canvas w={384} name="핵 분할 단계" paint={c=>{
      const im=c.createImageData(128,128)
      for(let i=0;i<mask.length;i++){
        const x=i%128,y=i>>7,j=((127+y)*512+360+x)*4
        const edge=labels[i]&&[1,-1,128,-128].some(k=>labels[i+k]!==labels[i])
        const v=mode===1?mask[i]*255:255*dist[i]/(top||1)
        for(let k=0;k<3;k++)im.data[4*i+k]=mode===1||mode===2?v:
          mode===3&&edge?[255,219,43][k]:real?rgb[j+k]:[249,202,221][k]-signal[i]*[177,174,100][k]
        im.data[4*i+3]=255
      }
      const el=document.createElement('canvas')
      el.width=el.height=128;el.getContext('2d')!.putImageData(im,0,0)
      c.imageSmoothingEnabled=false;c.drawImage(el,0,0,384,384)
      if(!real)for(const [x,y,r] of targets){c.strokeStyle='#02b8bd';c.lineWidth=2;c.beginPath();c.arc(3*x,3*y,3*r,0,Math.PI*2);c.stroke()}
    }}/>}
    read={<><p><b>영역과 객체</b>　이진화 후 연결된 영역을 셉니다. 거리 변환은 배경까지 가로·세로로 가는 최단거리입니다. 워터셰드는 거리의 봉우리에서 표지를 시작해 낮은 곳으로 확장합니다. 표지 간격을 좁히면 한 핵이 여러 개로 갈라질 수 있습니다.</p>
      <p>Dice = 2 × 교집합 / 두 면적의 합, IoU = 교집합 / 합집합입니다. 같은 이진 영역을 다시 나눠도 두 지표는 그대로입니다. 가상 핵에서 이진화와 워터셰드를 번갈아 눌러 개수 오차를 비교하세요.</p></>}>
    <Pick name="분할 표본" labels={['기준이 있는 가상 핵','실제 H&E']} value={real} set={v=>{source(v);space(v?8:22)}}/>
    <Pick name="분할 단계" labels={['원본','이진화','거리 변환','워터셰드']} value={mode} set={view}/>
    <Range name="신호 기준" min={.1} max={.95} step={.01} value={level} set={gate}/>
    <Range name="표지 간격" min={3} max={40} value={radius} set={v=>{space(v);view(3)}} unit=" px"/>
    <Result>{mode===3?'분리한 객체':'연결 영역'} <strong>{count}개</strong>{match?<><br/>개수 차이 {count-targets.length} · Dice {match.dice.toFixed(3)} · IoU {match.iou.toFixed(3)}</>:<><br/>기준 주석이 없어 일치도 계산을 생략합니다.</>}</Result>
  </Panel>
}

export function CoordsLab({image}:Sample){
  const [level,zoom]=useState(0),[turn,rotate]=useState(false),[shift,move]=useState(false),[[x,y],pick]=useState([166,295])
  const factor=2**level
  const u=Math.round(x/factor),v=Math.round(y/factor)
  const row=Math.floor(v/256)+1,col=Math.floor(u/256)+1
  const {X,Y,px}=coordinates(level,false,row,col,u%256,v%256)
  const [a,b]=locate(level,false,X,Y)
  const d=shift?20:0
  const [sx,sy]=turn?[511-y,x]:[x,y]
  return <Panel caption="실제 점막 위 가상 DICOM 메타데이터 · 흰 원은 원래 위치, 노란 십자는 복원 위치입니다."
    view={<Canvas w={512} name="영상 좌표 선택" select={(i,j)=>pick(turn?[j,511-i]:[i,j])} paint={c=>{
      if(turn){c.translate(512,0);c.rotate(Math.PI/2)}
      c.drawImage(image,0,0)
      c.strokeStyle='#fff9';c.lineWidth=2
      for(let i=0;i<512;i+=256*factor)for(let j=0;j<512;j+=256*factor)c.strokeRect(i,j,256*factor,256*factor)
      c.strokeStyle='white';c.lineWidth=3;c.beginPath();c.arc(x,y,15,0,Math.PI*2);c.stroke()
      c.translate(a*factor+d,b*factor);c.strokeStyle='#ffdc36';c.lineWidth=4
      c.beginPath();c.moveTo(-12,0);c.lineTo(12,0);c.moveTo(0,-12);c.lineTo(0,12);c.stroke()
    }}/>}
    read={<><p><b>전체 픽셀 행렬</b>　프레임 번호만으로는 위치를 알 수 없습니다. 예시의 왼쪽 위 픽셀 중심은 (20, 12) mm입니다. 타일 한 변은 256 px입니다. 행·열 번호는 1부터, 타일 내부 좌표는 0부터 셉니다. 여기서는 각 레벨의 첫 중심을 일치시켰습니다.</p>
      <p>물리 위치 = 원점 + u × 열 간격 × 행 방향벡터 + v × 행 간격 × 열 방향벡터. 여기서는 각각 (1, 0), (0, 1)입니다. 화면 회전은 표시 변환입니다. 다른 절편에 주석을 옮길 때는 조직의 이동과 변형까지 맞춰야 합니다.</p></>}>
    <p>조직을 누르거나 원본 좌표를 바꾸세요.</p>
    <Pick name="피라미드 레벨" labels={['L0','L1','L2']} value={level} set={zoom}/>
    <Range name="원본 열 x" max={511} value={x} set={i=>pick([i,y])}/>
    <Range name="원본 행 y" max={511} value={y} set={j=>pick([x,j])}/>
    <Check name="화면 90° 회전" value={turn} set={rotate}/>
    <Check name="다른 절편에서 10 µm 이동 가정" value={shift} set={move}/>
    <Result>타일 {row}행 {col}열 · 내부 ({u%256}, {v%256}) · {px*1000} µm/px<br/>
      물리 위치 <strong>({X.toFixed(4)}, {Y.toFixed(4)}) mm</strong><br/>
      화면 ({sx}, {sy}) · 복원 오차 {(.5*Math.hypot(a*factor+d-x,b*factor-y)).toFixed(2)} µm</Result>
  </Panel>
}

export function IhcLab(){
  const [limit,gate]=useState(2),[roi,region]=useState(0),[lymph,include]=useState(false),[bg,background]=useState(false)
  const cells=Array.from({length:56},(_,i)=>{
    const x=22+44*(i%8)+7*Math.sin(3*i),y=24+45*Math.floor(i/8)+6*Math.cos(5*i)
    const kind=i%9===2?2:i%5===0?1:0
    const stain=kind===1?0:kind===2?3:(i*7+(x<176?2:0))%5>2?0:(i%3)+1
    const selected=(roi===0||(roi===1)===(x<176))&&(kind===0||kind===1&&lymph||kind===2&&bg)
    return {x,y,kind,stain,selected}
  })
  const use=cells.filter(c=>c.selected),positive=use.filter(c=>c.stain>=limit)
  return <Panel caption="가상 IHC · 타원은 종양세포 핵, 작은 원은 림프구, 사각형은 침전물입니다. 청록 테두리는 양성으로 센 대상입니다."
    view={<svg viewBox="0 0 352 316" role="img" aria-label="가상 핵 염색 계수"><rect width="352" height="316" fill="#efe4da"/>
      {cells.map(({x,y,kind,stain,selected},i)=><g key={i} transform={'translate('+x+','+y+') rotate('+i*49+')'} opacity={selected?1:.25}
        fill={['#8983b0','#c39872','#9b5423','#562b14'][stain]} stroke={selected&&stain>=limit?'#007481':'#68596b'} strokeWidth={selected&&stain>=limit?3:1}>
        {kind===2?<rect x="-7" y="-7" width="14" height="14"/>:<ellipse rx={kind?7:14} ry={kind?7:10}/>}
      </g>)}
      {roi!==0&&<rect x={roi===1?1:176} y="1" width="175" height="314" fill="none" stroke="#215582" strokeWidth="3"/>}
    </svg>}
    read={<p><b>핵 양성률</b>　먼저 표지자와 대상 세포를 정하고 판독할 영역을 고릅니다. 림프구가 많이 섞이면 분모가 커지고, 갈색 침전물을 핵으로 잘못 세면 분자까지 바뀝니다. 막 염색은 연속성과 강도 등 별도 기준이 필요합니다. 여기서 고른 강도는 실제 검사 판정 기준과 무관합니다.</p>}>
    <Pick name="관심 영역" labels={['전체 영역','왼쪽 절반','오른쪽 절반']} value={roi} set={region}/>
    <Range name="양성으로 셀 최소 강도" min={1} max={3} value={limit} set={gate} unit="+"/>
    <Check name="림프구를 잘못 포함" value={lymph} set={include}/>
    <Check name="침전물을 핵으로 오인" value={bg} set={background}/>
    <Result>양성 {positive.length} / 포함 {use.length} = <strong>{percent(positive.length/use.length)}</strong><br/>전체 후보 {cells.length}개 중 {cells.length-use.length}개 제외 · 대상 종양세포 {use.filter(c=>!c.kind).length}개</Result>
  </Panel>
}
