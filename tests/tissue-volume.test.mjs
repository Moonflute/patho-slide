import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {D,H,W,home,specimens} from '../src/anatomy.ts'
import {patterns,primary} from '../src/atlasCatalog.ts'
import {field} from '../src/microanatomy.ts'
import {dimensions,sampleVolume} from '../src/volumeData.ts'
import {volumeName,spaceCast} from '../src/volumeView.ts'
import {tissueRenderer,unpackVolume} from '../src/tissueVolume.ts'

const file=(src,suffix)=>readFileSync(new URL('../public/specimens/'+volumeName(src)+suffix,import.meta.url))
const pose={...home,position:50,angle:0,fine:true,w:114,h:96,stain:'H&E',open:false,mask:0,selected:null}
function baked(src){
  const bytes=file(src,'.vol')
  return unpackVolume(src,bytes[0],inflateSync(bytes.subarray(1)))
}
test('the 3D first view is available for every normal and altered sample',()=>{
  const sources=Object.keys(patterns).flatMap(topic=>[false,true].map(altered=>({topic,altered})))
  for(const src of [...sources,...specimens.map(specimen=>({specimen}))]){
    const bytes=file(src,'-3d.webp')
    assert.equal(bytes.toString('ascii',8,12),'WEBP')
    assert.equal(bytes.length,bytes.readUInt32LE(4)+8)
    assert.ok(bytes.length>1500,volumeName(src))
  }
})

test('baked geometry agrees with slide regions and materials away from the initial plane',()=>{
  for(const [topic] of primary)for(const altered of [false,true]){
    const src={topic,altered}
    const {grid,visible,rate}=baked(src)
    const [nx,ny,nz]=dimensions(rate)
    const sample=field(topic,altered)
    assert.ok(visible.some(Boolean))
    for(let k=171;k<grid.length;k+=3809){
      const x=k%nx,y=Math.floor(k/nx)%ny,z=Math.floor(k/(nx*ny))
      const code=sample((x+.5)*2*W/nx-W,(y+.5)*2*H/ny-H,(z+.5)*2*D/nz-D)
      assert.equal(grid[k]>>5,code>>8,topic)
      assert.equal(grid[k]&31,code&255,topic)
      if(visible[k])assert.equal(visible[k],code&255)
    }
  }
})
test('a volume renders continuously across worker bands, rotates, clips and isolates',()=>{
  const src={topic:'GU-01',altered:false}
  const render=tissueRenderer(src,sampleVolume(src,15))
  const full=render(pose).pixels
  const half=pose.h/2
  assert.deepEqual(full.subarray(0,pose.w*half*4),render(pose,0,half).pixels)
  assert.deepEqual(full.subarray(pose.w*half*4),render(pose,half).pixels)
  for(const change of [{pitch:-.43},{yaw:1.6},{stain:'PAS'},{mask:1},{mask:2},{mask:3},{mask:4},{open:true,angle:42,azimuth:161}]){
    const frame=render({...pose,...change}).pixels
    assert.ok(frame.some(x=>x>0))
    assert.notDeepEqual(full,frame)
  }
  assert.equal(spaceCast(src.topic,1),false)
  assert.equal(spaceCast(src.topic,2),true)
})
test('colon projections carry an ID buffer for the camera and the selected specimen',()=>{
  for(const specimen of specimens){
    const src={specimen}
    const render=tissueRenderer(src,baked(src))
    const {ids,pixels}=render(pose)
    assert.ok(new Set(ids).size>=9)
    for(let k=0;k<ids.length;k++)if(ids[k])assert.ok(ids[k]<=30&&pixels[k*4+3]===255)
  }
})
