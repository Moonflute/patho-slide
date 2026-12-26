import type {Registration} from './comparison.ts'
import {structures,type Pdb} from './structures.ts'
import {caption} from './pockets.ts'

export type Atom=[serial:number,residueIndex:number,element:string,name:string,x:number,y:number,z:number,neighbors:number,occupancy:number,alt:string]
export type Residue=[chain:string,number:number,name:string,group:number,secondary:number]
export type Vec=[number,number,number]
export type Pair=[number,number]
export type Model={
  code:Pdb
  version:1
  residues:Residue[]
  atoms:Atom[]
  transform:[number[],Vec,number]
  bonds:Pair[]
  pairs:Pair[]
}
export const distance=(a:Atom,b:Atom)=>Math.hypot(a[4]-b[4],a[5]-b[5],a[6]-b[6])/1000
export function measure(model:Model,[i,j]:Pair){return distance(model.atoms[i],model.atoms[j])}
export function identify(model:Model,i:number){
  const atom=model.atoms[i],[chain,id,code]=model.residues[atom[1]]
  return caption([chain,id,code,atom[3]])
}
export function sitePair(model:Model,i:number){return model.pairs[i]??model.pairs[0]}
export const transform=(mat:readonly number[],[x,y,z]:Vec):Vec=>[
  mat[0]*x+mat[1]*y+mat[2]*z,
  mat[3]*x+mat[4]*y+mat[5]*z,
  mat[6]*x+mat[7]*y+mat[8]*z,
]
export const diff=(a:Vec,b:Vec):Vec=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const plus=(a:Vec,b:Vec):Vec=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
export const times=([x,y,z]:Vec,k:number):Vec=>[x*k,y*k,z*k]
export const mid=(a:Vec,b:Vec)=>times(plus(a,b),.5)
export function position(atom:Atom,alignment?:Registration):Vec{
  const p:Vec=[atom[4]/1000,atom[5]/1000,atom[6]/1000]
  if(!alignment)return p
  const q=transform(alignment.rotate,p)
  return [q[0]+alignment.translate[0],q[1]+alignment.translate[1],q[2]+alignment.translate[2]]
}
export function ribbonPoint(m:Model,i:number):Vec{
  const [matrix,origin,scale]=m.transform
  return times(diff(transform(matrix,position(m.atoms[i])),origin),scale)
}

const cache=new Map<Pdb,Model>()
export async function fetchModel(code:Pdb,signal:AbortSignal):Promise<Model>{
  const fromCache=cache.get(code)
  if(fromCache){cache.delete(code);cache.set(code,fromCache);return fromCache}
  const r=await fetch('./specimens/atoms-'+code+'.vol',{signal})
  if(!r.ok||!r.body)throw new Error('Coordinate file unavailable')
  const m:Model=await new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).json()
  if(m.code!==code||m.version!==1||m.atoms.length!==structures[code].count||m.pairs.length!==3)
    throw new Error('Coordinate version mismatch')
  signal.throwIfAborted()
  if(cache.size>=2)cache.delete(cache.keys().next().value!)
  cache.set(code,m)
  return m
}

export const colors:Record<string,number>={
  C:0x64d0c7,N:0x6896ff,O:0xf56960,S:0xfad04c,P:0xff9c3b,MG:0x92e176,ZN:0xb9c6e1,NA:0xb59bff,CA:0x99e4af,CL:0x8cdc61,F:0xb2f1a6,
}
const carbon=[0,colors.C,0xffcd83,0xaab7fd]
// Approximate display radii in Å. These are not solvent-accessible surfaces.
const radii:Record<string,number>={
  C:1.70,N:1.55,O:1.52,S:1.80,P:1.80,MG:1.20,ZN:1.22,NA:1.36,CA:1.38,CL:1.75,F:1.47,
}
export function pigment(m:Model,id:number){
  const p=m.atoms[id]
  return p[2]==='C'?carbon[m.residues[p[1]][3]]:colors[p[2]]??0xbbbec9
}

export type Scope='pair'|'near'|'shell'
export type RenderStyle='ball'|'space'|'stick'
export type Ball={id:number;xyz:Vec;r:number;color:number;shade:number}
export type Rod={a:number;b:number;r:number}
export type Shapes={balls:Ball[];rods:Rod[]}
export type SiteScene=Shapes&{
  model:Model
  pair:Pair
  center:Vec
  span:number
}
export function localScene(model:Model,index:number,scope:Scope,style:RenderStyle,registered?:Registration):SiteScene{
  const {atoms,bonds}=model
  const pair=sitePair(model,index)
  const a=atoms[pair[0]],b=atoms[pair[1]]
  const center=mid(position(a,registered),position(b,registered))
  // Keep whole selected residues. Pick neighbours spatially so the observed
  // pair can still be read in dense pockets. No fictitious capping bonds.
  const cutoff=scope==='pair'?0:scope==='near'?4.2:6.5
  const core=(p:Atom)=>p[1]===a[1]||p[1]===b[1]
  // Include one covalent neighbour beyond the cutoff. A shell atom cut
  // away from its parent would otherwise look like an isolated ion.
  const keep=new Uint8Array(atoms.length)
  for(let i=0;i<atoms.length;i++){
    const p=atoms[i]
    if(core(p))keep[i]=2
    else if(cutoff>0&&Math.min(distance(p,a),distance(p,b))<=cutoff)keep[i]=1
  }
  if(cutoff)for(const [i,j] of bonds){
    if(keep[i]===1&&!keep[j])keep[j]=3
    if(keep[j]===1&&!keep[i])keep[i]=3
  }
  const balls:Ball[]=[],rods:Rod[]=[]
  const lut=new Map<number,number>()
  for(let id=0;id<atoms.length;id++){
    const p=atoms[id],target=pair.includes(id),active=core(p)
    if(!keep[id])continue
    const common=p[2]==='C'||p[2]==='N'||p[2]==='O'
    const space=style==='space',line=style==='stick'
    const r=space?(radii[p[2]]||1.65):target?(common?.59:.78):
      active?(line?.21:common?.39:.50):(line?.11:common?.19:.28)
    lut.set(id,balls.length)
    const shade=Math.max(.74,1.07-p[7]*.003)*(active||space?1:keep[id]===3?.45:.61)
    balls.push({id,xyz:position(p,registered),r,color:pigment(model,id),shade})
  }
  if(style!=='space')for(const [i,j] of bonds){
    const u=lut.get(i),v=lut.get(j)
    if(u===undefined||v===undefined)continue
    rods.push({a:u,b:v,r:core(atoms[i])&&core(atoms[j])?.183:.09})
  }
  const span=Math.max(12,distance(a,b)+6.5,scope==='shell'?16:0)
  return {model,pair,center,balls,rods,span}
}
export function sceneTargets(scene:SiteScene):[Vec,Vec]{
  const [a,b]=scene.pair
  return [scene.balls.find(p=>p.id===a)!.xyz,scene.balls.find(p=>p.id===b)!.xyz]
}
