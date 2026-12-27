import assert from 'node:assert/strict'
import test from 'node:test'
import {contents,pageOf,searchChapters} from '../src/digital/book/index.ts'
import {references} from '../src/digital/book/references.ts'
import {labs} from '../src/digital/guide.ts'
import {aggregate,learn,cohort,evaluate} from '../src/digital/models.ts'

test('Each lab has a stand-alone chapter, a worked example, references and a reasoned answer',()=>{
  assert.deepEqual(contents.map(c=>c.id),labs.map(([id])=>id))
  assert.equal(new Set(contents.map(c=>pageOf(c.id))).size,16)
  const used=new Set()
  for(const c of contents){
    assert.ok(c.question&&c.answer&&c.review.every(Boolean),c.id)
    assert.ok(c.blocks.some(b=>b[0]==='math'),c.id)
    assert.ok(c.blocks.some(b=>b[0]==='table'),c.id)
    assert.ok(c.blocks.filter(b=>b[0]==='text').length>=2,c.id)
    assert.ok(c.sources.length>=2)
    for(const key of c.sources){
      const [title,url]=references[key]
      assert.ok(title&&url.startsWith('https://'),key)
      used.add(key)
    }
  }
  assert.deepEqual([...used].sort(),Object.keys(references).sort())
})
test('Korean, English, symbols and text from worked examples can be located in the index',()=>{
  for(const [query,id] of [['나이퀴스트','scale'],['HoVer-Net','segment'],['실제 60%','split'],['DICOM 원점','coords'],
    ['pSv0zz',null],['Brier Score','split'],['Ki-67','ihc'],['H&E','color'],['임상 도입','drift']]){
    const matches=searchChapters(query).map(c=>c.id)
    if(id)assert.ok(matches.includes(id),query)
    else assert.deepEqual(matches,[])
  }
})
test('Numerical examples correspond to the virtual cohort, gradients and patch contributions',()=>{
  const text=id=>JSON.stringify(contents.find(c=>c.id===id))
  const training=learn([-.2,.4,0],1)
  for(const loss of [training.loss,learn(training.next,1).loss])assert.ok(text('train').includes(loss.toFixed(4)))
  const a=aggregate([])
  for(const n of [a.score,a.weights[10],a.weights[11],a.parts[10],a.parts[11],aggregate([11]).score])
    assert.ok(text('mil').includes(n.toFixed(3)))
  for(const mode of [0,1,2]){
    const {data}=cohort(mode),m=evaluate(data,.5)
    assert.ok(text('split').includes('FP '+m.fp+', FN '+m.fn))
    assert.ok(text('split').includes((m.tp+m.tn)+'/'+data.length))
  }
  assert.ok(text('metrics').includes((100*90/585).toFixed(1)+'%'))
})
