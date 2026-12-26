import test from 'node:test'
import assert from 'node:assert/strict'
import {prepare} from '../src/sculptSoftware.ts'
import {materials} from '../src/materials.ts'

const height=94,width=145,scale=1.6/32767
const colors=Float32Array.from([.78,.32,.2,1,.55,.3,.12,2,.34,.5,.75,3])
function triangles(){
  let seed=415037
  const next=()=>((seed=Math.imul(22695477,seed)+1>>>0)/2**32-.5)*2.08
  const data=[
    [[-.9,.21,.5],[.7,.21,.2],[-.2,-.88,.22]],
    [[-.73,-.4,-.1],[.83,-.4,0],[.33,.7,.07]],
    [[-.68,-.52,-.2],[.1,.5,.53],[.7,.52,.56]],
    [[-.7,-.73,-.49],[.1,.78,.42],[.7,.77,.36]]
  ]
  for(let i=0;i<37;i++)data.push(Array.from({length:3},()=>[next(),next(),next()]))
  const indices=Uint32Array.from({length:data.length*3},(_,i)=>i)
  const vertices=new Uint8Array(indices.length*12)
  const words=new Int16Array(vertices.buffer)
  for(let n=0;n<indices.length;n++){
    const face=Math.floor(n/3)
    words.set(data[face][n%3].map(x=>Math.round(x/scale)),n*6)
    vertices.set([0,0,127,face%3,209,128],12*n+6)
  }
  return {vertices,indices}
}
const mesh=triangles()
const renderer=prepare({mesh,palette:colors,fine:true,finishes:materials('test',3)})
const base={height,width,axis:2,motion:false,fine:true,matrix:[1,0,0,0,1,0,0,0,1],
  transform:[1.27,.83,.07,-.11],group:0,cut:null}
function reference(frame){
  const words=new Int16Array(mesh.vertices.buffer)
  const [kx,ky,tx,ty]=frame.transform
  const ids=new Uint8Array(width*height),depths=new Float32Array(ids.length).fill(-4)
  const palette=frame.palette??colors
  const vertex=n=>{
    const p=[0,1,2].map(k=>Math.fround(words[n*6+k]*scale))
    return [Math.fround(p[0]*kx*width/2+(tx+1)*width/2-.5),Math.fround(-p[1]*ky*height/2+(1-ty)*height/2-.5),p[2],
      Math.fround(frame.direction?frame.direction.reduce((v,q,i)=>v+q*p[i],0):p[frame.axis])]
  }
  for(let n=0;n<mesh.indices.length;n+=3){
    const [ax,ay,az,da]=vertex(n),[bx,by,bz,db]=vertex(n+1),[cx,cy,cz,dc]=vertex(n+2)
    const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
    const part=palette[4*mesh.vertices[12*n+9]+3]
    if(part<0||frame.group&&frame.group!==part)continue
    for(let y=0,j=0;y<height;y++)for(let x=0;x<width;x++,j++){
      const a=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/det
      const b=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/det
      const c=1-a-b
      if(a<0||b<0||c<0)continue
      const z=a*az+b*bz+c*cz
      if(z<=depths[j]||frame.cut!==null&&a*da+b*db+c*dc>frame.cut)continue
      ids[j]=part;depths[j]=z
    }
  }
  return ids
}

test('scanline coverage agrees with per-pixel visibility for both windings, flat edges, clips and isolation',()=>{
  const hidden=colors.slice()
  hidden[7]=-1
  let storage
  for(const options of [{},{cut:.14},{cut:-.12,direction:[.6,.8,0]},{group:3},{palette:hidden},{transform:[-.7,-1.1,.04,.02]}]){
    const frame={...base,...options}
    const expected=reference(frame)
    assert.deepEqual(renderer(frame).ids,expected)
    const fast=renderer({...frame,motion:true},storage)
    if(storage)assert.equal(fast.pixels.buffer,storage)
    storage=fast.pixels.buffer
    for(let i=0;i<expected.length;i++)if(fast.pixels[4*i+3]!==+!!expected[i]*255)assert.fail('motion silhouette '+i)
  }
})

test('refinement bands exactly preserve colour, selection and transparent pixels',()=>{
  const bands=Array.from({length:3},()=>prepare({mesh,palette:colors,fine:true,finishes:materials('test',3)}))
  const storage=[]
  for(const opts of [{},{cut:.2,direction:[.01,.4,.91]},{group:1},{transform:[1.6,2.8,.82,-.31]},{motion:true},{cut:-.8}]){
    const frame={...base,...opts}
    const expected=renderer(frame)
    for(let i=0;i<bands.length;i++){
      const lo=Math.floor(i*height/3),hi=Math.floor((i+1)*height/3)
      const {pixels,ids}=bands[i](frame,storage[i],lo,hi)
      if(storage[i])assert.equal(pixels.buffer,storage[i])
      storage[i]=pixels.buffer
      assert.deepEqual(pixels,expected.pixels.subarray(lo*width*4,hi*width*4))
      assert.deepEqual(ids,expected.ids.subarray(lo*width,hi*width))
    }
  }
})

import {readFileSync} from 'node:fs'
import {wasmRaster} from '../src/wasmRaster.ts'
import {coefficients,withLobes,lobules} from '../src/materials.ts'

test('packaged WebAssembly and JavaScript render the same IDs and RGBA over every material profile',()=>{
  const module=new WebAssembly.Module(readFileSync(new URL('../src/raster.wasm',import.meta.url)))
  assert.deepEqual(WebAssembly.Module.imports(module),[{module:'env',name:'atan2',kind:'function'}])
  const texture=lobules(),total=coefficients.length/8
  for(let k=0;k<total;k+=3){
    const finishes=Uint8Array.from([k,(k+1)%total,(k+2)%total])
    const setup={mesh,palette:colors,fine:true,finishes,pattern:withLobes(finishes)?texture:undefined}
    const js=prepare(setup),wasm=wasmRaster(module,setup)
    let storage
    const x=.62,z=Math.sqrt(1-x*x)
    const matrix=[z,0,x,0,1,0,-x,0,z]
    for(const field of [{},{matrix,cut:.017,direction:[.8,0,.6]},{matrix,motion:true,group:2},
      {matrix,width:319,height:297,separation:.47},{transform:[1,1,0,.3],axis:0,cut:.17}]){
      const frame={...base,...field}
      const first=Math.round(frame.height/5),last=frame.height-1
      const expected=js(frame,undefined,first,last),actual=wasm(frame,storage,first,last)
      storage=actual.pixels.buffer
      for(const key of ['pixels','ids']){
        assert.equal(actual[key].length,expected[key].length)
        const bad=expected[key].findIndex((v,i)=>v!==actual[key][i])
        assert.equal(bad,-1,key+' mismatch at '+bad+' with profile '+k)
      }
    }
  }
  const draft={mesh,palette:colors,fine:false,finishes:materials('test',3)}
  const cpu=prepare(draft),fast=wasmRaster(module,draft)
  for(const frame of [base,{...base,motion:true}])assert.deepEqual(fast(frame),cpu(frame))
})
