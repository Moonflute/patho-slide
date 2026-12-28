// A 2D trace constrains x and y. Thickness, corrugation and the number,
// shape and depth of particles are illustrative, never measured quantities.
import {spline,traces} from './traces.ts'
import type {Family} from './samples.ts'

export const radius=1.16
type Profile={
  tint:number[] // cytoplasm, chromatin, granules, secondary granules
  shell:number;core:number;reach:number;folds:number
  count:number;small:number;large:number;seed:number
}
export const profiles:Record<Family,Profile>={
  neutrophil:{tint:[0xecd4dc,0x522a82,0xc17b9d,0x904282],shell:.77,core:.344,reach:.28,folds:1.12,count:1100,small:.011,large:.034,seed:1812},
  eosinophil:{tint:[0xeac6be,0x562c8c,0xe77863,0xb74865],shell:.78,core:.425,reach:.433,folds:.91,count:670,small:.038,large:.071,seed:4230},
  basophil:{tint:[0xdcb9df,0x6c4893,0x482276,0x773696],shell:.75,core:.355,reach:.323,folds:.98,count:540,small:.038,large:.076,seed:9923},
  lymphocyte:{tint:[0x97bcde,0x714086,0xa8619b,0x7655a3],shell:.825,core:.655,reach:.755,folds:.57,count:18,small:.018,large:.037,seed:7777},
  monocyte:{tint:[0xa7bcd0,0x925d9a,0xce94b9,0xb77eab],shell:.71,core:.427,reach:.485,folds:1.28,count:540,small:.011,large:.03,seed:7129},
  ig:{tint:[0xc2aedc,0x88539a,0xac5489,0x873d7d],shell:.77,core:.561,reach:.645,folds:.72,count:610,small:.018,large:.046,seed:4938},
  erythroblast:{tint:[0xdca5c0,0x512969,0x7c3d8d,0x7c3d8d],shell:.66,core:.399,reach:.49,folds:.55,count:0,small:0,large:0,seed:229},
  platelet:{tint:[0xc3b8e4,0x714086,0x904485,0x633694],shell:.429,core:0,reach:.2,folds:0,count:146,small:.038,large:.098,seed:719},
}
export type Builder={
  memory:WebAssembly.Memory
  geometryBytes:(n:number,particles:number)=>number
  workBytes:(n:number)=>number
  assemble:(config:number,dst:number,particles:number)=>number
}

export function grow(memory:WebAssembly.Memory,bytes:number){
  if(bytes>memory.buffer.byteLength)memory.grow(Math.ceil((bytes-memory.buffer.byteLength)/65536))
}

export function assemble(lib:Builder,k:Family,n:65|193,ptr:number,seeds?:Float32Array){
  const {memory}=lib
  const p=profiles[k],t=traces[k],[cx,cy,r]=t.center
  const unit=(n-1)/(2*radius)
  const interpolate=(line:number[])=>spline(line).map((v,i)=>(radius+(v-(i%2?cy:cx))/r)*unit)
  const outer=interpolate(t.outline),inner=interpolate(t.nucleus)
  const model=new Float64Array([
    n,radius,p.seed,p.shell,p.core,p.reach,p.folds,p.count,p.small,p.large,
    +(k==='monocyte'),+(k==='platelet'),outer.length/2,inner.length/2,...p.tint,+(k==='basophil'),0,
    ...outer,...inner])
  if(model.length>4116||!model.every(Number.isFinite))throw Error('Invalid cell trace')
  const space=lib.geometryBytes(n,p.count)
  const config=Math.ceil((ptr+space+lib.workBytes(n))/8)*8
  grow(memory,config+model.byteLength)
  const particles=ptr+40+16*n*n
  if(seeds){
    if(seeds.length!==6*p.count)throw Error('Unexpected particle count')
    new Float32Array(memory.buffer,particles,seeds.length).set(seeds)
  }
  new Float64Array(memory.buffer,config,model.length).set(model)
  const end=lib.assemble(config,ptr,seeds?seeds.length/6:-1)
  const head=new Uint32Array(memory.buffer,ptr,10)
  if(head[0]!==n||head[5]!==p.count||end>ptr+space)throw Error('Invalid cell surface')
  return {end,ptr,particles,bytes:Math.max(head[6],head[8])*24}
}
