import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {studies,choices} from '../src/foundations.ts'
import {organs,photo,fields} from '../src/caseCatalog.ts'
import {plate} from '../src/plates.ts'
import {parsePlan} from '../src/catalog.ts'
import {patterns,defaultAngle,regionChange} from '../src/atlasCatalog.ts'
import {prepareOrgan} from '../src/microanatomy.ts'
import {reflect,whole,extend} from '../src/extent.ts'
import {sameSection} from '../src/slide.ts'

const view={zoom:100,w:240,h:193,position:50,angle:0,stain:'H&E',u:0,v:0,focus:0,topic:'GU-01'}
test('the 85 additional practical lessons have distinct drawings and complete labels',()=>{
  const ids=parsePlan(readFileSync('PLAN.md','utf8')).map(t=>t.id)
  const legacy=['GI-01','GI-02','E-08','L-02','L-01','T-01','C-01','C-02','C-03','E-03','S-01','H-01','H-02']
  assert.deepEqual(new Set([...legacy,...Object.keys(patterns),...Object.keys(studies)]),new Set(ids))
  assert.equal(Object.keys(studies).length,85)
  const duplicates=[]
  for(const id of Object.keys(studies)){
    const modes=choices(id)
    assert.ok(modes.length>=2&&studies[id][1].length>10,id)
    const results=new Map()
    for(let i=0;i<modes.length;i++){
      const commands=[]
      const context=new Proxy({},{
        set:(_,k,v)=>{commands.push(k,v);return true},
        get:(_,k)=>(...args)=>commands.push(k,...args)
      })
      plate(context,id,i,31)
      const signature=commands.join(',')
      if(results.has(signature))duplicates.push([id,results.get(signature),i])
      results.set(signature,i)
    }
  }
  assert.deepEqual(duplicates,[])
})
test('the 28 fields have photos and credits, with separate findings in every lesion model',()=>{
  assert.equal(fields.length,28)
  for(const id of Object.keys(patterns))assert.ok(regionChange(id),id)
  for(let i=0;i<28;i++){
    const {url,credit,link}=photo(i)
    assert.ok(statSync('public/'+url).size>10000,url)
    assert.ok(credit.includes('CC'))
    assert.ok(statSync('public/'+link.split('#')[0]).size>0)
    const topic=i<4?'GI-03':organs[Math.floor(i/4)][0]
    const model={...view,topic,angle:defaultAngle(topic),disease:i%4,altered:i===9,zoom:200}
    const job=prepareOrgan(model)
    job.rows(0,model.h)
    assert.equal(job.layer.kinds.includes(5),!!(i%4),topic+' '+i)
    assert.ok(!sameSection(model,{...model,disease:(i+1)%4}))
  }
})
test('wide view folds only at model edges and carries the source IDs and both stains',()=>{
  assert.equal(reflect(1,-2,2),1)
  assert.equal(reflect(-2.5,-2,2),-1.5)
  assert.equal(reflect(2.5,-2,2),1.5)
  const job=prepareOrgan(whole(view))
  job.rows(0,job.layer.view.h)
  const extended=extend(job.layer,view)
  assert.equal(extended.data.length,view.w*view.h*4)
  assert.ok(extended.cells.filter(id=>id).length>.97*view.w*view.h)
  assert.ok(extended.cells.every(id=>id>=0&&id<=4))
  assert.notDeepEqual(extended.data,extend(job.layer,{...view,stain:'PAS'}).data)
})
