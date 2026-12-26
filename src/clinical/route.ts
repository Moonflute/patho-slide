import {markerSize,markerImages,type Marker} from './fields.ts'
import {marker,sets} from './notes.ts'

export type Lens={x:number;y:number;scale:number;turn:number}
export const initialView:Lens={x:0,y:0,turn:0,scale:.59}
export type Comparison={
  ids:Marker[];active:number;field:number;only:number;sync:boolean;aligned:boolean;poses:Lens[];q:number
}
const clamp=(x:number,min:number,max:number)=>Math.min(max,Math.max(min,x))
const rounded=(x:number,digits:number)=>Number(x.toFixed(digits))
function encode({x,y,scale,turn}:Lens){
  return [rounded(x,1),rounded(y,1),rounded(scale,5),rounded(turn,2)].join(',')
}
const reset=encode(initialView)

// In a linked view the shared center must remain inside every source crop.
// The sections have distinct orientations, so their common area isn't square.
export function bounded(lens:Lens,ids:Marker[],aligned:boolean):Lens{
  const {x,y,scale,turn}=lens
  let reach=0
  for(const id of ids){
    const a=aligned?markerImages[id].angle*Math.PI/180:0
    const c=Math.cos(a),s=Math.sin(a)
    reach=Math.max(reach,Math.abs(c*x+s*y),Math.abs(c*y-s*x))
  }
  const k=reach>markerSize*.49?markerSize*.49/reach:1
  return {x:x*k,y:y*k,scale:clamp(scale,.12,4),turn:turn%360}
}
function parse(s:string|undefined,ids:Marker[],aligned:boolean){
  if(!s||!/^[-.,\d]+$/.test(s))return initialView
  const parts=s.split(',')
  if(parts.length!==4||parts.some(p=>!p||!Number.isFinite(+p)||Math.abs(+p)>1e6))return initialView
  const [x,y,scale,turn]=parts.map(Number)
  return bounded({x,y,scale,turn},ids,aligned)
}
function slot(s:string|undefined,min:number,max:number,def:number){
  return s&&/^\d$/.test(s)&&+s>=min&&+s<=max?+s:def
}
export function readPanel(path:string):Comparison{
  const [,first='',position,index,flags='',cameras='']=path.slice(0,512).split('/')
  const k=marker(first)
  const simple:Marker[]=k==='he'?['cd20','he']:['he',k]
  const keys=first.split('~')
  const valid=[1,2,4].includes(keys.length)&&keys.every(v=>Object.hasOwn(markerImages,v))&&new Set(keys).size===keys.length
  if(position===undefined||!valid){
    return {ids:simple,active:1,field:0,only:-1,sync:true,aligned:true,poses:Array(4).fill(initialView),q:-1}
  }
  const ids=keys as Marker[]
  const field=slot(position,0,3,1)-1,active=slot(index,1,ids.length,1)-1
  const options=/^[si]r?f?(?:q\d)?$/.test(flags)?flags:'s'
  const sync=!options.startsWith('i'),aligned=!options.includes('r'),only=options.includes('f')?active:-1
  const q=slot(/q(\d)$/.exec(options)?.[1],1,sets.length,0)-1
  const parts=cameras.split('~')
  const poses:Lens[]=Array(4).fill(initialView)
  if(field>=0){
    if(sync)poses.fill(parse(parts[0],ids,aligned))
    else ids.forEach((k,i)=>poses[i]=parse(parts[i],[k],aligned))
  }
  return {ids,field,active,only,sync,aligned,q,poses}
}

export function panelPath({ids,active,field,only,sync,aligned,q,poses}:Comparison){
  const flags=(sync?'s':'i')+(aligned?'':'r')+(only===-1?'':'f')+(q<0?'':'q'+(q+1))
  const cameras=(sync?[poses[active]]:poses.slice(0,ids.length)).map(encode)
  const simple=field===0&&flags==='s'&&cameras[0]===reset&&ids.length===2&&active===1
  if(simple&&(ids[0]==='he'||(ids[0]==='cd20'&&ids[1]==='he')))return 'panel/'+ids[1]
  const base=['panel',ids.join('~'),field+1,active+1,flags].join('/')
  return field<0||cameras.every(v=>v===reset)?base:base+'/'+cameras.join('~')
}
