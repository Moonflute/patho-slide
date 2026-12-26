import test from 'node:test'
import assert from 'node:assert/strict'
import {begin,fields,kind,limits,scanKeys} from '../src/studio/optics.ts'
import {chooseTrial,difficult,intervals,isLog,merge,nextLabel,opening,options,queue,record} from '../src/studio/review.ts'

const now=new Date(2026,2,7,13,32).getTime()
const wrong=key=>options.find(text=>text!==kind(key))
const trial=key=>({key,point:0,track:'auto'})
const answer=(t,when=now,props={})=>record(t,{when,view:opening(t),point:t.point,answer:kind(t.key),certainty:'보통',
  evidence:'배열',differential:'염증',reason:'',...props})
const again=(prior,time=prior.due,props={})=>answer({key:prior.view.key,prior,point:1-prior.point,track:'auto'},time,props)
const first=answer(trial('mucosa'))

test('all WSI fields are addressable without repetition and due work takes priority',()=>{
  const log=[]
  assert.equal(scanKeys.length,45)
  assert.deepEqual(options.map(a=>scanKeys.filter(k=>a===kind(k)).length),[22,4,4,15])
  for(let i=0;i<scanKeys.length;i++){
    const t=chooseTrial(log,log[0]?.view.key,'auto',now,()=>i%2?.999:0)
    assert.ok(t&&!t.prior)
    assert.equal(t.point,i%2)
    assert.equal(fields(t.key).length,2)
    assert.deepEqual(opening(t),begin(t.key,i%2))
    assert.notDeepEqual(begin(t.key,0),begin(t.key,1))
    log.unshift(answer(t,now+i))
    assert.ok(isLog(log))
  }
  assert.equal(chooseTrial(log,undefined,'fresh',now),undefined)
  assert.equal(chooseTrial(log,undefined,'due',now),undefined)
  assert.equal(chooseTrial(log,undefined,'difficult',now),undefined)
  const a=log.at(-1)
  assert.equal(chooseTrial(log,undefined,'auto',now).key,a.view.key)
  assert.equal(chooseTrial(log,a.view.key,'auto',now).key,log.at(-2).view.key)
  const t=chooseTrial([a],undefined,'auto',a.due)
  assert.equal(t.key,a.view.key)
  assert.equal(t.point,1-a.point)
  assert.equal(queue(log,a.due).due.length,45)
  assert.notEqual(chooseTrial([a],undefined,'auto',a.due-1).key,a.view.key)
  assert.equal(chooseTrial([a],a.view.key,'due',a.due),undefined)
})
test('due dates use local calendar boundaries; early and uncertain answers do not skip intervals',()=>{
  let row=first
  assert.equal(nextLabel(row.due,now),'내일')
  for(const step of [...intervals,60,60]){
    const d=new Date(row.when)
    d.setDate(d.getDate()+step)
    d.setHours(0,0,0,0)
    assert.equal(row.due,d.getTime())
    const repeated=again(row,row.when+5000)
    assert.equal(repeated.due,row.due)
    assert.equal(repeated.streak,row.streak)
    row=again(row)
    assert.equal(row.attempts,row.matches)
    assert.equal(row.previous.previous,undefined)
  }
  const uncertain=again(row,row.due,{certainty:'낮음'})
  assert.equal(nextLabel(uncertain.due,uncertain.when),'내일')
  assert.ok(difficult(uncertain))
  assert.equal(uncertain.streak,1)
  assert.equal(again(uncertain).streak,1)
  assert.equal(again(again(uncertain)).streak,2)
  const miss=again(row,row.due,{answer:wrong(row.view.key)})
  assert.equal(miss.due,miss.when+600000)
  assert.equal(miss.streak,0)
  assert.equal(nextLabel(miss.due,miss.due),'지금')
  assert.equal(nextLabel(now+600000,now),'10분 후')
  const retried=again(miss)
  assert.equal(retried.streak,1)
  assert.equal(retried.attempts,retried.matches+1)
  assert.deepEqual(queue([miss],miss.due-1).difficult,[miss.view.key])
  assert.ok(isLog([retried]))
})
test('review import accepts only meaningful finite poses, choices, counts and bounded notes',()=>{
  const updated=again(first)
  assert.ok(isLog([updated]))
  for(const data of [{answer:'모름'},{certainty:'시험'},{reason:9},{when:NaN},{when:Infinity},{due:-1},{due:first.when-1},
    {evidence:'x'.repeat(321)},{differential:{}},{point:2},{point:0.5},{attempts:0},{matches:5},{streak:-1},{streak:0},
    {previous:{...first,view:begin('stomach')}},{previous:{...first,reason:'#'}},
    ...[{angle:Infinity},{k:0},{k:NaN},{key:'__proto__'},{x:limits(first.view.key).w+1},{y:-1}].map(patch=>({view:{...first.view,...patch}}))
  ])assert.equal(isLog([{...updated,...data}]),false,Object.keys(data).join())
  for(const data of [null,'123',{},[null],[first,first],Array(46).fill(first)])assert.equal(isLog(data),false)
  const other=answer(trial('coad'),now+1000)
  const combined=merge([first],[other,{...updated,extra:'ignored',previous:{...first,extra:42},view:{...updated.view,extra:{}}}])
  assert.deepEqual(combined,[updated,other])
  assert.deepEqual(merge(combined,[first]),combined)
})
