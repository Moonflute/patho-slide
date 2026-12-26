import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import test from 'node:test'
import {courses,findCourse} from '../src/tour/courses.ts'
import {answered,learn,parse,readTicket,tourPath} from '../src/tour/progress.ts'
import {scans} from '../src/wsi.ts'
import {readings} from '../src/reading.ts'
import {parsePair} from '../src/cases/studies.ts'
import {studies} from '../src/clinical/directory.ts'
import {specimens} from '../src/plexus/directory.ts'
import {series} from '../src/sections/directory.ts'

test('28 observation tasks link to seven independent four-step courses and existing materials',()=>{
  assert.equal(courses.length,7)
  assert.equal(findCourse('none'),undefined)
  assert.equal(tourPath(),'start/guide')
  const paths=new Set()
  for(const course of courses){
    assert.equal(course,findCourse(course.id))
    assert.equal(course.steps.length,4)
    assert.ok(existsSync('public/specimens/'+course.thumb+'.webp'))
    assert.equal(tourPath(course.id),'start/guide/'+course.id)
    assert.equal(new Set(course.steps.map(s=>s.answer)).size,3)
    for(const [at,step] of course.steps.entries()){
      assert.ok(step.reason.length>=42&&step.instruction.length>16&&step.question.endsWith('?'))
      assert.ok(step.options[step.answer])
      assert.equal(new Set(step.options).size,3)
      const p=step.path.split('/')
      if(p[0]==='slide')assert.ok(Object.hasOwn(scans,p[1]))
      else if(p[0]==='atlas'){
        if(p[1]==='read')assert.ok(readings.some(r=>r.key===p[2]))
        else if(p[1]==='cases')assert.deepEqual(parsePair(p[2],p[3]),p[3].split('~'))
        else if(p[1]==='stain')assert.ok(studies.some(r=>r.id===p[2]))
        else assert.ok(['mol','hem'].includes(p[1]))
      }else if(p[0]==='anatomy'&&p[1]==='tissue')assert.ok(series.some(s=>s.id===p[2]))
      else if(p[0]==='anatomy'&&p[1]==='plexus')assert.ok(specimens.some(s=>s.id===p[2]))
      else assert.ok(/^(blood\/|anatomy\/barrier\/|GI-01$)/.test(step.path))
      assert.deepEqual(readTicket({id:course.id,at},'#'+step.path),{id:course.id,at})
      paths.add(step.path)
    }
  }
  assert.equal(paths.size,28)
})
test('answers survive a partial session, skip unanswered items, revise and clear without storing any text',()=>{
  const empty=parse(null,4)
  assert.deepEqual(empty,{answers:[null,null,null,null],recent:null})
  for(const invalid of [true,false,null,'',5,[],{answers:'xxxx',recent:4},{recent:-1}])
    assert.deepEqual(parse(invalid,4),empty)
  const entry=learn(empty,1)
  assert.equal(entry.recent,1)
  assert.equal(answered(entry),0)
  const first=learn(entry,1,false)
  assert.equal(answered(first),1)
  assert.equal(first.recent,2)
  const skipped=learn(learn(first,2,true),3,true)
  assert.equal(skipped.recent,0)
  const all=learn(skipped,0,true)
  assert.equal(answered(all),4)
  assert.deepEqual(all.answers,[true,false,true,true])
  const fixed=learn(all,1,true)
  assert.equal(answered(fixed),4)
  assert.equal(fixed.answers.every(Boolean),true)
  assert.equal(learn(fixed,-1),fixed)
  assert.deepEqual(parse({answers:[true,0,'secret',false,true],recent:2,notes:'test'},4),{answers:[true,null,null,false],recent:2})
  for(const invalid of [{},undefined,false,{id:123,at:0},{id:'colon',at:4},{id:'colon',at:-1},{id:'colon',at:'0'},{id:'../id',at:0}])
    assert.equal(readTicket(invalid,'#slide/mucosa'),null)
  for(const hash of ['','#','#start','#start/guide','#start/slides'])
    assert.equal(readTicket({id:'colon',at:2},hash),null)
})
