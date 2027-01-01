import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {unpackMesh} from '../src/meshData.ts'
import {readings} from '../src/reading.ts'
import {palette} from '../src/molecular/pockets.ts'
import {molecules} from '../src/molecules.ts'
import {dyes,specialStain} from '../src/stainLab.ts'
import {prepareLayer} from '../src/slide.ts'
import {prepareOrgan} from '../src/microanatomy.ts'
import {staining,stains} from '../src/stainGallery.ts'
import {scans,pairFor} from '../src/wsi.ts'
import {parsePlan} from '../src/catalog.ts'
import {modelList} from '../src/atlasModels.ts'
import {windowTiles} from '../src/atlasIndex.ts'
import {contours} from '../src/meshSlice.ts'
import {specimens} from '../src/sculptCatalog.ts'

const plan=parsePlan(readFileSync('PLAN.md','utf8'))
test('resident index resolves all source pairs, both landmarks, alternate stains and models',()=>{
  assert.equal(new Set(readings.map(r=>r.key)).size,23)
  const check=path=>assert.ok(statSync('public/'+path).size>0,path)
  for(const r of readings){
    assert.ok(plan.some(t=>t.id===r.topic))
    if(r.pdb)assert.ok(molecules.some(m=>m.pdb===r.pdb))
    if(r.stain)assert.ok(stains.some(s=>s[0]===r.stain))
    const first=pairFor(r.key).first
    assert.notEqual(first,r.key)
    for(const key of [first,r.key]){
      const scan=scans[key]
      for(const point of [0,1])for(const w of [800,200]){
        const tiles=windowTiles(key,w,point)
        assert.ok(tiles.length>0&&tiles.length<17)
        for(const t of tiles)check(t.src)
        const step=w===200&&key!=='colon'?128:key==='colon'&&w===800?2048:512
        const x=scan.points[point][0]
        const t=tiles[0].style
        assert.ok(Math.abs(parseFloat(t.left)/100*w-(Math.floor((x-w/2/scan.mpp)/step)*step-x)*scan.mpp-w/2)<.01)
      }
    }
  }
  for(const [key] of stains){
    check('lesions/'+key+'.webp')
    assert.equal(staining[key].length,2)
  }
  const list=modelList(plan)
  assert.equal(list.length,164)
  assert.equal(list.filter(x=>x.precise).length,7)
  for(const row of list)check(row.poster)
})
test('simulated stains preserve identities, change pixels and reuse masks when panning',()=>{
  const base={w:240,h:175,u:0,v:0,zoom:200,focus:0,position:50,angle:0,stain:'H&E'}
  for(const topic of [undefined,'GI-08','HPB-01']){
    const view={...base,topic},make=topic?prepareOrgan:prepareLayer
    const draw=(x,prev)=>{
      const job=make({...view,u:x},prev)
      job.rows(0,view.h)
      return job.layer
    }
    const layer=draw(0)
    const moved=draw(4.1/240*12,layer),independent=draw(4.1/240*12)
    assert.deepEqual(moved.affinity,independent.affinity)
    const ids=layer.cells.slice(),original=layer.data.slice()
    const seen=new Set()
    for(const stain of Object.keys(dyes)){
      const output=specialStain(layer,stain)
      seen.add(output.reduce((total,x,i)=>total+x*(i%13),0))
      assert.deepEqual(layer.cells,ids)
      assert.deepEqual(layer.data,original)
      assert.deepEqual(specialStain(moved,stain),specialStain(independent,stain))
    }
    if(!topic)assert.equal(seen.size,6)
  }
})
function mesh(name){
  const b=inflateSync(readFileSync('public/specimens/'+name+'.vol'))
  const data=unpackMesh(Uint8Array.from(b).buffer)
  assert.equal(b.length,8+data.vertices.length+data.indices.byteLength)
  assert.equal(data.indices.length%3,0)
  return data
}
test('assembled PDBs have indexed triangles for every selectable structure at both resolutions',()=>{
  assert.equal(new Set(molecules.map(m=>m.pdb)).size,14)
  for(const m of molecules){
    if(m.pair)assert.ok(readings.some(r=>r.key===m.pair))
    if(m.related)assert.ok(molecules.some(r=>r.pdb===m.related))
    for(const suffix of ['','-draft']){
      const {vertices,indices}=mesh('pdb-'+m.pdb+'-sculpt'+suffix)
      const groups=new Set()
      for(const index of indices){
        const material=vertices[index*12+9]
        groups.add(palette[material][1])
      }
      assert.deepEqual([...groups].sort(),m.parts.map((_,i)=>i+1),m.pdb+suffix)
    }
  }
})
test('cut matches the mesh on all three axes and leaves open surfaces uncapped',()=>{
  const tetra={vertices:new Uint8Array(12*4),indices:new Uint32Array([0,2,1,0,3,1,0,2,3])}
  const v=new Int16Array(tetra.vertices.buffer)
  v[2]=-2000;v[8]=v[14]=v[20]=2000
  v[6]=v[13]=2000;v[18]=-2000
  const [shape]=contours(tetra,2,0)
  assert.ok(shape.closed&&shape.path.length===6)
  assert.ok(Math.abs(Math.max(...shape.path)-1000*1.6/32767)<1e-6)
  assert.equal(contours({...tetra,indices:tetra.indices.slice(0,3)},2,0)[0].closed,false)
  for(const [name,spec] of Object.entries(specimens)){
    const model=mesh(name+'-sculpt')
    for(const axis of [0,1,2]){
      const paths=contours(model,axis,0)
      assert.ok(paths.length>1,name+'/'+axis)
      assert.ok(paths.every(p=>p.path.every(Number.isFinite)&&spec.materials[p.material]))
      assert.equal(contours(model,axis,1.6).length,0)
    }
  }
})
