import { clamp, section, type Cut, type View } from './anatomy.ts'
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
} as const
export const companions={colon:'coad',stomach:'stad',small:'ileum',liver:'lihc',kidney:'ccrcc',lung:'luad',breast:'brca'} as const
export function pairFor(key:ScanKey){
  const base=Object.keys(companions) as (keyof typeof companions)[]
  const first=base.find(k=>k===key||companions[k]===key)!
  const extra=key!==first
  const credit=key==='lihc'||key==='stad'?'TCGA · CC BY 3.0':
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

// All scans except the full-resolution colon have an additional 7 × 7 native tile window at
// each landmark. Coordinates remain in the overview's calibrated grid.
export const detailSpan=128
export function detailed(key:ScanKey,x:number,y:number) {
  const scan=scans[key]
  return key!=='colon' && x>=0 && y>=0 && x*detailSpan<scan.width && y*detailSpan<scan.height &&
    scan.points.some(([u,v])=>Math.abs(Math.floor(u/detailSpan)-x)<=3&&Math.abs(Math.floor(v/detailSpan)-y)<=3)
}
export function tilePlan(r:Reference,w:number,h:number) {
  const scan=scanFor(r.organ)
  const span=r.zoom ? nativeWidth(r.zoom,r.organ) : Math.max(scan.width,scan.height*w/h)
  const scale=w/span, left=r.x-span/2, top=r.y-h/(2*scale)
  const z=clamp(Math.ceil(Math.log2(scale))+scan.maxLevel,0,scan.maxLevel)
  const stride=scan.side*2**(scan.maxLevel-z)
  const tiles=[],fine=[]
  // The viewport cap also bounds the simultaneous working set below 64
  // decoded images, even at the boundary between two resolution levels.
  const refine=scan.key!=='colon'&&scale>1.3&&Math.max(w,h)/scale<=760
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
  const quality=fine.length?(tiles.length?'mixed':'detail'):'base'
  // Where both resolutions overlap, cover the coarse tile with the finer one.
  return {scale,left,top,stride,quality,tiles:tiles.sort((a,b)=>a.d-b.d).concat(fine.sort((a,b)=>a.d-b.d))}
}

// Describe what is visible in each of the two selected fields. Cohort labels
// apply to the scan as a whole, not to each selected tissue fragment.
export const scanNotes:Record<ScanKey,readonly [string,string]>={
  colon:['둥근 샘의 중심과 가장자리의 짙은 핵을 구분하세요.','길게 이어지는 샘 내강을 따라가며 벽 두께를 비교하세요.'],
  stomach:['점막 표면에서 위오목이 시작되는 방향을 확인하세요.','길게 늘어선 분홍색 샘과 작은 내강을 찾으세요.'],
  small:['점막 돌기의 표면과 그 사이 공간을 구분하세요.','짙은 작은 핵들이 모인 곳과 옅은 기질을 비교하세요.'],
  liver:['간세포가 이루는 줄과 그 사이 좁은 혈관을 구별하세요.','붉게 보이는 간세포판 사이의 빈 공간을 따라가세요.'],
  kidney:['사구체 다발과 세관 단면을 비교하세요.','둥근 세관의 내강을 찾고 주변의 작은 핵을 살펴보세요.'],
  lung:['빈 폐포 공간을 둘러싼 가는 중격을 따라가세요.','공간을 나누는 벽의 두께와 그 안의 붉은 혈구를 비교하세요.'],
  breast:['유관과 그 주변을 둘러싼 기질을 비교하세요.','벌집처럼 맞닿은 지방세포와 가는 혈관을 찾으세요.'],
  coad:['길게 이어진 짙은 상피 띠와 그 사이의 밝은 틈을 비교하세요.','불규칙한 샘의 내강과 주변의 옅은 섬유성 기질을 따라가세요.'],
  stad:['조밀한 핵 사이로 꺾여 이어지는 붉은 혈관을 찾으세요.','세포의 크기와 핵 주변의 밝은 공간을 비교하세요.'],
  ileum:['얇은 조직 주름이 갈라지는 위치와 끝부분을 살펴보세요.','나란히 놓인 점막 돌기의 가장자리와 중심을 비교하세요.'],
  lihc:['붉은 실질과 작은 밝은 공간이 섞인 부분을 확대하세요.','둥근 빈 공간의 크기와 남아 있는 세포의 배열을 관찰하세요.'],
  ccrcc:['긴 띠 모양의 조직 사이로 밝은 공간이 이어지는 방향을 찾으세요.','붉은 혈액이 모인 부분과 주변의 옅은 조직을 구별하세요.'],
  luad:['짙은 세포 집단과 주변의 옅은 기질 경계를 따라가세요.','분홍색 기질 속에서 진한 세포가 모여 있는 영역을 비교하세요.'],
  brca:['짙은 핵이 모여 있는 부분과 작은 틈을 살펴보세요.','길쭉한 핵이 섬유 다발을 따라 놓인 방향을 확인하세요.'],
}
