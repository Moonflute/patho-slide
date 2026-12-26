// Build a small independent orbit mesh for each anatomical and EM model.
// The full-resolution mesh stays authoritative for sections and interaction.
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {inflateSync,deflateSync} from 'node:zlib'
import {MeshoptSimplifier as simplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
import {unpackMesh} from '../../src/meshData.ts'
import assert from 'node:assert/strict'

// Match scripts/sculpt/mesh.py. A lightweight file can be decoded independently,
// even on devices where the full resolution never needs to be fetched.
function encode(mesh,indices){
  const [map,n]=simplifier.compactMesh(indices),m=indices.length
  const raw=new Uint8Array(8+n*12+m*4)
  new Uint32Array(raw.buffer,0,2).set([n|0x80000000,m])
  const rows=new Uint8Array(n*12)
  for(let i=0;i<map.length;i++)if(map[i]<n)rows.set(mesh.vertices.subarray(i*12,i*12+12),map[i]*12)
  const pos=new Int16Array(rows.buffer)
  for(let i=n-1;i>=0;i--){
    for(let j=0;j<3;j++){
      const s=i*6+j,delta=pos[s]-(i?pos[s-6]:0)
      raw[8+j*2*n+i]=delta
      raw[8+(j*2+1)*n+i]=delta>>8
    }
    for(let j=6;j<12;j++){
      const s=i*12+j
      raw[8+j*n+i]=rows[s]-(i?rows[s-12]:0)
    }
  }
  for(let i=0;i<m;i++){
    const d=indices[i]-(indices[i-1]??0)
    const word=(d<<1)^(d>>31)
    for(let j=0;j<4;j++)raw[8+n*12+j*m+i]=word>>(8*j)
  }
  const decoded=unpackMesh(raw.buffer)
  assert.deepEqual(decoded.vertices,rows)
  assert.deepEqual(decoded.indices,indices)
  return deflateSync(raw,{level:9})
}

function orbit(mesh,fraction){
  const {vertices:V,indices:I}=mesh,n=V.length/12
  const words=new Int16Array(V.buffer,V.byteOffset,n*6)
  const signed=new Int8Array(V.buffer,V.byteOffset,V.length)
  const pos=new Float32Array(n*3),normal=new Float32Array(n*3)
  const locked=new Uint8Array(n)
  const parent=Uint32Array.from({length:n},(_,i)=>i)
  function root(x){
    while(x!==parent[x])x=parent[x]=parent[parent[x]]
    return x
  }
  for(let i=0;i<I.length;i+=3){
    const a=root(I[i])
    parent[root(I[i+1])]=a
    parent[root(I[i+2])]=a
  }
  // Protect six extremes of every connected component, including tiny
  // components that carry the only geometry for a structure label.
  const groups=new Map()
  for(let i=0;i<n;i++){
    const id=root(i)
    let group=groups.get(id)
    if(!group)groups.set(id,group={bounds:Array(6).fill(i),count:0})
    group.count++
    const {bounds}=group
    for(let j=0;j<3;j++){
      const p=i*3+j,v=words[i*6+j]*1.6/32767
      pos[p]=v;normal[p]=signed[i*12+6+j]/127
      if(v<pos[bounds[j]*3+j])bounds[j]=i
      if(v>pos[bounds[j+3]*3+j])bounds[j+3]=i
    }
  }
  for(const {bounds} of groups.values())for(const i of bounds)locked[i]=1
  for(let i=0;i<n;i++)if(groups.get(root(i)).count<=60)locked[i]=1
  // A locked vertex alone can lose all of its incident faces when an
  // adjacent edge collapses. Pin at least one original face at each extreme.
  const anchor=locked.slice()
  for(let j=0;j<I.length;j+=3){
    const a=I[j],b=I[j+1],c=I[j+2]
    if(anchor[a]||anchor[b]||anchor[c]){
      locked[a]=locked[b]=locked[c]=1
      anchor[a]=anchor[b]=anchor[c]=0
    }
  }
  const target=3*Math.min(I.length/3,Math.max(3200,Math.floor(fraction*I.length/3)))
  const [draft,error]=simplifier.simplifyWithAttributes(I,pos,3,normal,3,[.003,.003,.003],locked,target,.011)
  const parts=J=>new Set(J.map(i=>V[i*12+9]))
  assert.deepEqual(parts(draft),parts(I))
  for(let i=0;i<draft.length;i+=3){
    const id=V[draft[i]*12+9]
    assert.equal(id,V[draft[i+1]*12+9])
    assert.equal(id,V[draft[i+2]*12+9])
  }
  return {draft,error}
}

await simplifier.ready
const folder=new URL('../../public/specimens/',import.meta.url)
const selected=process.argv.slice(2)
let count=0,bytes=0
for(const file of readdirSync(folder).sort()){
  if(!file.startsWith('human-')||!file.endsWith('.vol'))continue
  const id=file.slice(6,-4)
  if(selected.length&&!selected.includes(id))continue
  const mesh=unpackMesh(new Uint8Array(inflateSync(readFileSync(new URL(file,folder)))).buffer)
  const {draft,error}=orbit(mesh,id.startsWith('em-')?.18:.12)
  const packed=encode(mesh,draft)
  writeFileSync(new URL('turn-'+id+'.vol',folder),packed)
  console.log(id,mesh.indices.length/3,draft.length/3,+error.toFixed(5),packed.length)
  bytes+=packed.length;count++
}
console.log(count,'orbit previews,',bytes,'bytes')
