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
