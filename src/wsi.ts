import { clamp, section, type Cut, type View } from './anatomy.ts'
import {newScans,descriptions,isLibraryKey} from './scanLibrary.ts'
import { fieldWidth } from './slide.ts'

// Only tissue volume pixels. MPP is the spacing of the published level.
export const scans = {
  colon:{key:'colon',name:'정상 대장',width:24960,height:27886,mpp:.2501,maxLevel:6,points:[[11850,11300],[15820,20480]]},
  stomach: {key:'stomach',name:'위',width:3485,height:4254,mpp:1.97722542,maxLevel:4,points:[[2649,596],[1847,2893]]},
  small: {key:'small',name:'소장 · 회장',width:6473,height:6037,mpp:1.97702904,maxLevel:4,points:[[4672,4674],[1359,4226]]},
  liver: {key:'liver',name:'간',width:9461,height:7528,mpp:1.97695671,maxLevel:5,points:[[3028,5119],[7001,2108]]},
  kidney: {key:'kidney',name:'신장 · 겉질',width:10457,height:6839,mpp:1.97694178,maxLevel:5,points:[[5575,5450],[8993,1573]]},
  lung: {key:'lung',name:'폐',width:4481,height:3794,mpp:1.97713086,maxLevel:4,points:[[3002,1935],[1568,2087]]},
  breast: {key:'breast',name:'유방',width:3485,height:4171,mpp:1.97722542,maxLevel:4,points:[[2965,1795],[1220,2836]]},
  coad:{key:'coad',name:'대장 · 종양',width:5760,height:6214,mpp:1.0004,maxLevel:4,points:[[2208, 2610], [3245, 3915]]},
  stad:{key:'stad',name:'위 · 종양',width:4316,height:4511,mpp:1.008116775,maxLevel:4,points:[[1410, 2406], [2719, 2872]]},
  ileum:{key:'ileum',name:'회장 · 표본 2',width:5975,height:4570,mpp:1.977048134,maxLevel:4,points:[[1434, 1066], [4521, 2605]]},
  lihc:{key:'lihc',name:'간 · 종양',width:5500,height:6511,mpp:1.996,maxLevel:4,points:[[1522, 1563], [2530, 4775]]},
  ccrcc:{key:'ccrcc',name:'신장 · 종양',width:3983,height:3279,mpp:1.977172232,maxLevel:3,points:[[1447, 1738], [2549, 1913]]},
  luad:{key:'luad',name:'폐 · 종양',width:4481,height:4082,mpp:1.977130864,maxLevel:4,points:[[2823, 2381], [3316, 1837]]},
  brca:{key:'brca',name:'유방 · 종양',width:8160,height:7214,mpp:1.0004,maxLevel:4,points:[[1931, 3222], [2802, 4569]]},
  ...newScans,
} as const
export const companions={colon:'coad',stomach:'stad',small:'ileum',liver:'lihc',kidney:'ccrcc',lung:'luad',breast:'brca'} as const
export function pairFor(key:ScanKey){
  if(isLibraryKey(key)){
    const {first,other,credit}=descriptions[key]
    return {extra:true,first,other,credit,link:'./wsi/library.html#'+key}
  }
  const base=Object.keys(companions) as (keyof typeof companions)[]
  const first=base.find(k=>k===key||companions[k]===key)!
  const extra=key!==first
  const credit=key==='lihc'||key==='stad'?'TCGA · CC BY 3.0':key==='ccrcc'?'CPTAC · CC BY 3.0':
    (extra?key!=='ileum':key==='colon')?'CPTAC · CC BY 4.0':'GTEx · CC BY 4.0'
  const link=extra?'./wsi/extra.html#'+key:'./wsi/source.html'+(first==='colon'?'':'#gtex')
  return {extra,first,other:extra?first:companions[first],credit,link}
}
export type ScanKey = keyof typeof scans
export function normalForReading(key:ScanKey):ScanKey{
  const base=pairFor(key).first
  return key==='luad'?'alveoli':base==='colon'?'mucosa':base
}
export function scanFor(key:ScanKey='colon'){ return {...scans[key],side:512} }
export const scan=scanFor()
export type Reference = { x:number; y:number; zoom:number; linked:boolean; organ?:ScanKey }
export function landmark(long:boolean,zoom=200,organ?:ScanKey):Reference {
  const [x,y]=scanFor(organ).points[Number(long)]
  return {x,y,zoom,linked:true,...(organ?{organ}:{})}
}
export const nativeWidth=(zoom:number,organ?:ScanKey)=>fieldWidth(zoom)*100/scanFor(organ).mpp
export function bounded(a:Reference):Reference {
  const scan=scanFor(a.organ)
  return {...a,x:clamp(a.x,0,scan.width),y:clamp(a.y,0,scan.height)}
}

// Match physical displacement and field width. The centres are independent
// landmarks: no anatomical registration is implied between two specimens.
export function followModel(r:Reference, before:View, after:View) {
  const pxPerUnit=100/scanFor(r.organ).mpp
  return bounded({...r,x:r.x+(after.u-before.u)*pxPerUnit,y:r.y+(after.v-before.v)*pxPerUnit,zoom:after.zoom})
}
export function followScan(v:View, before:Reference, after:Reference, cut:Cut) {
  const pxPerUnit=100/scanFor(before.organ).mpp
  const {min,max,halfWidth}=section(cut)
  return {u:clamp(v.u+(after.x-before.x)/pxPerUnit,-halfWidth,halfWidth),
    v:clamp(v.v+(after.y-before.y)/pxPerUnit,min,max),zoom:after.zoom}
}

// All scans except the full-resolution colon have an additional 7 × 7 or 9 × 9 native tile window at
// each landmark. Coordinates remain in the overview's calibrated grid.
export const detailSpan=128
export function detailed(key:ScanKey,x:number,y:number) {
  const scan=scans[key]
  const extent=key==='mucosa'||key==='alveoli'?4:3
  return key!=='colon' && x>=0 && y>=0 && x*detailSpan<scan.width && y*detailSpan<scan.height &&
    scan.points.some(([u,v])=>Math.abs(Math.floor(u/detailSpan)-x)<=extent&&Math.abs(Math.floor(v/detailSpan)-y)<=extent)
}
export function tilePlan(r:Reference,w:number,h:number,detailLimit=760) {
  const scan=scanFor(r.organ)
  const span=r.zoom ? nativeWidth(r.zoom,r.organ) : Math.max(scan.width,scan.height*w/h)
  const scale=w/span, left=r.x-span/2, top=r.y-h/(2*scale)
  const z=clamp(Math.ceil(Math.log2(scale))+scan.maxLevel,0,scan.maxLevel)
  const stride=scan.side*2**(scan.maxLevel-z)
  const tiles=[],fine=[]
  // The viewport cap also bounds the simultaneous working set below 64
  // decoded images, even at the boundary between two resolution levels.
  const refine=scan.key!=='colon'&&scale>1.3&&Math.max(w,h)/scale<=detailLimit
  for(let y=Math.max(0,Math.floor(top/stride));y*stride<Math.min(scan.height,top+h/scale);y++) {
    for(let x=Math.max(0,Math.floor(left/stride));x*stride<Math.min(scan.width,left+span);x++) {
      const d=(x+.5-r.x/stride)**2+(y+.5-r.y/stride)**2
      let coarse=!refine
      if(refine) {
        const endX=Math.min((x+1)*stride,scan.width,left+span)
        const endY=Math.min((y+1)*stride,scan.height,top+h/scale)
        for(let j=Math.max(y*4,Math.floor(top/detailSpan));j*detailSpan<endY;j++){
          for(let i=Math.max(x*4,Math.floor(left/detailSpan));i*detailSpan<endX;i++){
            if(!detailed(scan.key,i,j)){coarse=true;continue}
            const d=(i+.5-r.x/detailSpan)**2+(j+.5-r.y/detailSpan)**2
            fine.push({x:i*detailSpan,y:j*detailSpan,stride:detailSpan,key:'detail/'+j+'/'+i,d})
          }
        }
      }
      if(coarse)tiles.push({x:x*stride,y:y*stride,stride,key:z+'/'+y+'/'+x,d})
    }
  }
  const quality:'detail'|'mixed'|'base'=fine.length?(tiles.length?'mixed':'detail'):'base'
  // Where both resolutions overlap, cover the coarse tile with the finer one.
  return {scale,left,top,stride,quality,tiles:tiles.sort((a,b)=>a.d-b.d).concat(fine.sort((a,b)=>a.d-b.d))}
}

// Describe what is visible in each of the two selected fields. Cohort labels
// apply to the scan as a whole, not to each selected tissue fragment.
export const scanNotes:Record<ScanKey,readonly [string,string]>={
  alveoli:['넓게 보면 공기 공간이 이어집니다. 확대해 얇은 폐포중격 속 납작한 핵을 찾으세요.','접힌 상피가 있는 작은 기도와 옆의 적혈구가 찬 혈관을 비교하세요.'],
  mucosa:['표면에서 깊은 쪽으로 나란히 내려가는 곧은 샘과 맑은 술잔세포를 살펴보세요.','원형과 타원형의 샘에서 내강과 옅은 점액, 바깥쪽의 진한 핵을 구별하세요.'],
  wall:['곧은 샘이 있는 점막에서 깊은 쪽으로 이동해 점막근판과 밝은 점막하층을 찾으세요.','더 깊은 곳에서 두꺼운 평활근 다발의 방향과 근육 사이 결합조직을 살펴보세요.'],
  cortex:['분홍색 바탕에 흩어진 작은 핵과 가는 혈관을 찾으세요.','표면에 가까운 영역과 깊은 쪽의 핵 간격을 비교하세요.'],
  gbm:['옅은 조직 사이에서 핵의 간격과 크기를 비교하세요.','조직 가장자리의 빈 공간 사이로 길쭉한 핵을 찾으세요. 이 시야만으로 괴사를 판정할 수 없습니다.'],
  skin:['짙은 관 모양 구조와 주변의 밝은 지방 공간을 구분하세요.','저배율에서 표피 아래 붉은 섬유 다발을 살펴보세요. 중심부의 초점이 흐려 핵의 세부는 평가하기 어렵습니다.'],
  melanoma:['비스듬한 진한 띠를 따라가며 주변 세포의 핵과 갈색 과립을 구분하세요.','둥근 핵의 크기와 핵 주변 세포질의 폭을 비교하세요.'],
  thyroid:['붉은 콜로이드를 둘러싼 소포 상피의 핵을 찾으세요.','큰 소포의 경계를 따라 얇고 납작한 상피와 콜로이드 사이의 틈을 살펴보세요.'],
  thca:['큰 소포와 작은 소포의 상피 배열을 비교하세요.','작은 소포 사이에서 핵의 밀도를 보세요. 이 시야의 소포 모양만으로 침윤 여부를 알 수 없습니다.'],
  pancreas:['저배율에서 짙은 소엽 경계를 보세요. 확대하면 가운데 밝은 지방세포와 얇은 격막이 보입니다.','작은 내강을 둘러싼 샘꽈리 세포의 진한 핵과 세포질을 구별하세요.'],
  pda:['세포가 모여 작은 틈을 이루는 부분과 주변의 넓은 섬유성 기질을 비교하세요.','분홍색 섬유 다발 사이의 가는 핵을 찾으세요. 이 시야는 샘보다 기질이 두드러집니다.'],
  prostate:['굴곡진 샘 내강과 둘레의 상피를 구분하세요.','옆 샘과 사이를 채운 붉은 기질의 두께를 비교하세요.'],
  prad:['짙게 모인 핵 사이의 작은 틈과 내강을 살펴보세요.','나란히 늘어선 샘 사이의 기질이 얼마나 남아 있는지 비교하세요.'],
  bladder:['다발 사이의 흰 틈을 찾으세요. 상피가 이어지는 진짜 내강인지 가장자리를 확인하세요.','다발이 길게 잘린 부분과 가로로 잘린 부분을 비교하세요.'],
  blca:['조직 가장자리와 안쪽에서 세포 밀도를 비교하세요.','유두처럼 접힌 상피의 두께와 핵의 크기 차이를 비교하세요. 이곳은 깊은 경계가 보이지 않습니다.'],
  ovary:['작은 핵들이 모인 기질 속에서 붉은 혈관을 찾으세요.','조직 가장자리에서 섬유와 핵이 놓인 방향을 살펴보세요.'],
  ovca:['세포가 여러 겹으로 겹쳐 보이는 부분과 틈을 비교하세요.','옅은 기질과 맞닿은 진한 핵의 배열을 따라가세요.'],
  uterus:['세포가 조밀한 내막 기질과 둥근 샘을 구별하세요.','여러 내막샘의 크기와 내강 모양을 비교하세요.'],
  ucec:['좁은 틈을 사이에 둔 샘을 보세요. 저배율에서 짙고 굵은 선은 절편이 접힌 곳일 수 있습니다.','길게 이어지는 분홍색 다발에서 방추형 핵을 찾으세요.'],
  esophagus:['점막 표면의 세포층과 아래의 밝은 결합조직을 구별하세요.','점막을 따라 바닥 쪽과 표면 쪽의 핵 간격을 비교하세요.'],
  esca:['진하게 염색된 상피의 접힌 가장자리를 따라가세요.','밝은 기질과 맞닿은 세포층의 두께를 비교하세요.'],
  cerebellum:['작은 핵이 빽빽한 과립층과 옅은 분자층의 경계를 찾으세요.','짙은 과립층을 따라 옅은 부분으로 이동하세요. 절편의 흰 틈과 실제 층 경계를 구분하세요.'],
  spleen:['작고 진한 핵들이 모인 곳과 붉은 부분의 색을 비교하세요.','붉은 혈구가 모인 공간과 그 사이 진한 핵을 구별하세요.'],
  thyroiditis:['소포 사이 작은 핵을 찾고, 핵이 모인 부분과 얇은 부분을 비교하세요. 이곳에는 소포가 주로 보입니다.','소포의 크기와 소포 사이에 모인 핵의 밀도를 비교하세요.'],
  pancreatitis:['샘꽈리 경계와 소엽 사이 분홍색 중격의 폭을 비교하세요.','샘꽈리 사이의 작은 핵과 틈이 두드러지는 곳을 찾으세요.'],
  prostatitis:['근육 다발 아래 작은 핵들이 조밀하게 모인 범위를 확인하세요.','주름진 샘 상피와 주변 기질의 색을 비교하세요.'],
  esophagitis:['두꺼운 상피 아래에 모인 작고 짙은 핵을 찾으세요.','편평상피 안으로 뻗은 가는 결합조직 유두를 찾고, 기저층에서 표면으로 갈수록 핵이 어떻게 바뀌는지 보세요.'],
  bph:['저배율에서 불규칙한 샘의 윤곽을 추적하세요. 내강에 떨어진 세포와 벽에 붙어 있는 상피를 구별하세요.','샘을 둘러싼 두꺼운 섬유근성 기질을 살펴보세요.'],
  myoma:['분홍색 다발 사이 작은 핵이 모인 부분을 보세요. 주변의 길쭉한 핵과 크기와 모양을 비교하세요.','서로 교차하는 분홍색 다발을 따라가며 길게 잘린 부분과 짧게 잘린 부분을 구별하세요.'],
  adenoma:['점막 돌기의 분홍색 중심부와 진한 상피를 비교하세요.','길쭉한 핵들이 겹쳐 보이는 곳과 밝은 세포질을 구별하세요.'],
  goiter:['서로 크기가 다른 소포 안에서 콜로이드의 경계를 보세요.','큰 소포 틈새에 모인 작은 소포의 모양을 비교하세요.'],
  colon:['둥근 샘의 중심과 가장자리의 짙은 핵을 구분하세요.','길게 이어지는 샘 내강을 따라가며 벽 두께를 비교하세요.'],
  stomach:['위샘의 둥근 단면과 가는 기질을 찾고 샘 속에서 붉은 과립이 많은 세포를 보세요.','저배율에서 긴 위샘의 방향을 보세요. 확대해 둥근 핵과 분홍색 세포질이 풍부한 벽세포를 찾으세요.'],
  small:['융모의 둥근 끝에서 표면의 상피와 그 안쪽 고유판의 핵을 구분하세요.','짙은 작은 핵들이 모인 곳과 옅은 기질을 비교하세요.'],
  liver:['간세포가 이루는 줄과 그 사이 좁은 혈관을 구별하세요.','다각형 간세포의 넓은 세포질과 둥근 핵을 찾고, 간세포 사이 가느다란 공간을 따라가세요.'],
  kidney:['세뇨관 단면을 지나 사구체를 찾으세요. 둥근 바깥 경계 안쪽으로 모세혈관 다발을 따라가세요.','저배율에서 주변의 세뇨관을, 고배율에서 혈관 안을 채운 무핵 적혈구를 보세요.'],
  lung:['빈 폐포 공간을 둘러싼 가는 중격을 따라가세요.','공간을 나누는 벽의 두께와 그 안의 붉은 혈구를 비교하세요.'],
  breast:['지방조직 사이의 진한 섬유조직을 찾고 중앙의 관 내강을 둘러싼 상피를 확인하세요.','벌집처럼 맞닿은 지방세포와 가는 혈관을 찾으세요.'],
  coad:['진한 상피 띠를 확대하세요. 길쭉한 핵들이 서로 다른 높이에 놓여 겹쳐 보이는 부분을 찾으세요.','불규칙한 샘의 내강과 주변의 옅은 섬유성 기질을 따라가세요.'],
  stad:['조밀한 핵 사이로 꺾여 이어지는 붉은 혈관을 찾으세요.','세포의 크기와 핵 주변의 밝은 공간을 비교하세요.'],
  ileum:['접히거나 떨어진 점막 조각이 섞여 있습니다. 이어진 상피와 절편의 끊어진 끝을 구별하세요.','옅고 성긴 기질 속에서 붉은 혈구와 짙은 핵을 찾으세요. 잘 보존된 융모와 비교해 보세요.'],
  lihc:['붉은 실질과 작은 밝은 공간이 섞인 부분을 확대하세요.','둥근 빈 공간의 크기와 가장자리로 밀린 핵의 위치를 보세요. 빈 공간만으로 성분을 확정할 수 없습니다.'],
  ccrcc:['옅은 세포질과 붉은 띠가 이어지는 방향을 보세요. 전장에서 세포가 밀집한 곳도 찾으세요.','혈액이 모인 부분과 옆 조직의 경계를 보세요. 이 시야는 남아 있는 세포가 적어 종양의 아형을 판단하기 어렵습니다.'],
  luad:['짙은 세포 집단과 주변의 옅은 기질 경계를 따라가세요.','분홍색 기질 속에서 진한 세포가 모여 있는 영역을 비교하세요.'],
  brca:['짙은 세포 군집의 작은 내강과 바깥 섬유조직의 경계를 따라가세요.','분홍색 섬유 다발 속 길쭉한 핵의 방향을 보세요. 기질만 보이는 시야에서 침윤을 판단하지 마세요.'],
}

// One ring around the visible tiles, ranked from the viewport centre.
// Never speculate outside the published resolution level or a native window.
export function nearby(key:ScanKey,plan:ReturnType<typeof tilePlan>,limit:number) {
  const {width,height}=scans[key]
  const visible=new Set(plan.tiles.map(t=>t.key))
  const ranked=new Map<string,number>()
  for(const tile of plan.tiles){
    const {stride}=tile
    const level=tile.key.split('/')[0]
    for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){
      const x=tile.x/stride+dx,y=tile.y/stride+dy
      if(x<0||y<0||x*stride>=width||y*stride>=height)continue
      if(level==='detail'&&!detailed(key,x,y))continue
      const id=level+'/'+y+'/'+x
      if(!visible.has(id)&&!ranked.has(id))ranked.set(id,tile.d)
    }
  }
  return Array.from(ranked).sort((a,b)=>a[1]-b[1]).slice(0,limit).map(([id])=>id)
}
