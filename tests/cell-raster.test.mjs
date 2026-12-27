import test from 'node:test'
import assert from 'node:assert/strict'
import {rasterizer,stride} from '../src/cellRaster.ts'

function triangle(color,z,opacity=1){
  return {
    positions:new Float32Array([-1,-1,z,1,-1,z,0,1,z]),
    normals:new Float32Array([0,0,1,0,0,1,0,0,1]),
    indices:new Uint16Array([0,1,2]),color,opacity,flat:true,membrane:false
  }
}
function view(...ids){
  const matrices=new Float32Array(ids.length*stride)
  for(const i of ids)for(const j of [0,5,10,15,16,20,24,28])matrices[i*stride+j]=1
  return {matrices,width:8,height:8,order:new Uint32Array(ids)}
}
const at=(pixels,x,y)=>Array.from(pixels.subarray((8*y+x)*4,(8*y+x+1)*4))

test('Software projection preserves depth, then blends only the visible membrane',()=>{
  const render=rasterizer()
  const surfaces=[
    triangle(0xff0000,-.2),triangle(0x00ff00,.3),
    triangle(0x0000ff,.1,.5),triangle(0x0000ff,-.3,.5)
  ]
  const front=render({surfaces,frame:view(0,1,2,3)})
  assert.deepEqual(at(front,4,4),[128,0,128,255])
  assert.deepEqual(at(render({frame:view(1,0,2,3)}),4,4),at(front,4,4))
  assert.deepEqual(at(front,0,0),[0,0,0,0])
})

test('Changing a cut clips through triangles, revealing the surface behind them',()=>{
  const render=rasterizer(),frame=view(0,1)
  const surfaces=[triangle(0xff0000,0),triangle(0x00ff00,.2)]
  assert.deepEqual(at(render({surfaces,frame}),3,4),[255,0,0,255])
  frame.matrices[25]=1
  frame.matrices[28]=0
  const cut=render({frame})
  assert.deepEqual(at(cut,3,4),[0,255,0,255])
  assert.deepEqual(at(cut,4,4),[255,0,0,255])
  const empty=render({surfaces:[],frame:view()})
  assert.ok(empty.every(n=>n===0))
})
