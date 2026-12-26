import {readFileSync,statSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import test from 'node:test'
import {organs3d,modelSource,associated,gross} from '../src/human/atlas.ts'
import {units} from '../src/human/unitIndex.ts'
import {grids} from '../src/human/emData.ts'
import {modelFor} from '../src/human/em.ts'
import {unpackMesh} from '../src/meshData.ts'
import {contours} from '../src/meshSlice.ts'
import {contains,regions} from '../src/human/loops.ts'
const path='public/specimens/'
const load=name=>new Uint8Array(inflateSync(readFileSync(path+name+'.vol'))).buffer
const read=(id,turn=false)=>unpackMesh(load((turn?'turn-':'human-')+id))
const html=readFileSync(path+'human.html','utf8')

function parts(data){
  const result=new Map()
  const {vertices,indices}=data
  const pos=new Int16Array(vertices.buffer,vertices.byteOffset,vertices.length/2)
  for(let i=0;i<vertices.length;i+=12){
    const k=vertices[i+9]+1
    if(!result.has(k))result.set(k,[32767,32767,32767,-32767,-32767,-32767])
    const b=result.get(k)
    for(let a=0;a<3;a++){
      const c=pos[i/2+a]
      b[a]=Math.min(b[a],c);b[a+3]=Math.max(b[a+3],c)
    }
  }
  for(let i=0;i<indices.length;i+=3){
    const k=vertices[indices[i]*12+9]
    if(k!==vertices[indices[i+1]*12+9]||k!==vertices[indices[i+2]*12+9])assert.fail('Triangle spans two display materials')
  }
  return result
}

test('motion meshes retain all labelled anatomy and bounds, including small eye and brain structures',()=>{
  assert.equal(organs3d.length,48)
  assert.equal(organs3d.flatMap(m=>m.parts).length,648)
  for(const m of [...organs3d,...grids.map(modelFor)]){
    const full=read(m.id),draft=read(m.id,true)
    assert.equal(full.vertices.length,m.verts*12,m.id)
    assert.equal(full.indices.length,m.tri*3,m.id)
    const source=parts(full),moved=parts(draft)
    assert.deepEqual([...source.keys()].sort((a,b)=>a-b),m.parts.map(p=>p.index),m.id)
    assert.deepEqual(source,moved,m.id)
    assert.ok(draft.indices.length<full.indices.length,m.id)
    assert.ok(draft.indices.length/3<=35000,m.id)
    assert.ok(statSync(path+'turn-'+m.id+'.vol').size<280000,m.id)
    if(!m.id.startsWith('em-')){
      assert.ok(html.includes('id="'+modelSource(m).split('#')[1]+'"'),m.id)
      assert.ok(statSync(path+'human-'+m.id+'.webp').size>400)
    }
    for(const linked of associated[m.id]??[])assert.equal(gross(linked).id,linked)
  }
})

test('paired 3D edges have coincident endpoints and opposite winding on original free boundaries',()=>{
  let linked=0
  for(const model of organs3d){
    const {vertices,indices,seams}=read(model.id)
    if(!seams)continue
    linked++
    const n=vertices.length/12
    const xyz=new Int16Array(vertices.buffer,vertices.byteOffset,vertices.length/2)
    const oriented=new Map()
    for(let i=0;i<seams.length;i+=4){
      const [a,b,c,d]=seams.subarray(i,i+4)
      for(const [u,v] of [[a,c],[b,d]])for(let j=0;j<3;j++)assert.equal(xyz[6*u+j],xyz[6*v+j],model.id)
      for(const e of [a*n+b,d*n+c]){
        assert.ok(!oriented.has(e),model.id);oriented.set(e,0)
      }
    }
    for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
      const a=indices[i+j],b=indices[i+(j+1)%3]
      if(oriented.has(a*n+b))oriented.set(a*n+b,oriented.get(a*n+b)+1)
      if(oriented.has(b*n+a))assert.fail('Internal edge used to seal '+model.id)
    }
    assert.ok([...oriented.values()].every(n=>n===1),model.id)
  }
  assert.equal(linked,16)
})

const mm=(id,axis=2,depth=0,angle=0)=>contours(read(id),axis,depth,angle)
const visible=()=>true
test('sections close across verified surfaces only, preserving recessed and luminal spaces',()=>{
  const colon=regions(mm('large-intestine'),visible)
  // Box at the hepatic flexure includes redundant outside and inside annotations.
  const inside=(x,y)=>colon.filter(r=>r.closed&&r.arcs.reduce((odd,o)=>odd!==contains(o.path,x/gross('large-intestine').mm,y/gross('large-intestine').mm),false))
  assert.equal(inside(-73,-99).length,0)
  assert.ok(inside(-97,-100).length>0)
  assert.ok(colon.some(r=>r.closed&&r.arcs.length>1&&r.shared))
  const kidney=mm('kidney')
  const column=r=>r.arcs.some(o=>o.patches?.includes(4)&&o.patches.includes(1))
  assert.ok(regions(kidney,visible).some(column))
  assert.ok(!regions(kidney,id=>id!==2).some(column))
  const lungs=regions(mm('lung'),visible)
  assert.equal(lungs.filter(r=>r.closed&&r.shared&&r.id<=22&&r.area>.05).length,5)
  for(const id of ['pancreas','spleen','kidney','liver','lung','large-intestine']){
    for(const axis of [0,1,2])for(const angle of [0,-38,53]){
      const raw=mm(id,axis,.08,angle)
      for(const line of raw)assert.ok(line.path.every(Number.isFinite))
      const filled=regions(raw,visible)
      assert.ok(filled.every(r=>!r.closed||r.arcs.every(a=>a.closed)&&!r.arcs[0].inward))
    }
  }
  const spleen=mm('spleen')
  assert.ok(spleen.some(p=>p.closed&&p.patches?.length>=3))
  const open=read('spleen');delete open.seams
  assert.ok(!contours(open,2,0).some(p=>p.closed),'independent projected endpoints must not be joined')
})

test('all 30 functional tissue diagrams include a visible pixel for each named structure',()=>{
  assert.equal(units.length,30)
  assert.equal(units.flatMap(u=>u.parts).length,270)
  for(const u of units){
    assert.equal(gross(u.organ).id,u.organ)
    const ids=new Uint8Array(load('unit-'+u.key))
    assert.equal(ids.length,u.width*u.height)
    const count=new Uint32Array(256)
    for(const id of ids)count[id]++
    assert.ok(html.includes('id="'+u.key+'"'))
    for(const p of u.parts){
      assert.ok(p.en&&p.ko&&count[p.id]>0,u.key+' '+p.ko)
      assert.equal(ids[p.y*u.width+p.x],p.id,u.key+' '+p.ko)
    }
  }
})

import {scope,planeVector,mapAxes,facing,seesCut} from '../src/human/framing.ts'
import {guides,guideView} from '../src/human/guides.ts'
import {basis} from '../src/human/tomogram.ts'
test('anatomy guides show known structures, rotate about real bounds and use valid sections',()=>{
  assert.deepEqual(new Set(Object.keys(guides)),new Set(organs3d.map(m=>m.id)))
  assert.equal(Object.values(guides).flat().length,97)
  for(const model of organs3d){
    const mesh=read(model.id),bounds=scope(mesh)
    for(const g of guides[model.id]){
      const key=model.id+' / '+g.title
      for(const id of [...g.show??[],...g.hide??[],...g.fit??[]])assert.equal(model.parts[id-1]?.index,id,key)
      const {pose,hidden,plane}=guideView(model,g,bounds,[])
      assert.ok(g.tip.length>19&&g.title.length>2,key)
      assert.ok((g.fit??[]).every(index=>!hidden.includes(index)),key)
      assert.ok(pose.zoom>=.6&&pose.zoom<=6&&Number.isFinite(pose.yaw)&&Math.abs(pose.pitch)<=Math.PI/2,key)
      if(pose.pivot)assert.ok(pose.pivot.every(x=>Math.abs(x)<=1.01),key)
      if(g.window!==undefined)assert.equal(model.id,'lung-ct')
      if(!g.cut)continue
      assert.ok(seesCut(pose,plane),key)
      const outlines=contours(mesh,plane.axis,plane.depth,plane.angle)
      assert.ok(regions(outlines,n=>!hidden.includes(n)).length>0,key)
    }
  }
})
test('frontal 3D and the section map have identical orientation for either retained side',()=>{
  for(const axis of [0,1,2])for(const angle of [-89,-39,0,17,89])for(const reverse of [false,true]){
    const plane={axis,angle,reverse,depth:.1}
    const {yaw:y,pitch:p}=facing(plane,true),{n,u,v}=basis(axis,angle)
    const [sx,sy]=mapAxes(plane)
    const right=[Math.cos(y),0,-Math.sin(y)]
    const down=[Math.sin(y)*Math.sin(p),-Math.cos(p),Math.cos(y)*Math.sin(p)]
    const eye=[Math.sin(y)*Math.cos(p),Math.sin(p),Math.cos(y)*Math.cos(p)]
    for(let i=0;i<3;i++){
      assert.ok(Math.abs(planeVector(plane)[i]-eye[i])<1e-8)
      assert.ok(Math.abs(n[i]*(reverse?-1:1)-eye[i])<1e-8)
      assert.ok(Math.abs(u[i]*sx-right[i])<1e-8)
      assert.ok(Math.abs(v[i]*sy-down[i])<1e-8)
    }
  }
})

import {ruler} from '../src/human/ruler.ts'
import {through} from '../src/human/framing.ts'
import {isBloodVessel,isLymphVessel} from '../src/human/atlas.ts'

test('physical scale spans gross, micrometre and FIB-SEM views',()=>{
  for(const [px,label] of [[10,'5 mm'],[178,'200 μm'],[163000,'200 nm']]){
    const bar=ruler(px)
    assert.equal(bar.label,label)
    assert.ok(bar.width<=66&&bar.width>=25)
  }
  assert.deepEqual(ruler(0),{width:0,label:''})
})

test('layer toggles keep lymphatic vessels distinct from blood vessels and valves',()=>{
  assert.equal(gross('aorta').parts.filter(isBloodVessel).length,12)
  assert.equal(gross('lymph-node').parts.filter(isLymphVessel).length,3)
  for(const organ of organs3d)for(const part of organ.parts){
    if(isLymphVessel(part)||part.label.endsWith('valve'))assert.ok(!isBloodVessel(part))
  }
})

test('targeted cuts meet each selected label including thin and discontinuous surfaces',()=>{
  const full=process.env.FULL_SECTIONS==='1'
  let total=0
  for(const model of organs3d){
    const mesh=read(model.id),bounds=scope(mesh)
    for(const {index:id,ko} of model.parts){
      const {pivot,zoom}=bounds([id],true)
      assert.ok(pivot.every(Number.isFinite)&&zoom>=1&&zoom<=64)
      for(const axis of full?[0,1,2]:[id%3])for(const angle of full?[0,39]:[id%2?39:0]){
        total++
        const d=through(mesh,id,{axis,angle,reverse:true,depth:0},pivot)
        const items=regions(contours(mesh,axis,d,angle),()=>true)
        const hit=items.some(r=>r.id===id||r.arcs.some(a=>a.material===id-1||a.patches?.includes(id-1)))
        assert.ok(hit,model.id+' '+ko+' '+axis+' '+angle)
      }
    }
  }
  assert.equal(total,648*(full?6:1))
})

test('indexed cuts and fresh scans have the same exact open chains, holes and seam joins',()=>{
  const mesh=read('lung-ct')
  const first=contours(mesh,2,0,19)
  const saved=structuredClone(first)
  for(const [axis,angle] of [[2,19],[1,-41],[0,0],[2,19]]){
    // Include tied quantisation boundaries and both sides of a bin edge.
    const edge=1562.5*(1.6/32767)
    for(const d of [0,.5,edge,-edge,.32,0,edge+1e-11,edge-1e-11,-.875,1.5]){
      assert.deepEqual(contours(mesh,axis,d,angle),contours({...mesh},axis,d,angle))
    }
  }
  assert.deepEqual(first,saved)
})
