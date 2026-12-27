import {useEffect,useMemo,useState} from 'react'
import {defaultDisplay,section,volume} from '../plexus/grid'
import {Canvas,Panel,Pick,Range,Result,Table,percent,spacing,type Sample} from './Desk'

const records=[
  ['A1','H&E','H&E','4 / 4','경계 선명',0,'접수 번호와 블록, 염색, 네 조각이 일치합니다. 초점과 색을 확인한 뒤 다음 단계로 보냅니다.'],
  ['A2','PAS','H&E','2 / 2','바코드 B2',1,'라벨과 디지털 파일 연결이 맞지 않습니다. 원본 라벨과 의뢰 기록을 대조하고 확인 전까지 보류합니다.'],
  ['A3','H&E','H&E','3 / 2','가장자리 누락',2,'유리에는 세 조각이 있습니다. 조직 검출 영역을 넓혀 다시 스캔합니다. 빠진 조직은 음성으로 분류할 수 없습니다.'],
  ['A4','H&E','H&E','2 / 2','유리에 깊은 주름',3,'접힌 조직은 초점면이 겹칩니다. 유리를 다시 읽어도 단일층이 되지 않습니다. 잔여 조직과 재절편 가능성을 확인합니다.'],
  ['A5','H&E','H&E','1 / 1','유리는 선명, WSI 흐림',2,'원본이 선명하고 영상만 흐립니다. 초점 위치를 보강한 뒤 재스캔하여 확인합니다.']
] as const
export function IdentityLab(){
  const [at,pick]=useState(2),[action,choose]=useState(-1)
  const [, , , , ,key,note]=records[at]
  const select=(i:number)=>{pick(i);choose(-1)}
  return <Panel caption="가상 접수 S26-041 · 조각 수는 유리 슬라이드 / 스캔 영상 순입니다. 블록을 눌러 확인하세요."
    view={<Table headers={['블록','의뢰','WSI','조각 수','관찰']} rows={records.map(([id,a,b,c,d],i)=>[
      <button aria-pressed={at===i} onClick={()=>select(i)}>{id}</button>,a,b,c,d])}/>}
    read={<p><b>스캔 전후 대조</b>　의뢰 → 블록 → 유리 슬라이드 → WSI 식별자를 연결합니다. 유리 전체를 담은 저배율 사진과 스캔 영역을 대조하고, 진한 조직과 옅은 가장자리를 각각 확대합니다. 재처리한 파일도 원래 기록을 추적할 수 있어야 합니다.</p>}>
    <b>블록 {records[at][0]} · 다음 조치를 고르세요</b>
    <Pick name="조치" labels={['승인','보류·라벨 대조','재스캔','재절편 검토']} value={action} set={choose}/>
    <Result>{action<0?'염색명, 조각 수, 유리 자체의 상태를 순서대로 보세요.':<><strong>{key===action?'적절한 조치입니다.':'다시 확인하세요.'}</strong> {note}</>}</Result>
    <button onClick={()=>select((at+1)%records.length)}>다음 블록</button>
  </Panel>
}

export function ScaleLab({image}:Sample){
  const [factor,reduce]=useState(1),[zoom,magnify]=useState(0)
  const width=256/(zoom+1),step=2**factor
  return <Panel caption="같은 범위를 원래 해상도(왼쪽)와 다시 표본화한 영상(오른쪽)으로 비교합니다. 흰 막대는 20 µm입니다."
    view={<Canvas w={528} h={256} name="실제 조직 해상도 비교" paint={c=>{
      for(const side of [0,1]){
        const el=document.createElement('canvas')
        el.width=el.height=width/(side?step:1)
        const ctx=el.getContext('2d')!
        ctx.imageSmoothingQuality='high'
        ctx.drawImage(image,358-width/2,191-width/2,width,width,0,0,el.width,el.height)
        c.imageSmoothingEnabled=false
        c.drawImage(el,side*272,0,256,256)
        c.fillStyle='#14202ec9';c.fillRect(8+side*272,228,20/spacing*(zoom+1)+12,18)
        c.fillStyle='white';c.fillRect(14+side*272,235,20/spacing*(zoom+1),4)
      }
    }}/>}
    read={<p><b>광학 분해능과 표본화</b>　대물렌즈와 파장이 구별 가능한 세부 구조를 제한합니다. 그 경계를 충분히 촘촘하게 기록해야 합니다. 디지털 확대는 같은 픽셀을 크게 표시하므로 이미 합쳐진 핵의 경계를 복구하지 못합니다.</p>}>
    <Pick name="다운샘플링" labels={['원본','1/2','1/4','1/8']} value={factor} set={reduce}/>
    <Pick name="화면 배율" labels={['시야 전체','디지털 2배']} value={zoom} set={magnify}/>
    <Result>시야 폭 {(width*spacing).toFixed(1)} µm · {width/step} px<br/>오른쪽 {(spacing*step).toFixed(3)} µm/px<br/>지름 8 µm 핵은 약 <strong>{(8/spacing/step).toFixed(1)} px</strong></Result>
    <p>1/8로 줄이고 2배 확대해 두 영상에서 이웃한 핵 사이를 비교하세요.</p>
  </Panel>
}

export function FocusLab(){
  const [raw,set]=useState<Uint8Array>(),[error,fail]=useState(false)
  const [z,move]=useState(21),[points,change]=useState([0,6]),[at,pick]=useState(3)
  useEffect(()=>{
    if(typeof Worker==='undefined'||typeof DecompressionStream==='undefined'){fail(true);return}
    const worker=new Worker(new URL('../plexus/volumeWorker.ts',import.meta.url),{type:'module'})
    worker.onmessage=({data})=>{if(data.raw)set(data.raw);else fail(true);worker.terminate()}
    worker.onerror=()=>{fail(true);worker.terminate()}
    worker.postMessage({id:'donor',url:new URL('./specimens/plexus/donor.vol',location.href).href})
    return ()=>worker.terminate()
  },[])
  const curves=useMemo(()=>{
    if(!raw)return
    const n=volume('donor')
    return Array.from({length:7},(_,i)=>Array.from({length:61},(_,k)=>{
      let sum=0
      for(let ch=0;ch<3;ch++)for(let y=1;y<175;y++)for(let x=1+i*25;x<=24+i*25;x++){
        const p=ch*n+(k*176+y)*176+x
        sum+=(raw[p+1]-raw[p-1])**2+(raw[p+176]-raw[p-176])**2
      }
      return sum
    }))
  },[raw])
  if(!raw||!curves)return <p role="status" className="sh-busy">{error?'이 브라우저에서는 광학면을 열 수 없습니다. 기초 개념의 초점 실습을 이용하세요.':'기증 결장 공초점 61개 광학면을 여는 중… (3.0 MB)'}</p>
  const best=curves.map(line=>line.indexOf(Math.max(...line)))
  const errors=best.map((v,i)=>{
    const left=points.filter(x=>x<=i).at(-1)??points[0]
    const right=points.find(x=>x>=i)??points.at(-1)!
    return Math.abs(v-Math.round(best[left]+(best[right]-best[left])*(i-left)/(right-left||1)))
  })
  const curve=curves[at],high=Math.max(...curve)
  return <Panel caption="소아 결장 신경총 공초점 · 세로 구역별 선명도 비교입니다. 주황색은 선택한 구역, 아래 곡선은 깊이별 경계 강도입니다."
    view={<div><Canvas name="결장 공초점 광학면" w={176} paint={c=>{
      const {image}=section(raw,{id:'donor',axis:2,at:z,radius:0},defaultDisplay)
      const pixels=c.createImageData(176,176)
      pixels.data.set(new Uint8ClampedArray(image.buffer));c.putImageData(pixels,0,0)
      c.strokeStyle='#ffa749';c.strokeRect(at*25+.5,.5,25,175)
    }}/><svg viewBox="0 0 320 57" role="img" aria-label="깊이별 선명도">
      <polyline points={curve.map((s,i)=>(10+i*5)+','+(44-42*s/high)).join(' ')} fill="none" stroke="#93d0ff" strokeWidth="2"/>
      <path d={'M'+(10+z*5)+' 0v44'} stroke="#ffae52" strokeWidth="2"/>
      <text x="9" y="55" fontSize="10" fill="white">0</text><text x="273" y="55" fontSize="10" fill="white">60 µm</text>
    </svg></div>}
    read={<p><b>초점 지표의 한계</b>　상하·좌우 신호 차이의 제곱합이 가장 큰 면을 구역별 기준으로 삼고, 측정한 구역 사이를 직선으로 보간합니다. 접힘이나 높이 변화가 크면 중간 지점을 놓칩니다. 실제 공초점에서는 면마다 보이는 구조도 달라서 이 최댓값은 스캐너 자동초점의 교육용 근사입니다.</p>}>
    <Range name="광학면 깊이" max={60} value={z} set={move} unit=" µm"/>
    <b>측정할 구역을 추가하거나 빼세요</b>
    <div className="dx-actions">{best.map((v,i)=><button key={i} aria-pressed={points.includes(i)} onClick={()=>{
      pick(i);move(v)
      if(!points.includes(i))change([...points,i].sort((a,b)=>a-b))
      else if(points.length>1)change(points.filter(x=>x!==i))
    }}>{i+1}</button>)}</div>
    <Result>구역 {at+1}의 최대 신호 변화 · {best[at]} µm<br/>{points.length}곳 측정 · 최대 오차 <strong>{Math.max(...errors)} µm</strong><br/>오차가 2 µm를 넘는 구역 {errors.filter(v=>v>2).length}/7</Result>
    <div className="dx-actions"><button onClick={()=>change([3])}>한 곳만</button><button onClick={()=>change([0,3,6])}>세 곳</button><button onClick={()=>change(best.map((_,i)=>i))}>전체 측정</button></div>
  </Panel>
}

const frame=(step:number)=>{
  const level=step>=2?4:3,x=(level===4?6:2)+step%2,y=level-2
  return [0,1,2,3].map(i=>level+'/'+(y+(i>>1))+'/'+(x+i%2))
}

export function TilesLab(){
  const [route,move]=useState([0]),[size,capacity]=useState(6)
  const [sizes,record]=useState<Record<string,number>>({}),[failed,fail]=useState(false)
  const current=route.at(-1)!,keys=frame(current)
  const log=useMemo(()=>{
    const cached=new Set<string>()
    return route.map(step=>{
      const urls=frame(step),hit=urls.filter(k=>cached.has(k)),miss=urls.filter(k=>!cached.has(k))
      for(const k of [...hit,...miss]){
        cached.delete(k);cached.add(k)
        if(cached.size>size)cached.delete(cached.values().next().value!)
      }
      return {hit,miss,count:cached.size}
    })
  },[route,size])
  useEffect(()=>{
    const ctrl=new AbortController(),urls=new Set(route.flatMap(frame))
    const missing=[...urls].filter(k=>!sizes[k])
    if(!missing.length)return
    Promise.all(missing.map(async k=>{
      const res=await fetch('./wsi/mucosa/'+k+'.webp',{signal:ctrl.signal})
      if(!res.ok)throw Error()
      return [k,(await res.blob()).size] as const
    })).then(entries=>{
      if(!ctrl.signal.aborted){record(old=>({...old,...Object.fromEntries(entries)}));fail(false)}
    }).catch(()=>{if(!ctrl.signal.aborted)fail(true)})
    return ()=>ctrl.abort()
  },[route,sizes])
  const row=log.at(-1)!
  const kb=(list:string[])=>list.every(k=>sizes[k])?(list.reduce((n,k)=>n+sizes[k],0)/1024).toFixed(1)+' KiB':'…'
  return <Panel caption="횡행결장 WSI · 레벨/행/열 · 네 타일의 파일 크기를 직접 읽습니다. 브라우저의 별도 HTTP 캐시는 계산에서 제외합니다."
    view={<div><div className="dx-tile">{keys.map(k=><span key={k}>
      <img alt={'타일 '+k} src={'./wsi/mucosa/'+k+'.webp'}/><b>{k} · {row.hit.includes(k)?'재사용':'새 요청'}</b>
    </span>)}</div></div>}
    read={<p><b>타일 피라미드</b>　상위 해상도로 이동하면 같은 물리 영역에도 더 많은 타일이 필요합니다. 512 × 512 픽셀을 RGBA로 풀면 한 장당 1 MiB입니다. 여기서 전송량은 실제 압축 파일 크기로 계산한 모의 요청량입니다. 가장 오래 쓰지 않은 타일부터 교체합니다. 캐시 크기를 바꾸면 최근 20회 경로를 재계산합니다.</p>}>
    <Pick name="타일 시야" labels={['원위치','오른쪽','확대','확대 후 우측']} value={current} set={v=>move([...route.slice(-19),v])}/>
    <Range name="캐시 크기" min={4} max={12} value={size} set={capacity} unit="장"/>
    <Result>신규 {row.miss.length} · 재사용 {row.hit.length} · 디코딩 후 {row.count} MiB<br/>
      누적 요청량 <strong>{failed?'측정 실패':kb(log.flatMap(r=>r.miss))}</strong></Result>
    <Table headers={['방문','신규','재사용','압축 크기']} rows={log.map((r,i)=>[i+1,r.miss.length,r.hit.length,kb(r.miss)]).slice(-4)}/>
    <button onClick={()=>move([0])}>캐시 비우고 처음으로</button>
  </Panel>
}
