import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {molecules} from '../src/molecules.ts'
import {routes,stories} from '../src/molecular/pathways.ts'
import {pathway,cellView} from '../src/molecular/scene.ts'
import {assemble,materials} from '../src/molecular/assembly.ts'
import {window3D} from '../src/molecular/camera.ts'
import {accelerated} from '../src/molecular/wasm.ts'
import {raster} from '../src/molecular/raster.ts'

const file=readFileSync('public/specimens/pathways.vol')
const table=JSON.parse(inflateSync(file))
const library=materials(table)
const keys=Object.keys(stories)
test('all 14 structures have a two-condition story and source links',()=>{
  assert.equal(keys.length,11)
  assert.deepEqual([...new Set(Object.values(routes))].sort(),[...keys].sort())
  assert.deepEqual(Object.keys(routes).sort(),molecules.map(m=>m.pdb).sort())
  for(const story of Object.values(stories)){
    assert.equal(new Set(story.compare).size,2)
    assert.equal(story.steps.length,4)
    assert.ok(story.steps.some(step=>step[3]))
    for(const [title,compartment,control] of story.steps)assert.ok(title&&compartment&&control.length>12)
    assert.ok(story.answer.length>30)
    for(const [,key] of story.sources)assert.match(key,/^[A-Z0-9]{6}$/)
  }
  assert.equal(Object.keys(table).length,19)
  assert.equal(table.p53.length,837)
  assert.equal(table.bcr.length,267)
  assert.equal(table.abl.length,263)
  assert.equal(table.egfr.length,1322)
  assert.ok(file.length<65000)
  const references=readFileSync('public/specimens/sculpt.html','utf8')
  for(const id of Object.keys(JSON.parse(readFileSync('scripts/molecular/components.json'))))
    assert.ok(references.includes('structure/'+id))
})

test('the displayed signal and position of the illustrative structures change with condition',()=>{
  const count=(scene,id)=>scene.instances.filter(p=>p.id===id).length
  const label=(scene,name)=>scene.labels.find(p=>p.title===name)
  for(const key of keys){
    const a=pathway(key,3,false),b=pathway(key,3,true)
    assert.notDeepEqual(a.instances,b.instances,key)
    assert.deepEqual(pathway(key,1,false),pathway(key,1,false))
    if(['ras','egfr','kit','her','braf','abl'].includes(key)){
      const membrane=b.instances.find(x=>x.id==='nuclear').at[1]
      assert.ok(label(b,'ERK').at[1]<membrane-1)
      assert.ok(label(a,'ERK').at[1]>membrane+1)
      assert.ok(label(a,'세포막')&&label(a,'핵막'))
      assert.equal(count(a,'transcript'),0)
      assert.equal(count(b,'transcript'),1)
    }
  }
  assert.equal(count(pathway('abl',0,true),'der22'),1)
  assert.equal(count(pathway('abl',0,false),'chr22'),1)
  assert.equal(count(pathway('abl',1,true),'bcr'),1)
  for(const key of ['wnt','vhl']){
    assert.equal(count(pathway(key,3,false),'core'),1)
    assert.equal(count(pathway(key,3,true),'transcript'),1)
  }
  assert.equal(count(pathway('p53',3,true),'transcript'),0)
  assert.equal(count(pathway('p53',3,false),'transcript'),1)
  assert.equal(count(pathway('ar',3,true),'are'),1)
  assert.equal(count(pathway('ar',3,false),'are'),0)
  assert.ok(count(pathway('idh',3,true),'mark')>count(pathway('idh',3,false),'mark'))
})

test('all 286 sampled scenes have valid topology, finite positions and bounded geometry',()=>{
  const pool={balls:[],rods:[]}
  let samples=0
  for(const key of keys)for(const alt of [false,true])for(let i=0;i<=12;i++){
    const s=pathway(key,.25*i,alt),mesh=assemble(s,library,pool)
    assert.ok(mesh.balls.length<10000&&mesh.balls.length>100, key)
    assert.ok(s.labels.length>=2)
    for(const {a,b,r} of mesh.rods)assert.ok(mesh.balls[a]&&mesh.balls[b]&&r>0)
    for(const {xyz,r,color} of mesh.balls)assert.ok(xyz.every(Number.isFinite)&&r>0&&color>=1)
    samples++
  }
  assert.equal(samples,286)
})
test('fast depth ordering retains the appearance of the full-order renderer',()=>{
  const native=accelerated(new WebAssembly.Module(readFileSync('src/molecular/spheres.wasm')))
  const cam=window3D(cellView(1.66),330,198)
  const portable=raster()
  for(const key of keys){
    const mesh=assemble(pathway(key,2.15,true),library)
    const a=new Uint8Array(native(mesh,cam,true)),b=new Uint8Array(portable(mesh,cam,true))
    const error=a.reduce((n,value,i)=>n+Math.abs(value-b[i]),0)/a.length
    assert.ok(error<.01,key+' mean error '+error)
  }
})
