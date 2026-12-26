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
  alveoli:['열린 공기 공간 사이의 폐포중격과 그 안의 적혈구를 확인하세요.','접힌 상피로 둘러싸인 작은 기도와 그 옆 혈관의 벽을 비교하세요.'],
  mucosa:['표면에서 깊은 쪽으로 나란히 내려가는 곧은 샘과 맑은 술잔세포를 살펴보세요.','원형과 타원형의 샘에서 내강과 옅은 점액, 바깥쪽의 진한 핵을 구별하세요.'],
  wall:['점막, 얇은 점막근판과 그 아래 밝은 점막하층의 경계를 따라가세요.','더 깊은 곳에서 두꺼운 평활근 다발의 방향과 근육 사이 결합조직을 살펴보세요.'],
  cortex:['분홍색 바탕에 흩어진 작은 핵과 가는 혈관을 찾으세요.','표면에 가까운 영역과 깊은 쪽의 핵 간격을 비교하세요.'],
  gbm:['옅은 조직 사이에서 핵의 간격과 크기를 비교하세요.','조직 가장자리에서 진한 핵들이 이어지는 방향을 확인하세요.'],
  skin:['짙은 관 모양 구조와 주변의 밝은 지방 공간을 구분하세요.','진피의 붉은 섬유 다발과 길쭉한 핵을 살펴보세요.'],
  melanoma:['핵이 모인 띠와 그 사이의 가는 분홍색 결합조직을 찾으세요.','둥근 핵의 크기와 핵 주변 세포질의 폭을 비교하세요.'],
  thyroid:['붉은 콜로이드를 둘러싼 소포 상피의 핵을 찾으세요.','크고 작은 소포 사이의 얇은 벽을 따라가세요.'],
  thca:['큰 소포와 작은 소포의 상피 배열을 비교하세요.','소포 사이에 핵이 촘촘히 모이는 곳을 확대해 보세요.'],
  pancreas:['짙은 샘꽈리 사이로 들어가는 결합조직과 지방세포를 찾으세요.','소엽을 나누는 가는 분홍색 중격을 따라가세요.'],
  pda:['섬유 다발과 세포가 모여 있는 경계를 찾으세요.','옅은 분홍색 기질 안에서 길쭉한 핵의 방향을 비교하세요.'],
  prostate:['굴곡진 샘 내강과 둘레의 상피를 구분하세요.','옆 샘과 사이를 채운 붉은 기질의 두께를 비교하세요.'],
  prad:['짙게 모인 핵 사이의 작은 틈과 내강을 살펴보세요.','나란히 늘어선 샘 사이의 기질이 얼마나 남아 있는지 비교하세요.'],
  bladder:['평활근 다발을 따라 길쭉한 핵을 찾으세요.','다발이 길게 잘린 부분과 가로로 잘린 부분을 비교하세요.'],
  blca:['조직 가장자리와 안쪽에서 세포 밀도를 비교하세요.','짙은 세포층이 감싸는 밝은 공간의 윤곽을 따라가세요.'],
  ovary:['작은 핵들이 모인 기질 속에서 붉은 혈관을 찾으세요.','조직 가장자리에서 섬유와 핵이 놓인 방향을 살펴보세요.'],
  ovca:['세포가 여러 겹으로 겹쳐 보이는 부분과 틈을 비교하세요.','옅은 기질과 맞닿은 진한 핵의 배열을 따라가세요.'],
  uterus:['세포가 조밀한 내막 기질과 둥근 샘을 구별하세요.','여러 내막샘의 크기와 내강 모양을 비교하세요.'],
  ucec:['좁은 공간을 사이에 둔 짙은 샘 구조의 간격을 비교하세요.','길게 이어지는 분홍색 다발에서 방추형 핵을 찾으세요.'],
  esophagus:['점막 표면의 세포층과 아래의 밝은 결합조직을 구별하세요.','점막을 따라 바닥 쪽과 표면 쪽의 핵 간격을 비교하세요.'],
  esca:['진하게 염색된 상피의 접힌 가장자리를 따라가세요.','밝은 기질과 맞닿은 세포층의 두께를 비교하세요.'],
  cerebellum:['작은 핵이 빽빽한 과립층과 옅은 분자층의 경계를 찾으세요.','층이 굽는 부분에서 세포 밀도의 변화를 따라가세요.'],
  spleen:['작고 진한 핵들이 모인 곳과 붉은 부분의 색을 비교하세요.','붉은 혈구가 모인 공간과 그 사이 진한 핵을 구별하세요.'],
  thyroiditis:['소포 사이 기질에서 작은 자주색 핵이 모인 자리를 찾으세요.','소포의 크기와 소포 사이에 모인 핵의 밀도를 비교하세요.'],
  pancreatitis:['샘꽈리 경계와 소엽 사이 분홍색 중격의 폭을 비교하세요.','샘꽈리 사이의 작은 핵과 틈이 두드러지는 곳을 찾으세요.'],
  prostatitis:['근육 다발 아래 작은 핵들이 조밀하게 모인 범위를 확인하세요.','주름진 샘 상피와 주변 기질의 색을 비교하세요.'],
  esophagitis:['두꺼운 상피 아래에 모인 작고 짙은 핵을 찾으세요.','상피 아래로 뻗는 돌기와 기질의 경계를 따라가세요.'],
  bph:['불규칙하게 확장된 샘과 안쪽으로 돌출된 주름을 찾으세요.','샘을 둘러싼 두꺼운 섬유근성 기질을 살펴보세요.'],
  myoma:['분홍색 다발 안에 뻗은 긴 핵의 방향을 비교하세요.','서로 다른 방향으로 교차하는 평활근 다발을 따라가세요.'],
  adenoma:['점막 돌기의 분홍색 중심부와 진한 상피를 비교하세요.','길쭉한 핵들이 겹쳐 보이는 곳과 밝은 세포질을 구별하세요.'],
  goiter:['서로 크기가 다른 소포 안에서 콜로이드의 경계를 보세요.','큰 소포 틈새에 모인 작은 소포의 모양을 비교하세요.'],
  colon:['둥근 샘의 중심과 가장자리의 짙은 핵을 구분하세요.','길게 이어지는 샘 내강을 따라가며 벽 두께를 비교하세요.'],
  stomach:['촘촘한 위샘의 단면과 그 사이의 가는 분홍색 기질을 구분하세요.','길게 늘어선 분홍색 샘과 작은 내강을 찾으세요.'],
  small:['점막 돌기의 표면과 그 사이 공간을 구분하세요.','짙은 작은 핵들이 모인 곳과 옅은 기질을 비교하세요.'],
  liver:['간세포가 이루는 줄과 그 사이 좁은 혈관을 구별하세요.','붉게 보이는 간세포판 사이의 빈 공간을 따라가세요.'],
  kidney:['사구체 다발과 세관 단면을 비교하세요.','둥근 세관의 내강을 찾고 주변의 작은 핵을 살펴보세요.'],
  lung:['빈 폐포 공간을 둘러싼 가는 중격을 따라가세요.','공간을 나누는 벽의 두께와 그 안의 붉은 혈구를 비교하세요.'],
  breast:['밝은 지방조직과 그 사이의 붉은 섬유성 조직을 비교하세요.','벌집처럼 맞닿은 지방세포와 가는 혈관을 찾으세요.'],
  coad:['길게 이어진 짙은 상피 띠와 그 사이의 밝은 틈을 비교하세요.','불규칙한 샘의 내강과 주변의 옅은 섬유성 기질을 따라가세요.'],
  stad:['조밀한 핵 사이로 꺾여 이어지는 붉은 혈관을 찾으세요.','세포의 크기와 핵 주변의 밝은 공간을 비교하세요.'],
  ileum:['얇은 조직 주름이 갈라지는 위치와 끝부분을 살펴보세요.','나란히 놓인 점막 돌기의 가장자리와 중심을 비교하세요.'],
  lihc:['붉은 실질과 작은 밝은 공간이 섞인 부분을 확대하세요.','둥근 빈 공간의 크기와 남아 있는 세포의 배열을 관찰하세요.'],
  ccrcc:['옅은 세포질과 붉은 띠가 이어지는 방향을 보세요. 전장에서 세포가 밀집한 곳도 찾으세요.','붉은 혈액이 모인 부분과 주변의 옅은 조직을 구별하세요.'],
  luad:['짙은 세포 집단과 주변의 옅은 기질 경계를 따라가세요.','분홍색 기질 속에서 진한 세포가 모여 있는 영역을 비교하세요.'],
  brca:['짙은 핵이 모여 있는 부분과 작은 틈을 살펴보세요.','길쭉한 핵이 섬유 다발을 따라 놓인 방향을 확인하세요.'],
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
