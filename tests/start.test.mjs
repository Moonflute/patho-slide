import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {organs,sectionFor,codes,modules,sampleCount,readingCount,caseCount,isMode} from '../src/start/index.ts'
import {organs3d} from '../src/human/atlas.ts'
import {parsePlan} from '../src/catalog.ts'
import {readings} from '../src/reading.ts'
import {pairFor,scans} from '../src/wsi.ts'
import {kind} from '../src/studio/optics.ts'
import {findCase} from '../src/cases/directory.ts'
import {findStudy,studies} from '../src/clinical/directory.ts'
import {stains} from '../src/gallery.ts'

test('all seven tasks are opt-in and all entry previews are small',()=>{
  const list=Object.keys(modules)
  assert.equal(list.length,7)
  for(const key of list){
    assert.ok(isMode(key))
    assert.equal(sectionFor(key),key==='practice'?'slide/practice':'start/'+key)
  }
  for(const bad of ['unknown','','__proto__','constructor'])assert.equal(isMode(bad),false)
  for(const key of ['kidney','mucosa','adenoma']){
    const image=readFileSync('public/specimens/home-'+key+'.webp')
    assert.ok(image.byteLength<35000)
    assert.equal(image.toString('ascii',8,12),'WEBP')
  }
  for(const s of studies)assert.ok(existsSync('public/specimens/assay-'+s.id+'.webp'))
  for(const [id] of stains)assert.ok(existsSync('public/specimens/card-'+id+'.webp'))
})
test('organ shelf covers every WSI exactly once, with real links and no false pairs',()=>{
  const topics=parsePlan(readFileSync('PLAN.md','utf8'))
  assert.deepEqual([organs.length,sampleCount,readingCount,caseCount],[18,45,23,39])
  const keys=organs.flatMap(o=>o.list)
  assert.deepEqual(keys.toSorted(),Object.keys(scans).toSorted())
  assert.ok(codes(keys))
  for(const bad of [new Set(),[null],['!'],['colon','colon'],{}])assert.equal(codes(bad),false)
  for(const o of organs){
    assert.ok(o.list.includes(o.normal))
    assert.equal(kind(o.normal),'정상 참고')
    for(const k of o.list)assert.equal(pairFor(k).first,o.key)
    assert.ok(topics.some(t=>t.id===o.model),o.key)
    assert.ok(organs3d.some(m=>m.id===o.gross),o.key)
    assert.equal(o.examples.length,o.list.filter(k=>kind(k)!=='정상 참고').length)
    if(o.examples.length){
      assert.ok(o.list.includes(o.read),o.key)
      assert.notEqual(kind(o.read),'정상 참고')
      assert.ok(readings.some(r=>r.key===o.read))
    }else assert.ok(!o.read)
    if(o.stain)assert.equal(findStudy(o.stain).topic,o.model)
    if(o.caseId){
      assert.ok(o.task)
      assert.equal(findCase(o.caseId).organ,o.key)
    }
  }
})
