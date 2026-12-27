import {test} from 'node:test'
import assert from 'node:assert/strict'
import {attention,aggregate,cohort,curve,evaluate,interval,learn,trainingRows} from '../src/digital/models.ts'
import {coordinates,example,locate,overlap,segment,separate,targets} from '../src/digital/pixels.ts'
import {packGrid,readGrid} from '../src/voxelCodec.ts'

const close=(a,b,tolerance=1e-8)=>assert.ok(Math.abs(a-b)<tolerance,a+' vs '+b)
test('Optical density is non-negative after projection and masks preserve area during watershed',()=>{
  const white=separate(255,255,255,255)
  assert.equal(white.h+white.e+white.od+white.error,0)
  for(const intensity of [5,80,190,255]){
    const {h,e,error}=separate(intensity,160,233,220)
    assert.ok(h>=0&&e>=0&&Number.isFinite(error))
  }
  const {signal,truth}=example()
  const single=segment(signal,128,.43,22,false)
  const split=segment(signal,128,.43,22,true)
  assert.deepEqual(single.mask,split.mask)
  assert.ok(single.count<targets.length)
  assert.equal(split.count,targets.length)
  const {dice,iou}=overlap(single.mask,truth)
  close(dice,2*iou/(1+iou))
  assert.ok(dice>.96)
})
test('DICOM row, column and orientation round-trip at every example level',()=>{
  for(const level of [0,1,2])for(const turn of [true,false]){
    const {X,Y}=coordinates(level,turn,2,3,56,9)
    assert.deepEqual(locate(level,turn,X,Y),[568,265])
  }
})
test('Loss gradient matches finite differences and a training step reduces loss',()=>{
  const w=[-.2,.4,0],s=learn(w,1)
  assert.equal(s.scores.length,trainingRows.length)
  for(let i=0;i<w.length;i++){
    const delta=e=>learn(w.map((x,j)=>x+(i===j?e:0)),1).loss
    close(s.gradient[i],(delta(.00001)-delta(-.00001))/.00002)
  }
  assert.ok(learn(s.next,1).loss<s.loss)
})
test('Attention is row-normalised and excludes masked entries from pooling',()=>{
  const f=Array.from({length:16},(_,i)=>[.1,i*.1,i%4,1,0])
  for(const row of attention(f,1,true))close(row.weights.reduce((s,x)=>s+x,0),1)
  for(const omit of [[],[4],[11],[4,11]]){
    const s=aggregate(omit)
    close(s.weights.reduce((t,x)=>t+x,0),1)
    for(const i of omit)assert.equal(s.parts[i],0)
    assert.ok(s.score<=s.max)
  }
})
test('ROC tie handling, external patients, precision and interval bounds',()=>{
  const tied=[{id:'a',label:0,score:.4},{id:'b',label:1,score:.4}]
  close(curve(tied).auc,.5);close(curve(tied).ap,.5)
  assert.ok(Number.isNaN(evaluate(tied,.5).ppv))
  assert.equal(evaluate(tied,.4).tp,1)
  const sets=[0,1,2].map(cohort)
  assert.deepEqual(sets.map(s=>s.overlap),[60,0,0])
  const metrics=sets.map(s=>evaluate(s.data,.5))
  for(const v of metrics){
    assert.equal(v.tp+v.fn+v.fp+v.tn,60)
    const [a,b]=interval(v.accuracy,60)
    assert.ok(a<=v.accuracy&&v.accuracy<=b)
  }
  assert.ok(metrics[0].accuracy>metrics[1].accuracy)
  assert.ok(metrics[2].fp>metrics[1].fp)
})
test('Volume palette codec restores flat runs, interfaces and all byte values without modifying input',()=>{
  for(const original of [new Uint8Array(2000),Uint8Array.from({length:14011},(_,i)=>(i>>5)%256),Uint8Array.from({length:9433},(_,i)=>i*151)]){
    const before=original.slice(),bytes=packGrid(original,17,323),out=new Uint8Array(original.length)
    readGrid(bytes,out,17,323)
    assert.deepEqual(out,before);assert.deepEqual(original,before)
    assert.throws(()=>readGrid(bytes.slice(0,2),out,17,323))
  }
})
