import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {inflateSync} from 'node:zlib'
import {readFileSync as read} from 'node:fs'
import {restoreGrid} from '../src/human/predict.ts'
import {grids} from '../src/barrier/volumes.ts'
import {initial,entry,valid,viewPath,bar,sizeText,lessons,physical,mapped,locate,nextField,plane,section,sequence} from '../src/barrier/study.ts'
import {bounds,initialPose,orientation,position,project,renderer,scaleFor} from '../src/barrier/raster.ts'
import {rotate} from '../src/molecular/camera.ts'

const spec=JSON.parse(read('scripts/barrier/grids.json'))
const wasm=new WebAssembly.Module(read('src/barrier/surface.wasm'))
const raw={}
function load(k){
  if(raw[k])return raw[k]
  const {dims:[w,h,d],bytes}=grids[k]
  const packed=read('public/specimens/barrier-'+k+'.vol')
  assert.equal(packed.length,bytes)
  const data=inflateSync(packed)
  assert.equal(data.length,w*h*d)
  for(let n=0;n<data.length;n+=10303)restoreGrid(data,w,h,n,Math.min(data.length,n+10303))
  raw[k]=data
  return data
}
const model=(k,w=183,h=151)=>({
  w,h,black:0,white:255,threshold:lessons[k].density,axis:2,slice:initial(k)[2],
  cut:false,block:false,reverse:false,...initialPose(k),fine:true
})
const instance=()=>new WebAssembly.Instance(wasm)
const index=(k,[x,y,z])=>x+grids[k].dims[0]*(y+grids[k].dims[1]*z)
const hash=data=>createHash('sha256').update(new Uint8Array(data)).digest('hex')

test('three nested mouse glomerulus crops reconstruct all 21,938,176 source voxels in their calibrated frames',()=>{
  let count=0
  for(const k of sequence){
    const raw=load(k)
    count+=raw.length
    const {dims,origin,step}=grids[k],meta=spec[k]
    assert.equal(hash(raw),meta.sha256)
    assert.equal(step,4*(1<<meta.level))
    assert.deepEqual(dims,meta.shape.toReversed())
    assert.deepEqual(origin,meta.offset.toReversed().map(i=>i*step+(step-4)*.5))
    const roi=nextField(k)
    if(!roi){assert.equal(k,'slit');continue}
    const {min,size,next}=roi
    for(let i=0;i<3;i++){
      assert.ok(min[i]>=-.5&&min[i]+size[i]<=dims[i]-.5)
      assert.equal(min[i]*step+origin[i],grids[next].origin[i]-.5*grids[next].step)
      assert.equal(size[i]*step,grids[next].dims[i]*grids[next].step)
    }
  }
  assert.equal(count,21938176)
  assert.equal(locate('wall',physical('loop',[0,0,0])),undefined)
  assert.deepEqual(locate('slit',physical('slit',[319,319,127])),[319,319,127])
})

test('13 landmarks and user coordinates survive plane links, scale changes and malformed URLs',()=>{
  let n=0
  for(const k of sequence){
    for(const {at,axis,label,read,question} of lessons[k].sites){
      assert.ok(label&&read&&question)
      const point=physical(k,at)
      assert.deepEqual(mapped(k,point),at)
      assert.deepEqual(locate(k,point),at)
      assert.deepEqual(position(k,index(k,at)),at)
      assert.deepEqual(entry(k,viewPath(k,axis,at).split('/').at(-1)),{axis,p:at})
      for(const lower of sequence.slice(0,sequence.indexOf(k))){
        const nearest=locate(lower,point)
        assert.ok(nearest)
        assert.ok(physical(lower,nearest).every((a,i)=>Math.abs(a-point[i])<=grids[lower].step/2))
      }
      n++
    }
    for(const ticket of [undefined,'','-0-1-2','2-3-0-','2-0-0-128','3-0-0-0','1-1.5-3-2','2-0-0-NaN','2-1-0-0-0','x--0-1']){
      assert.deepEqual(entry(k,ticket),{axis:2,p:initial(k)})
    }
    assert.deepEqual(entry(k,'0-1-2-3'),{axis:0,p:[1,2,3]})
    for(const scale of [.25,1,1.8,5,19]){
      const {length,label}=bar(scale,110,grids[k].step)
      assert.ok(length<=110&&length>40)
      assert.equal(label,sizeText(length*grids[k].step/scale))
    }
  }
  assert.equal(n,13)
  assert.equal(valid('anything'),'loop')
  assert.equal(sizeText(996),'996 nm')
  assert.equal(sizeText(1280),'1.28 µm')
})

test('orthogonal raw sections show correct X Y Z samples and never modify the source on window changes',()=>{
  for(const k of sequence)for(const axis of [0,1,2]){
    const data=load(k)
    const {dims}=grids[k],[a,b]=plane[axis]
    for(const slice of [0,initial(k)[axis],dims[axis]-1]){
      const {width,height,image}=section(k,axis,slice,data,0,255)
      assert.deepEqual([width,height],[dims[a],dims[b]])
      const contrast=section(k,axis,slice,data,45,151).image
      for(let y=0;y<height;y+=5)for(let x=0;x<width;x+=7){
        const p=[0,0,0]
        p[axis]=slice;p[a]=x;p[b]=y
        const v=data[index(k,p)],q=(x+width*y)*4
        assert.ok(image[q]===v&&image[q+1]===v&&image[q+2]===v&&image[q+3]===255)
        assert.equal(contrast[q],Math.min(255,Math.max(0,Math.round((v-45)*(255/106)))))
      }
    }
    assert.equal(hash(data),spec[k].sha256)
  }
})

test('raw cut faces address the same voxels with either half retained, including at boundaries',()=>{
  for(const k of sequence){
    const data=load(k)
    const draw=renderer(instance(),k,data)
    for(const axis of [0,1,2])for(const reverse of [false,true])for(const slice of [0,initial(k)[axis],bounds(k)[axis]]){
      const frame={...model(k,132,128),matrix:orientation(axis,reverse),axis,slice,cut:true,block:true,reverse}
      const {w,h}=frame,area=w*h,buffer=draw(frame)
      const ids=new Uint32Array(buffer,area*4),color=new Uint8Array(buffer,0,area*4)
      const scale=scaleFor(frame)
      const [a,b]=plane[axis]
      const mirror=reverse!==(axis===1)
      let n=0
      for(let j=0;j<area;j+=13){
        if(!ids[j]){assert.equal(color[j*4+3],0);continue}
        const q=position(k,ids[j]-1)
        assert.equal(q[axis],slice)
        const x=j%w+.5,y=Math.floor(j/w)+.5,[sx,sy]=project(frame,q)
        assert.ok(Math.abs(x-sx)<=scale*.501&&Math.abs(y-sy)<=scale*.501)
        const fx=(mirror?-1:1)*(x-w/2)/scale+bounds(k)[a]*.5
        const fy=(y-h/2)/scale+bounds(k)[b]*.5
        const brightness=(dx,dy)=>{
          const v=q.slice();v[a]=Math.floor(fx)+dx;v[b]=Math.floor(fy)+dy
          return data[index(k,v)]
        }
        const tx=fx%1,ty=fy%1
        const value=(1-ty)*((1-tx)*brightness(0,0)+tx*brightness(1,0))+ty*((1-tx)*brightness(0,1)+tx*brightness(1,1))
        assert.ok(Math.abs(color[4*j]-value)<.51)
        assert.ok(color[4*j]===color[4*j+1]&&color[4*j+1]===color[4*j+2]&&color[4*j+3]===255)
        n++
      }
      assert.ok(n>140)
    }
  }
})

test('the 3D surface fits while turning, interrupted bands are deterministic and picks respect clipping',()=>{
  for(const k of sequence){
    const data=load(k),draw=renderer(instance(),k,data)
    const req=model(k)
    for(let i=0;i<16;i++){
      const view={...req,matrix:rotate(req.matrix,i*.31,i*.43,i*.65),w:98+19*i}
      for(let j=0;j<8;j++){
        const [x,y]=project(view,bounds(k).map((v,axis)=>j&(1<<axis)?v:0))
        assert.ok(x>0&&x<view.w&&y>0&&y<view.h)
      }
    }
    for(const fine of [false,true])for(const reverse of [false,true]){
      const frame={...req,cut:true,fine,reverse}
      const original=draw(frame)
      draw.begin(req)(17)
      const buf=new ArrayBuffer(original.byteLength)
      const band=draw.begin({...frame,buffer:buf})
      let result
      while(!result)result=band(14)
      assert.equal(result,buf)
      assert.equal(hash(original),hash(result))
      const ids=new Uint32Array(result,result.byteLength/2)
      let visible=0
      for(const hit of ids)if(hit){
        assert.ok(hit<=data.length)
        const z=position(k,hit-1)[2]
        assert.ok(reverse?z<=frame.slice:z>=frame.slice)
        visible++
      }
      assert.ok(visible>ids.length*.05&&visible<ids.length*.95)
    }
    assert.throws(()=>renderer(instance(),k,data.subarray(1)),/Invalid grid/)
    for(const bad of [{w:0},{h:NaN},{zoom:0},{slice:-1},{axis:3},{w:10000,h:10000},{white:0},{matrix:[0]}]){
      assert.throws(()=>draw({...req,...bad}),/Invalid camera/)
    }
    assert.equal(hash(data),spec[k].sha256)
  }
})
