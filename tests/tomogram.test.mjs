import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {restoreGrid} from '../src/human/predict.ts'
import {grids} from '../src/human/grid.ts'
import {gross} from '../src/human/atlas.ts'
import {unpackMesh} from '../src/meshData.ts'
import {basis,gray,indices,offset,physical,reading,registered,section,windowAt,missing} from '../src/human/tomogram.ts'

const load=name=>{
  const brain=name==='study-brain'||name==='study-detail'
  const bytes=readFileSync('public/specimens/'+name+(brain?'-p2':'')+'.vol')
  const raw=new Uint8Array(inflateSync(bytes))
  if(brain){
    const grid=grids[name.slice(6)]
    assert.equal(bytes.length,grid.bytes)
    const [width,height]=grid.dims
    // Exercise chunk boundaries that cut across rows, including a short first chunk.
    for(let i=0;i<raw.length;i+=16379)restoreGrid(raw,width,height,i,Math.min(i+16379,raw.length))
    const digest=createHash('sha256').update(raw).digest('hex')
    assert.equal(digest,name==='study-brain'
      ?'190605af8e4b16e2df0dfb5cf7d4b0484b4735eaf51ecf24d553474fa80e19b4'
      :'6a9ba7397f14268559643e0c2a75e396c7045874ce74e6c49519f4ab72067334')
  }
  return raw.buffer
}
const chest=reading('chest',load('study-chest'))

test('MPR preserves original sample centres, contrast, and displayed orientations',()=>{
  for(const key of ['chest','brain','detail']){
    const source=key==='chest'?chest:reading(key,load('study-'+key))
    const {grid,pixels}=source
    const middle=grid.dims.map(n=>Math.floor(n/2))
    const win=windowAt(key,0)
    for(const axis of [0,1,2]){
      const {rgba,w,h}=section(source,axis,middle[axis],win)
      for(let y=0;y<h;y+=7)for(let x=0;x<w;x+=11){
        const p=axis===2?[x,y,middle[2]]:axis===1?[x,middle[1],h-1-y]:[middle[0],x,h-1-y]
        assert.deepEqual(indices(grid,physical(grid,p)),p)
        const sample=pixels[offset(grid.dims,p)]
        assert.equal(rgba[y*w+x],0xff000000+65793*gray(sample,win))
      }
    }
  }
})

test('the 3D chest shares coordinates with all thirteen original CT labels',()=>{
  const {grid,labels}=chest
  const {mm,parts}=gross('lung-ct')
  const {vertices}=unpackMesh(load('human-lung-ct'))
  const shorts=new Int16Array(vertices.buffer,vertices.byteOffset,vertices.length/2)
  const match=parts.map(()=>0),count=parts.map(()=>0)
  for(let k=0;k<vertices.length;k+=12){
    const i=k/2,scale=1.6*mm/32767
    const id=vertices[k+9]+1
    const world=[shorts[i],-shorts[i+2],shorts[i+1]].map((p,a)=>grid.mesh[a]+p*scale)
    const [x,y,z]=indices(grid,world)
    count[id-1]++
    let found=false
    // The derived surface has been smoothed and simplified.
    for(let a=x-2;a<=x+2&&!found;a++)for(let b=y-2;b<=y+2&&!found;b++)for(let c=z-1;c<=z+1;c++){
      if(a<0||b<0||c<0||a>=grid.dims[0]||b>=grid.dims[1]||c>=grid.dims[2])continue
      if(labels[offset(grid.dims,[a,b,c])]&(1<<(id-1))){found=true;break}
    }
    if(found)match[id-1]++
  }
  assert.equal(parts.length,13)
  for(let i=0;i<parts.length;i++)assert.ok(count[i]&&match[i]/count[i]>.995,parts[i].ko+' '+match[i]+'/'+count[i])
})

test('oblique CT sampling aligns the centre of each pixel and excludes masked voxels',()=>{
  const {grid,pixels}=chest
  const win=windowAt('chest',0)
  const {mm}=gross('lung-ct')
  for(const axis of [0,1,2])for(const angle of [0,-33,71]){
    const cut=.097
    const {u,v,n}=basis(axis,angle)
    const {span,size,rgba}=registered(chest,axis,angle,cut,mm,win)
    let checked=0
    for(let y=0;y<size;y+=9)for(let x=0;x<size;x+=8){
      const t=[x,y].map(q=>span*((q+.5)/size-.5))
      const model=n.map((a,k)=>mm*(a*cut+t[0]*u[k]+t[1]*v[k]))
      const p=[model[0],-model[2],model[1]].map((q,k)=>(grid.mesh[k]+q-grid.origin[k])/grid.step[k])
      let sum=0,valid=0
      if(p.every((q,k)=>q>=0&&q<grid.dims[k]-1)){
        for(let i=0;i<8;i++){
          const corner=p.map((q,k)=>Math.floor(q)+(i>>k&1))
          const weight=corner.reduce((w,q,k)=>w*(1-Math.abs(q-p[k])),1)
          const value=pixels[offset(grid.dims,corner)]
          if(value!==missing){sum+=weight*value;valid+=weight}
        }
      }
      if(valid>.05)checked++
      const expected=valid>.05?0xff000000+gray(sum/valid,win)*65793:0
      assert.equal(rgba[y*size+x],expected,[axis,angle,x,y].join('/'))
    }
    assert.ok(checked>50)
  }
})

test('a voxel can carry two independent annotations without changing its HU value',()=>{
  const p=[171,124,34],i=offset(chest.grid.dims,p)
  assert.equal(chest.labels[i],(1<<8)|(1<<7))
  const input=chest.pixels[i]
  const colors=gross('lung-ct').parts.map(row=>parseInt(row.color,16))
  const pixel=mask=>section(chest,2,p[2],windowAt('chest',1),colors,mask).rgba[p[1]*chest.grid.dims[0]+p[0]]
  assert.equal(pixel(),pixel(1<<7))
  assert.notEqual(pixel(1<<7),pixel(1<<8))
  assert.equal(pixel(0),pixel(1))
  assert.notEqual(pixel(0),pixel(1<<8))
  assert.equal(chest.pixels[i],input)
  let overlapping=0
  const counts=Array(13).fill(0)
  for(let j=0;j<chest.labels.length;j++){
    let set=chest.labels[j]
    if(set&(set-1))overlapping++
    for(;set;set&=set-1)counts[31-Math.clz32(set&-set)]++
  }
  assert.deepEqual(counts,[199409,92661,178178,208776,136023,19993,61677,64860,175304,57239,6281,10316,15025])
  assert.equal(overlapping,108299)
})

import {hitPoint,projectPoint,rayCamera,rayGrid} from '../src/human/rayCamera.ts'
import {cast,prepare} from '../src/human/volumeRays.ts'

const view={yaw:-.42,pitch:.22,w:139,h:126,zoom:1,fast:false,enabled:8191,mode:0,at:0,reverse:false,cut:-1,win:windowAt('chest',0)}

test('3D picks project to the original chest and land on a selected label',()=>{
  const field=prepare(chest)
  const {grid,labels}=chest
  for(const enabled of [8191,256,128]){
    const render={...view,enabled}
    const key=new Uint32Array(view.w*view.h)
    const rgba=cast(field,render,undefined,0,view.h,key)
    let count=0
    for(let i=0;i<key.length;i++){
      if(!key[i])continue
      const site=hitPoint(field,key[i]-1)
      const p=indices(grid,site)
      assert.equal(offset(grid.dims,p),key[i]-1)
      assert.ok(labels[key[i]-1]&enabled)
      const uv=projectPoint(field,render,site)
      assert.ok(Math.abs(uv[0]*view.w-(i%view.w+.5))<2)
      assert.ok(Math.abs(uv[1]*view.h-(Math.floor(i/view.w)+.5))<2.5)
      count++
    }
    assert.ok(count>360)
    const interval=new Uint32Array(view.w*view.h)
    for(let y=0;y<view.h;y+=7)cast(field,render,interval,y,Math.min(y+7,view.h))
    assert.deepEqual(rgba,interval)
  }
})

test('the physical high-resolution brain uses averaged voxel centres and the same orientation',()=>{
  const grid={dims:[40,20,12],step:[.4,.4,.4],origin:[-8,-4,-2.4]}
  const source={grid,study:'detail',pixels:new Uint8Array(40*20*12).fill(134)}
  const field=rayGrid(grid,'detail')
  assert.deepEqual(prepare(source).dims,field.dims)
  assert.deepEqual(hitPoint(field,0),grid.origin.map(x=>x+.2))
  const middle=field.lo.map((x,i)=>(x+field.hi[i])/2)
  for(const yaw of [-1.04,0,1.45,3.1]){
    const [x,y]=projectPoint(field,{...view,yaw},middle)
    assert.ok(Math.abs(.5-x)<1e-10&&Math.abs(.5-y)<1e-10)
  }
})

// Independently intersect a ray with every voxel box on a small anisotropic
// grid, including sub-sample grazes and equal crossings at diagonal edges.
test('settled MIP reports the true maximum of traversed voxels, including oblique cuts',()=>{
  const grid={dims:[7,9,6],step:[.9,.8,1.75],origin:[2,4,-1]}
  const pixels=Int16Array.from({length:7*9*6},(_,i)=>(113*i%503)-294)
  const field=prepare({grid,study:'chest',pixels,labels:new Uint16Array(pixels.length).fill(1)})
  const w=21,h=17
  for(const [yaw,pitch,cut,reverse] of [[0,0,-1,false],[.54,-.22,0,false],[1.77,.92,2,true],[2.9,.41,1,false]]){
    const req={...view,w,h,yaw,pitch,mode:2,cut,at:cut<0?0:grid.origin[cut]+2.94,reverse}
    const camera=rayCamera(field,req)
    const hits=new Uint32Array(w*h)
    const rgba=cast(field,req,undefined,0,h,hits)
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const origin=camera.origin.map((x,a)=>x+(i*camera.right[a]+j*camera.down[a])*camera.pitchMM)
      let value=missing,id=0
      for(let p=0;p<pixels.length;p++){
        if(pixels[p]<=value)continue
        const point=hitPoint(field,p)
        let far=-Infinity,near=Infinity
        for(let a=0;a<3;a++){
          const centre=point[a]-field.lo[a],d=field.step[a]/2
          const lo=Math.max(cut===a&&reverse?2.94:0,centre-d)
          const hi=Math.min(cut===a&&!reverse?2.94:camera.size[a],centre+d)
          if(hi<lo){near=-Infinity;break}
          const e=camera.eye[a]
          if(!e){if(origin[a]<lo||origin[a]>hi){near=-Infinity;break}continue}
          const v0=(lo-origin[a])/e,v1=(hi-origin[a])/e
          far=Math.max(far,Math.min(v0,v1));near=Math.min(near,Math.max(v0,v1))
        }
        if(near-far>1e-9){value=pixels[p];id=p+1}
      }
      assert.equal(hits[j*w+i],id,[yaw,pitch,i,j].join('/'))
      assert.equal(rgba[j*w+i],0xff000000+gray(value,req.win)*65793)
    }
  }
})
