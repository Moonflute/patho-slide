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
import {startIndex} from '../scripts/start-index.mjs'
import * as shelf from '../src/start/shelf.ts'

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
  assert.deepEqual([organs.length,sampleCount,readingCount,caseCount],[18,45,23,56])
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

test('the generated first screen has the latest links without loading each content module',()=>{
  assert.equal(readFileSync('src/start/shelfData.ts','utf8'),startIndex())
  assert.deepEqual(organs,JSON.parse(JSON.stringify(shelf.organs)))
})
test('Korean used on the start screen is included in the first of two disjoint font ranges',()=>{
  const css=readFileSync('src/font.css','utf8')
  const ranges=[...css.matchAll(/unicode-range:([A-F0-9U+,-]+)/g)].map(([,list])=>{
    const points=new Set()
    for(const span of list.split(',')){
      const [a,b=a]=span.slice(2).split('-').map(s=>parseInt(s,16))
      assert.ok(a<=b)
      for(let i=a;i<=b;i++)points.add(i)
    }
    return points
  })
  assert.equal(ranges.length,2)
  const [home,detail]=ranges
  assert.ok(detail.size&&home.isDisjointFrom(detail))
  for(const file of ['src/start/Start.tsx','src/start/index.ts','src/start/shelfData.ts','src/main.tsx','src/loadView.tsx','index.html']){
    const korean=readFileSync(file,'utf8').match(/[가-힣]/g)
    for(const char of new Set(korean))assert.ok(home.has(char.charCodeAt(0)),file+' '+char)
  }
})

test('photographic and molecular navigation previews retain the actual study references',async()=>{
  const {catalogue}=await import('../src/modelIndex.ts')
  const {molecules}=await import('../src/molecules.ts')
  const {bloodTerms}=await import('../src/marrow/dictionary.ts')
  const {modelGroup,groups}=await import('../src/start/groups.ts')
  const {normalForReading}=await import('../src/wsi.ts')
  const list=catalogue(parsePlan(readFileSync('PLAN.md','utf8')))
  assert.deepEqual(groups.models.map(g=>list.filter(m=>modelGroup(m.type)===g).length),[48,22,7,157,8,30])
  const names=[...Object.keys(scans).map(k=>'slide-'+k),...molecules.map(r=>'pdb-'+r.pdb),
    ...bloodTerms.filter(r=>!r.id.startsWith('pbc-')).map(r=>'bm-guide-'+r.id)]
  assert.equal(new Set(names).size,117)
  let bytes=0
  for(const name of names){
    const file=readFileSync('public/specimens/'+name+'.webp')
    assert.equal(file.toString('ascii',8,16),'WEBPVP8 ')
    assert.equal(file.readUInt16LE(26)&16383,96)
    assert.equal(file.readUInt16LE(28)&16383,96)
    bytes+=file.length
  }
  assert.ok(bytes<265000)
  for(const {key} of readings){
    const normal=normalForReading(key)
    assert.equal(kind(normal),'정상 참고')
    assert.equal(pairFor(normal).first,pairFor(key).first)
    assert.notEqual(kind(key),'정상 참고')
  }
})

import {buildMenus,menuFor} from '../src/start/menu.ts'
import {searchRows} from '../src/start/search.ts'
test('each lazy list matches the dictionary, with independent search terms and stable IDs',()=>{
  const menus=buildMenus(parsePlan(readFileSync('PLAN.md','utf-8')))
  const all=menuFor(menus,'all').rows
  assert.equal(all.length,new Set(all.map(r=>r.key)).size)
  const sizes={slides:45,pairs:79,hem:66,stain:26,models:272,mol:31,practice:1}
  for(const [id,n] of Object.entries(sizes)){
    const {rows,anatomical}=menuFor(menus,id)
    assert.equal(anatomical.length,id==='models'?organs3d.length:0)
    assert.equal(rows.length,n)
    assert.ok(rows.every(r=>!r.index&&!r.alias&&!r.synonyms))
    assert.deepEqual(rows.map(r=>r.path),all.filter(r=>r.id===id||id==='mol'&&r.exam).map(r=>r.path))
    assert.ok(Buffer.byteLength(JSON.stringify(rows))<(id==='models'?84000:32000))
  }
  const find=q=>searchRows(all,q).map(x=>x.key)
  for(const [q,name] of [['콩팥암','ccrcc'],['유방암','brca'],['대장암','coad'],['췌장암','pda'],['폐 샘암','luad'],['전립선암','prad']]){
    for(const type of ['read','wsi'])assert.ok(find(q).includes(type+'-'+name),q)
  }
  for(const [a,b] of [['중성구','호중구'],['샘종','선종'],['갑상선','갑상샘'],['BCR::ABL1','BCR-ABL1'],['HER2','HER-2']])assert.deepEqual(find(a),find(b))
  assert.equal(find('PS-005')[0],'wsi-kidney')
  assert.equal(find('GU-01')[0],'lab-GU-01')
  assert.deepEqual(find('유방 HER2').slice(0,2),['cases-her2-blocks','cases-lobular-her2'])
  assert.deepEqual(find(' '),[])
  assert.deepEqual(find('  -  '),[])
})
