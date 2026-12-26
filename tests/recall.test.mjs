import assert from 'node:assert/strict'
import test from 'node:test'
import {records,initial,collect,count} from '../src/recall/records.ts'
import {guideFeatures,panelFeatures,features,selectedFeature} from '../src/recall/categories.ts'
import {courses} from '../src/tour/courses.ts'
import {readTicket} from '../src/tour/progress.ts'
import {workups} from '../src/cases/workups.ts'
import {parsePair} from '../src/cases/studies.ts'
import {begin,kind} from '../src/studio/optics.ts'
import {options,recalled,record,pitfalls} from '../src/studio/review.ts'

const now=new Date(2026,10,20,11).getTime()
function scan(key,point=0,correct=true,certainty='보통'){
  const answer=correct?kind(key):options.find(k=>k!==kind(key))
  return record({key,point,track:'auto'},{view:begin(key,point),when:now,point,certainty,answer,reason:'시야 선택',
    evidence:'do not expose notes',differential:'do not expose differential'})
}
test('review uses the correct photographic pair, learning goal and guided step for every exercise',()=>{
  const rows=records(collect(),now)
  assert.equal(count(rows),137)
  assert.equal(count(rows,'unseen'),137)
  assert.equal(initial(rows),'unseen')
  for(const [key,n] of [['tour',24],['panel',68],['scan',45]]){
    assert.equal(count(rows.filter(r=>r.action.track===key)),n)
  }
  for(const course of courses)assert.equal(guideFeatures[course.id].length,course.steps.length)
  const photos=new Set()
  for(const [id,{steps}] of Object.entries(workups)){
    assert.equal(panelFeatures[id].length,steps.length)
    for(const step of steps)photos.add(id+'/'+step.pair.join('~'))
  }
  const guides=new Set()
  for(const {tag,action} of rows){
    assert.ok(features[tag])
    if(action.track==='panel'){
      const [,,id,encoded]=action.path.split('/')
      assert.ok(photos.delete(id+'/'+parsePair(id,encoded??'').join('~')))
    }else if(action.track==='tour'){
      const {id,at,path}=action
      guides.add(path)
      assert.deepEqual(readTicket({...action,origin:'review'},'#'+path),{id,at,origin:'review'})
      assert.equal(courses.find(c=>c.id===id).steps[at].path,path)
    }
  }
  assert.equal(photos.size,0)
  assert.equal(guides.size,24)
  for(const word of pitfalls)assert.ok(features[selectedFeature(word)])
})
test('missed questions, due slides and low-confidence readings stay distinct from successful ones',()=>{
  const data=collect()
  data.tours[0].answers=[false,true,null,true]
  data.panels={'her2-blocks':['new','review','passed'],'glioma-idh':['review','review']}
  data.scans=[scan('coad',0,false),scan('kidney',1),scan('adenoma',1,true,'낮음')]
  const list=records(data,now)
  assert.equal(count(list),137)
  assert.equal(count(list,'unseen'),129)
  assert.equal(count(list,'repeat'),4)
  assert.equal(count(list,'done'),4)
  assert.equal(initial(list),'repeat')
  const next=records(data,now+86400000)
  assert.equal(count(next,'repeat'),5)
  const scans=list.filter(r=>r.action.track==='scan')
  assert.doesNotMatch(JSON.stringify(scans),/do not expose|신장|종양|대장|이형성/)
  const trial=recalled(data.scans,'kidney')
  assert.equal(trial.point,0)
  assert.equal(recalled(data.scans,'coad').point,1)
  assert.equal(trial.prior,data.scans[1])
  assert.ok(data.scans.every(r=>r.view.key!==recalled(data.scans,'fresh').key))
  assert.ok(list.find(r=>r.title.startsWith('유방')&&r.bucket==='repeat').action.path.includes('~'))
})
