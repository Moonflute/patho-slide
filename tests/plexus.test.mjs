import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {fields} from '../src/plexus/fields.ts'
import {details} from '../src/plexus/details.ts'
import {available,restoreFocus,detailedSection} from '../src/plexus/native.ts'
import {specimens,sampleFor,itemPath} from '../src/plexus/directory.ts'
import {observations,address,open,initial} from '../src/plexus/learning.ts'
import {axes,position,where,volume,dims,rawPoint,distance,restore,bounded,scale,uv,
  section,sectionRange,defaultDisplay,values,lut,color,smoothLayer} from '../src/plexus/grid.ts'
import {resetView,engine,clip,footprint,project,framing} from '../src/plexus/raster.ts'
import {flat,scaleBar,fit} from '../src/plexus/panes.ts'
import {channelPair,lessons} from '../src/plexus/photos.ts'
import {catalogue} from '../src/modelIndex.ts'
import {credits} from '../scripts/plexus/credits.mjs'
import {identity,rotate} from '../src/molecular/camera.ts'

const dir='public/specimens/plexus/'
const records=JSON.parse(readFileSync('scripts/plexus/volumes.json'))
const papers=JSON.parse(readFileSync('scripts/plexus/papers.json'))
const hash=b=>createHash('sha256').update(b).digest('hex')
const read=k=>readFileSync(dir+k)
const load=(id,record=fields[id]??details[id])=>{
  const packed=read(id+'.vol')
  assert.equal(packed.length,record.size)
  assert.equal(hash(packed),record.sha256)
  return inflateSync(packed)
}
const grids=new Map()
function source(id){
  if(!grids.has(id))grids.set(id,restore(load(id),id))
  return grids.get(id)
}
function sizeWebP(name){
  const b=read(name)
  assert.equal(b.toString('ascii',8,16),'WEBPVP8 ')
  return [b.readUInt16LE(26)&16383,b.readUInt16LE(28)&16383]
}
const items=specimens.map(q=>q.id)
const near=(a,b,t=.0000001)=>assert.ok(Math.abs(a-b)<=t,a+' ≠ '+b)
test('four calibrated CZI windows, all recorded channels, optical layers and links',()=>{
  const index=catalogue([])
  assert.equal(records.doi,'10.26275/whgt-j5vy')
  assert.equal(records.license,'cc-by-4.0')
  assert.deepEqual(items,['donor','margin','transition','distal'])
  assert.deepEqual(records.fields.map(q=>q.id),items)
  assert.equal(sampleFor('invalid').id,'donor')
  let layers=0
  for(const {id,origin,extent} of records.fields){
    const data=source(id),n=volume(id),{native,pitch,windows}=fields[id]
    const [w,h,d]=dims(id),stride=scale(id)
    layers+=d
    assert.equal(data.length,3*n)
    assert.equal(hash(data),fields[id].pixels)
    assert.deepEqual(fields[id].origin,origin)
    assert.deepEqual([2*w,2*h,d],extent)
    assert.deepEqual(stride,[pitch[0]*2,pitch[1]*2,pitch[2]])
    assert.deepEqual(sizeWebP(id+'.webp'),[450,450])
    assert.deepEqual(sizeWebP(id+'-thumb.webp'),[112,112])
    assert.ok(origin.every((v,i)=>v>=0&&v+extent[i]<=native[i]))
    assert.ok(windows.length===3&&windows.every(([lo,hi])=>lo>=0&&hi>lo&&hi<=255))
    const model=index.find(m=>m.path===itemPath(id))
    assert.ok(model.poster.endsWith('/plexus/'+id+'-thumb.webp'))
    assert.equal(model.topic,'GI-11')
    assert.match(model.search,/Auerbach/)
    assert.deepEqual(position(id,n-1),[w-1,h-1,d-1])
    assert.deepEqual(rawPoint(id,[0,0,0]),[origin[0]+.5,origin[1]+.5,origin[2]])
    assert.throws(()=>restore(new Uint8Array(n),id))
    for(const [i,s] of observations[id].entries()){
      const j=where(id,s.p)
      assert.deepEqual(bounded(id,s.p),s.p)
      assert.deepEqual(position(id,j),s.p)
      assert.deepEqual(values(id,data,s.p),[data[j],data[n+j],data[2*n+j]])
      assert.deepEqual(open(id,'spot-'+(i+1)).state,{...initial(id),channels:s.mask,p:s.p})
      assert.ok(available(id,s.p[2]))
      assert.ok(s.mask>=1&&s.mask<8)
    }
  }
  assert.equal(layers,233)
})
test('native XY recovery at 12 landmarks is byte exact and conserves all area means',()=>{
  const keys=new Set(items.flatMap(id=>observations[id].map(({p})=>id+'-'+p[2])))
  assert.deepEqual([...keys].sort(),Object.keys(details).sort())
  assert.equal(keys.size,11)
  for(const key of keys){
    const [id,k]=key.split('-'),z=Number(k),data=source(id),[w,h,d]=dims(id)
    const residual=load(key),raw=restoreFocus(data,id,z,residual)
    assert.equal(hash(raw),details[key].pixels)
    assert.throws(()=>restoreFocus(data,id,z,residual.subarray(1)))
    const display={...defaultDisplay,smooth:false,channels:1,mono:true}
    const section=detailedSection(id,raw,display)
    assert.deepEqual([section.w,section.h],[2*w,2*h])
    const table=lut(id,display)
    for(let c=0;c<3;c++)for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=(c*d+z)*w*h+y*w+x,j=c*w*h*4+y*w*4+x*2
      const avg=(raw[j]+raw[j+1]+raw[j+2*w]+raw[j+2*w+1]+2)>>2
      if(avg!==data[i])assert.fail(key+' area mean mismatch '+[x,y,c])
      if(c===0&&section.image[j]!==color(table[raw[j]],0,0,true))assert.fail('monochrome')
    }
    assert.equal(available(id,d),undefined)
  }
})
test('every section retains metric aspect, grid coordinates, clipping edges and probe readings',()=>{
  const rect={w:483,h:327}
  for(const id of items){
    const p=observations[id][1].p,n=dims(id),pitch=scale(id)
    for(const axis of axes){
      const [u,v]=uv[axis],k=p[axis]
      const data=source(id),plane={id,axis,at:k,radius:0}
      const {w,h,image}=section(data,plane,defaultDisplay)
      assert.deepEqual([w,h],[n[u],n[v]])
      const l=lut(id,defaultDisplay),j=where(id,p)
      const rgb=axes.map(c=>l[256*c+smoothLayer(data,id,c*volume(id)+j)])
      assert.equal(image[p[v]*w+p[u]],color(...rgb,false))
      assert.deepEqual(sectionRange({...plane,at:0,radius:5}),[0,5])
      assert.deepEqual(sectionRange({...plane,at:n[axis]-1,radius:5}),[n[axis]-6,n[axis]-1])
      for(const lens of [fit,{zoom:4.7,x:-.74,y:.12}]){
        const t=flat(id,axis,rect,lens),bar=scaleBar(t.factor,rect.w)
        near(t.w/t.h,n[u]*pitch[u]/(n[v]*pitch[v]))
        near(distance(id,p,p.map((a,i)=>a+(i===axis?2:0))),2*pitch[axis])
        near(bar.width/bar.length,t.factor)
        for(const q of [p,[0,0,0],n.map(a=>a-1)])assert.deepEqual(t.grid(t.screen(q),q[axis]),q)
        assert.equal(t.grid({x:t.x-.1,y:t.y},k),undefined)
      }
      const points=footprint(id,axis,k)
      assert.ok(points.every(q=>q[axis]===k))
      assert.deepEqual(clip({...plane,trim:1}),[k,n[axis]-1])
      assert.deepEqual(clip({...plane,trim:-1}),[0,k])
    }
  }
  // XY smoothing must not blend the top or bottom of adjacent optical planes.
  const mask=new Uint8Array(volume('donor')),n=176*176
  mask.fill(237,n,2*n)
  for(const i of [0,1,175,176,n-1]){
    assert.equal(smoothLayer(mask,'donor',n+i),237)
    assert.equal(smoothLayer(mask,'donor',i),0)
    assert.equal(smoothLayer(mask,'donor',2*n+i),0)
  }
})
test('links round trip calibrated selections and reject invalid, reflected or unbounded views',()=>{
  const id='transition',start=open(id)
  const state={...initial(id),p:[21,10,3],channels:4,mono:true,smooth:false,trim:-1,mode:'mip',threshold:30,plane:false,gain:1.15,radius:5,axis:0}
  const view={...resetView(),x:-.45,y:.0078,zoom:2.8}
  view.matrix=rotate(view.matrix,1,.44,-.04)
  const slug=address(state,view),stored=open(id,slug)
  assert.deepEqual(stored.state,state)
  assert.equal(address(stored.state,stored.view),slug)
  for(const change of [{axis:3},{p:[152,1,1]},{p:[0,1,-1]},{radius:6},{gain:2.41},{threshold:7},{channels:0},{trim:3}])
    assert.deepEqual(open(id,address({...state,...change},view)),start)
  for(const change of [{zoom:6.2},{x:3},{matrix:[1,0,0,0,1,0,0,0,-1]},{matrix:[1,0,0,.7,.7,0,0,0,1]}])
    assert.deepEqual(open(id,address(state,{...view,...change})),start)
  for(const path of [slug+'~2','spot-4','view-'+'1'.repeat(200)])assert.deepEqual(open(id,path),start)
})


async function render(id){
  const {instance}=await WebAssembly.instantiate(readFileSync('src/plexus/volume.wasm'))
  assert.throws(()=>engine(instance,id,new Uint8Array(5)))
  const {begin}=engine(instance,id,source(id))
  const [w,h]=dims(id)
  return function paint(frame={},band=500){
    const model={id,w,h,...defaultDisplay,seq:1,surface:0,projection:true,axis:2,trim:0,at:0,
      fine:true,matrix:identity(),x:0,y:0,zoom:1/.918,...frame}
    const next=begin(model)
    let buffer
    for(let row=0;row<model.h;row+=band){
      assert.equal(buffer,undefined)
      buffer=next(band)
    }
    const n=model.w*model.h
    assert.equal(buffer.byteLength,n*8)
    return {model,image:new Uint32Array(buffer,0,n),hit:new Uint32Array(buffer,n*4)}
  }
}

test('WASM full-depth projections recover each pixel and strong-signal depth from the calibrated grid',async()=>{
  for(const id of items){
    const paint=await render(id)
    const [w,h,d]=dims(id),data=source(id),n=w*h
    assert.throws(()=>paint({w:1e4,h:1e4}))
    assert.throws(()=>paint({at:d}))
    assert.throws(()=>paint({matrix:[]}))
    assert.throws(()=>paint({zoom:Infinity}))
    const {model,image}=paint({},13)
    near(framing(model).factor,1)
    const expected=section(data,{id,axis:2,at:0,radius:d},model).image
    for(let j=0;j<expected.length;j++)if(expected[j]!==image[j])assert.fail([id,j,expected[j],image[j]].join(' '))
    const options={smooth:false,mono:true,channels:2,at:d>>1,trim:-1}
    const grey=paint(options)
    const convert=lut(id,{...options,gain:1})
    for(let j=0;j<n;j++){
      let max=0,index=0
      for(let k=options.at;k>=0;k--){
        const v=convert[256+data[(k+d)*n+j]]
        if(v>max){index=k*n+j+1;max=v}
      }
      if(grey.image[j]!==color(max,0,0,true)||grey.hit[j]!==index)assert.fail(id+' MIP index '+j)
    }
  }
})
test('rotated cuts keep every picked voxel inside the visible slab, both during movement and at rest',async()=>{
  const id='margin',paint=await render(id)
  const base={...resetView(),w:121,h:105,projection:false,channels:1,mono:true}
  for(const surface of [54,0]){
    for(const axis of axes)for(const trim of [-1,1]){
      const at=Math.floor(dims(id)[axis]*.48)
      const frame={...base,surface,axis,at,trim}
      const full=paint(frame),preview=paint({...frame,fine:false})
      if(axis===2&&trim===-1){
        const bands=paint(frame,4)
        assert.deepEqual(bands.image,full.image)
        assert.deepEqual(bands.hit,full.hit)
      }
      for(const {model,hit,image} of [full,preview]){
        const [a,b]=clip(model)
        let signals=0
        for(let i=0;i<hit.length;i++){
          const red=image[i]&255,green=(image[i]>>8)&255,blue=(image[i]>>16)&255
          if(red!==green||red!==blue||(image[i]>>>24)!==255)assert.fail('Incorrect channel')
          if(!hit[i]){
            if(red)assert.fail('Signal without a matching index')
            continue
          }
          const p=position(id,hit[i]-1)
          if(p[axis]<a||p[axis]>b)assert.fail('Outside clip '+[axis,a,b,p[axis]])
          const [x,y]=project(model,p)
          if(Math.hypot(x-i%model.w-.5,y-Math.floor(i/model.w)-.5)>framing(model).factor*.88)assert.fail('Pick is off the ray')
          signals++
        }
        assert.ok(signals>3)
      }
    }
  }
  const low=paint({...base,surface:21}),high=paint({...base,surface:168})
  assert.ok(low.hit.filter(Boolean).length>high.hit.filter(Boolean).length)
})
function jpegSize(buf){
  assert.equal(buf.readUInt16BE(0),0xffd8)
  for(let p=2;p<buf.length;){
    assert.equal(buf[p++],255)
    const marker=buf[p++]
    if([192,193,194].includes(marker))return [buf.readUInt16BE(p+5),buf.readUInt16BE(p+3)]
    p+=buf.readUInt16BE(p)
  }
  throw Error('Missing JPEG frame')
}
test('the nine microscope comparisons clip the credited, unmodified full figures in bounds',()=>{
  const photographs=[...lessons.wall,...lessons.biopsy]
  assert.equal(photographs.length,9)
  const sizes=new Map()
  for(const paper of papers){
    assert.equal(paper.license,'cc-by-4.0')
    for(const image of paper.images){
      const b=read(image.id+'.jpg')
      assert.equal(b.length,image.size)
      assert.equal(hash(b),image.sha256)
      sizes.set(image.id,jpegSize(b))
    }
  }
  assert.equal(sizes.size,5)
  const seen=new Set()
  for(const {paper,box:[x,y,w,h],spot} of [...photographs.flatMap(q=>q.photos),...[0,1,2,3].flatMap(channelPair)]){
    const [a,b]=sizes.get(paper)
    assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=a&&y+h<=b,'out of bounds '+[paper,x,y,w,h,a,b])
    if(spot){
      const [sx,sy,r]=spot
      assert.ok(sx-r>=x&&sx+r<=x+w&&sy-r>=y&&sy+r<=y+h,'marker '+[paper,...spot])
    }
    seen.add([paper,x,y].join('-'))
  }
  assert.equal(seen.size,21)
  const expected=[...items.flatMap(id=>[id+'.vol',id+'.webp',id+'-thumb.webp']),
    ...Object.keys(details).map(k=>k+'.vol'),...[...sizes.keys()].map(k=>k+'.jpg')]
  assert.deepEqual(readdirSync(dir).sort(),expected.sort())
})


test('on-screen credit page names every author, file, DOI, material and revision',()=>{
  const html=readFileSync('public/specimens/plexus.html','utf8')
  assert.equal(html,credits())
  for(const work of [records,...papers]){
    assert.ok(work.authors.every(name=>html.includes(name)))
    assert.ok(html.includes('https://doi.org/'+work.doi))
  }
  for(const file of readdirSync(dir))assert.ok(html.includes(file),file)
  for(const item of records.fields){
    assert.ok(html.includes(item.package))
    assert.ok(html.includes(item.sha256))
  }
  for(const label of ['biopsy','wall',...items])assert.ok(html.includes('id="'+label+'"'))
  assert.equal(html.match(/https:\/\/creativecommons\.org\/licenses\/by\/4\.0\//g)?.length,4)
})
