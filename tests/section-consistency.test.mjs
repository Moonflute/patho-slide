import {test} from 'node:test'
import assert from 'node:assert/strict'
import {section,worldPoint,H,W,D} from '../src/anatomy.ts'
import {make,block} from '../src/cut/session.ts'
import {patterns} from '../src/atlasCatalog.ts'
import {field,prepareOrgan} from '../src/microanatomy.ts'
import {prepareLayer} from '../src/slide.ts'
import {tissueRenderer} from '../src/tissueVolume.ts'
import {sampleVolume} from '../src/volumeData.ts'
import {cellProbe} from '../src/cytology.ts'

// View the same physical point through arbitrary slices. Test unfiltered
// optical density; the field of the objective differs between planes.
const states=['GI-01',...Object.keys(patterns)].flatMap(id=>
  Array.from({length:id==='GI-01'?4:2},(_,variant)=>[id,variant]))
function pose(x,y,z,angle,azimuth){
  const p=section({angle,azimuth,position:100})
  const across=x*p.sa+z*p.ca
  return {angle,azimuth,position:50+50*(y*p.cos+across*p.sin)/p.offset,
    u:x*p.ca-z*p.sa,v:across*p.cos-y*p.sin}
}
function at(id,i,coords,angle,azimuth){
  const point=pose(...coords,angle,azimuth)
  const p=worldPoint(section(point),point.u,point.v)
  assert.ok(Math.hypot(p.x-coords[0],p.y-coords[1],p.z-coords[2])<1e-8)
  const view={...point,...block(id,i),zoom:400,w:2,h:2,mask:0,focus:0,stain:'H&E'}
  const {layer:l,rows}=(id==='GI-01'?prepareLayer:prepareOrgan)(view)
  rows(1,2)
  return [l.cells[3],l.kinds[3],l.affinity[3],...l.data.slice(12),...l.pas.slice(12)]
}
test('180 conditions retain cell, region and pigment at intersecting axial and oblique cuts',()=>{
  let checks=0
  for(const [id,i] of states){
    for(let k=1;k<=19;k++){
      const point=[Math.sin(k*81)*1.3,id==='HEM-02'?.001:Math.sin(k*5.1)*.58,Math.cos(k*17)*.91]
      const a=at(id,i,point,0,0)
      for(const [angle,azimuth] of [[90,0],[43,127],[22,313]]){
        const b=at(id,i,point,angle,azimuth)
        assert.deepEqual(b,a,[id,i,k,angle,azimuth].join('/'))
        checks++
      }
    }
  }
  assert.equal(checks,10260)
})
test('a single cell has a centre and two poles through successive planes',()=>{
  const probe=cellProbe()
  const cell=[0,0,0,.12,.3,1.21]
  const hits=Array.from({length:241},(_,i)=>({...probe((i-120)*.0005,0,0,cell,0,0,false)}))
  const core=hits.filter(q=>q.d<1&&q.key===0)
  assert.ok(core.length>50)
  assert.ok(core.at(0).d>.9&&core.at(-1).d>.9)
  assert.ok(Math.min(...core.map(q=>q.d))<.25)
})
test('full-resolution oblique cap IDs agree with the analytic field on both sides of a sparse volume',()=>{
  const w=91,h=83
  for(const topic of ['GU-01','BR-01','HPB-01','TH-03','GI-08','EN-01','HEM-02']){
    const src={topic,altered:false}
    const render=tissueRenderer(src,sampleVolume(src,12))
    const sample=field(topic,false)
    for(const [angle,azimuth,position,sign] of [[41,22,49,1],[62,145,56,-1],[0,0,50,1]]){
      const p=section({angle,azimuth,position})
      const yaw=azimuth*Math.PI/180+(sign<0?Math.PI:0),pitch=sign*(90-angle)*Math.PI/180
      const {ids,scale}=render({...make(topic),angle,azimuth,position,pitch,yaw,zoom:1.21,
        mask:0,selected:null,fine:true,w,h,open:true})
      let n=0
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const u=sign*(i+.5-w/2)/scale,v=(j+.5-h/2)/scale
        const {x,y,z}=worldPoint(p,u,v)
        if(Math.abs(x)>W-1e-6||Math.abs(y)>H-1e-6||Math.abs(z)>D-1e-6)continue
        const code=sample(x,y,z)
        if(!(code&255)||(code&255)===5)continue
        assert.equal(ids[i+j*w],code>>8,[topic,angle,i,j].join('/'))
        n++
      }
      assert.ok(n>=5,topic+' '+angle+' '+n)
    }
  }
})
