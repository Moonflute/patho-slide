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
} as const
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

// The six GTEx scans have an additional 7 × 7 native tile window at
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
