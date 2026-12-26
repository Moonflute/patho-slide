import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {inflateSync} from 'node:zlib'
import {readFileSync as read} from 'node:fs'
import {restoreGrid} from '../src/human/predict.ts'
import {humanGrids as grids} from '../src/sections/grids.ts'
import {series,tissueFor,describe} from '../src/sections/directory.ts'
import {openField,fromTicket,atPlane,readings} from '../src/sections/learning.ts'
import {outline,packed,member} from '../src/sections/aids.ts'
import {combination,companion,stains} from '../src/sections/stains.ts'
import {sizes} from '../src/sections/stainSizes.ts'
import {credits} from '../scripts/sections/credits.mjs'
import {bounds,initialPose,orientation,position,project,renderer,scaleFor} from '../src/barrier/raster.ts'
import {aspect,filename,human,spacing} from '../src/barrier/fields.ts'
import {plane,section} from '../src/barrier/study.ts'
const info=JSON.parse(read('scripts/sections/crops.json'))
const studies=JSON.parse(read('scripts/sections/sources.json'))
const wasm=new WebAssembly.Module(read('src/barrier/surface.wasm'))
const keys=Object.keys(grids),cache={}
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
function load(k){
  if(cache[k])return cache[k]
  const {dims:[w,h,d],bytes}=grids[k],size=w*h*d
  const body=read('public/specimens/'+filename(k))
  assert.equal(body.length,bytes)
  const samples=Uint8Array.from(inflateSync(body))
  assert.equal(samples.length,size+Math.ceil(size/8))
  for(let i=0;i<size;i+=12547)restoreGrid(samples,w,h,i,Math.min(size,i+12547))
  // Transfer the same subarray as the decoder worker, including the independently packed overlay.
  const data=structuredClone(samples.subarray(0,size),{transfer:[samples.buffer]})
  return cache[k]=data
}
const index=(k,[x,y,z])=>x+grids[k].dims[0]*(y+grids[k].dims[1]*z)
const model=k=>({...initialPose(k),w:172,h:149,black:0,white:255,threshold:readings[k].density,
  axis:2,slice:readings[k].at[2],block:false,reverse:false,cut:false,fine:true})
test('all three human studies keep the declared CT or microscopy grid and independent overlay',()=>{
  assert.deepEqual(keys,['lobule','tubule','acinus'])
  assert.deepEqual(series.map(s=>s.id),keys)
  assert.equal(human('wall'),false)
  assert.equal(aspect('lobule'),1600/1581)
  assert.equal(studies.tubule.imagejZ,2.46163206380113)
  assert.equal(read('public/specimens/tissue.html','utf8'),credits())
  for(const k of keys){
    assert.equal(tissueFor(describe(k).organ)?.id,k)
    assert.equal(studies[k].license,'CC BY 4.0')
    assert.ok(credits().includes(studies[k].doi))
    const data=load(k),{dims,corner,box,stride}=grids[k],r=info[k]
    assert.equal(hash(data),r.teachingSHA256)
    assert.deepEqual(dims,r.shape.map(v=>v/stride))
    assert.deepEqual(corner,r.origin)
    assert.deepEqual(r.nm.map(v=>v*stride),dims.map((_,i)=>spacing(k,i)))
    assert.deepEqual(box,r.region.box)
    const roi=packed(data)
    assert.equal(hash(roi),r.region.sha256)
    let count=0
    for(let i=0;i<data.length;i++)count+=+member(roi,i)
    assert.equal(count,r.region.selected)
    assert.ok(count>0&&count<data.length/4)
    if(k==='tubule')assert.equal(hash(data),r.rawSHA256)
    const aim=readings[k].sites[k==='lobule'?0:k==='tubule'?1:2].at
    assert.ok(member(roi,index(k,aim)))
    for(const axis of [0,1,2]){
      const [i,j]=plane[axis],depth=aim[axis]
      const {image,width,height}=section(k,axis,depth,data,0,255)
      assert.equal(width,dims[i])
      assert.equal(height,dims[j])
      assert.ok(outline(roi,dims,axis,i,j,depth).startsWith('M'))
      for(let y=0;y<height;y+=4)for(let x=0;x<width;x+=2){
        const p=[0,0,0]
        p[i]=x;p[j]=y;p[axis]=depth
        assert.equal(image[4*(y*width+x)],data[index(k,p)])
      }
    }
  }
})

test('15 orientation questions share valid fields, bad links recover within the chosen tissue',()=>{
  for(const k of keys){
    const r=readings[k]
    assert.equal(r.sites.length,5)
    for(const {label,read,axis,at,question} of r.sites){
      assert.ok(label&&read&&question)
      assert.deepEqual(fromTicket(k,atPlane(k,axis,at).split('/').pop()),{axis,p:at})
    }
    for(const bad of ['2-4-5','0--1-1-1','2-1-1-999','0-0-0-0-0','3-0-0-0','0-2-9-4.4']){
      assert.deepEqual(fromTicket(k,bad),{axis:2,p:r.at})
    }
  }
  assert.deepEqual(openField('lobule','2-108-162-56-region'),{axis:2,p:[108,162,56],trace:true,block:false,projected:false})
  assert.equal(openField('tubule','2-98-101-27-projection').projected,false)
  assert.equal(openField('acinus','1-100-115-48-surface').trace,false)
  assert.equal(openField('lobule','0-108-162-56-projection').projected,true)
  assert.equal(describe('constructor').id,'lobule')
})

test('either half of a physical raw face maps to the selected XY, YZ or XZ plane, including cropped orientations',()=>{
  for(const k of keys){
    const raw=load(k),draw=renderer(new WebAssembly.Instance(wasm),k,raw)
    const {box:[lo,extent]}=grids[k]
    for(const trace of [false,true]){
      for(const axis of [0,1,2])for(const reverse of [false,true]){
        const slice=readings[k].at[axis]
        const F={...model(k),axis,slice,reverse,trace,cut:true,block:true,matrix:orientation(axis,reverse)}
        const {w,h}=F,scale=scaleFor(F)
        const buffer=draw(F),hits=new Uint32Array(buffer,w*h*4),img=new Uint8Array(buffer,0,w*h*4)
        const [a,b]=plane[axis],mirror=reverse!==(axis===1)
        const center=j=>trace?lo[j]+(extent[j]-1)/2:bounds(k)[j]/2
        let count=0
        for(let i=0;i<hits.length;i+=11){
          if(!hits[i])continue
          const v=position(k,hits[i]-1),x=i%w+.5,y=Math.floor(i/w)+.5
          assert.equal(v[axis],slice)
          const [sx,sy]=project(F,v)
          assert.ok(Math.abs(sx-x)<=scale*.501&&Math.abs(sy-y)<=scale*aspect(k)*.501)
          const u=(x-w/2)*(mirror?-1:1)/scale+center(a)
          const t=(y-h/2)/scale/(b===2?aspect(k):1)+center(b)
          const sample=(dx,dy)=>{
            const p=v.slice()
            p[a]=Math.min(bounds(k)[a],Math.max(0,Math.floor(u)+dx))
            p[b]=Math.min(bounds(k)[b],Math.max(0,Math.floor(t)+dy))
            return raw[index(k,p)]
          }
          const fx=u-Math.floor(u),fy=t-Math.floor(t)
          const light=(1-fy)*((1-fx)*sample(0,0)+fx*sample(1,0))+fy*((1-fx)*sample(0,1)+fx*sample(1,1))
          assert.ok(Math.abs(img[4*i]-light)<.52,k+' '+axis)
          assert.equal(img[4*i],img[4*i+1])
          count++
        }
        assert.ok(count>150)
      }
    }
    const surface=draw({...model(k),trace:true})
    const again=draw(model(k))
    const first=renderer(new WebAssembly.Instance(wasm),k,raw)(model(k))
    assert.notEqual(hash(new Uint8Array(surface)),hash(new Uint8Array(first)))
    assert.deepEqual(again,first)
    assert.equal(hash(raw),info[k].teachingSHA256)
  }
})

test('maximum projection intensity and pick depth agree with native samples for three axes and clipped rays',()=>{
  const k='lobule',raw=load(k),draw=renderer(new WebAssembly.Instance(wasm),k,raw)
  const {dims}=grids[k]
  for(const axis of [0,1,2])for(const reverse of [false,true])for(const cut of [false,true]){
    const slice=readings[k].at[axis],matrix=orientation(axis,reverse)
    const [a,b]=plane[axis],w=173,h=138
    const zoom=1/scaleFor({...model(k),w,h,matrix})
    const F={...model(k),w,h,axis,slice,cut,matrix,zoom,projected:true,reverse}
    const buf=draw(F),hits=new Uint32Array(buf,w*h*4),color=new Uint8Array(buf,0,w*h*4)
    // Move pixel centres onto known integer coordinates for exact projections.
    const p=readings[k].at.slice()
    let n=0
    for(let z=0;z<5;z++){
      p[a]=41+z*26;p[b]=33+z*9
      const [x,y]=project(F,p)
      const ix=Math.floor(x),iy=Math.floor(y)
      if(ix<0||ix>=w||iy<0||iy>=h)continue
      const target={...F,pan:[(ix+.5-x)/w,(iy+.5-y)/h]}
      const buffer=draw(target)
      const pixel=iy*w+ix,hit=new Uint32Array(buffer,w*h*4)[pixel]-1
      const q=position(k,hit)
      assert.equal(q[a],p[a]);assert.equal(q[b],p[b])
      const ref=p.slice()
      let best=-1,depth=-1
      for(let j=0;j<dims[axis];j++){
        const pos=reverse?dims[axis]-j-1:j
        if(cut&&(reverse?pos>slice:pos<slice))continue
        ref[axis]=pos
        const value=raw[index(k,ref)]
        if(value>best){best=value;depth=pos}
      }
      assert.equal(raw[hit],best)
      assert.equal(q[axis],depth)
      assert.equal(new Uint8Array(buffer)[4*pixel+1],best)
      n++
    }
    assert.ok(n>1)
    for(let i=0;i<hits.length;i++)if(hits[i]){
      assert.ok(hits[i]<=raw.length)
      assert.equal(color[4*i+3],255)
      if(cut){
        const depth=position(k,hits[i]-1)[axis]
        assert.ok(reverse?depth<=slice:depth>=slice)
      }
    }
  }
})

test('same-core photographs retain full frame, independent coordinates, selected landmarks and reuse notice',()=>{
  assert.deepEqual(stains,['he','insulin','ki67'])
  for(const [i,id] of stains.entries()){
    const [w,h,bytes]=sizes[id]
    const file=read('public/specimens/tissue-'+id+'.webp')
    assert.equal(file.length,bytes)
    const vp8=file.indexOf('VP8 ')
    assert.ok(vp8>=0)
    assert.equal(file.readUInt16LE(vp8+14)&16383,w)
    assert.equal(file.readUInt16LE(vp8+16)&16383,h)
    assert.equal(companion[id].sites.length,3)
    for(const o of companion[id].sites){
      assert.ok(o.r>0&&o.note&&o.question&&o.x>o.r&&o.y>o.r&&o.x+o.r<1&&o.y+o.r<1)
    }
    const next=stains[(i+1)%3]
    assert.deepEqual(combination('stains-'+id+'-'+next),[id,next])
    assert.ok(credits().includes(studies.acinus.files[i+2].path))
  }
  for(const s of ['stains','stains-__proto__-ki67','stains-ki67-ki67','stains-ki67-insulin-extra']){
    assert.deepEqual(combination(s),['he','insulin'])
  }
})
