import {test} from 'node:test'
import assert from 'node:assert/strict'
import {tileWindow,pool,convolve,predictiveValues} from '../src/start/digitalDemo.ts'
test('Pyramid level halves edge dimensions and tiles only overlap the current field',()=>{
  const original=tileWindow(0,0)
  assert.equal(original.bytes,6*2**30)
  assert.equal(tileWindow(1,0).bytes,original.bytes/4)
  assert.equal(tileWindow(2,0).field,768)
  assert.equal(original.count,6)
  assert.equal(tileWindow(0,64).count,8)
  assert.equal(tileWindow(0,320).reused,4)
  assert.equal(tileWindow(0,1280).reused,0)
  assert.equal(tileWindow(0,1280).last,7)
})
test('CNN cross-correlation covers valid inputs, retains sign before ReLU',()=>{
  const a=convolve(0),b=convolve(1)
  assert.equal(a.length,9)
  assert.deepEqual(a[8].indices,[12,13,14,17,18,19,22,23,24])
  assert.equal(a[0].sum,11)
  assert.ok(a[2].sum<0)
  assert.equal(a[2].activation,0)
  assert.notDeepEqual(a,b)
})
test('Attention normalizes after masking, patient counts remain independent of patches',()=>{
  const raw=pool(false),masked=pool(true)
  assert.ok(Math.abs(masked.weights.reduce((a,b)=>a+b,0)-1)<1e-8)
  assert.equal(masked.weights[4],0)
  assert.ok(raw.score>masked.score&&masked.weights[3]>raw.weights[3])
  const low=predictiveValues(1)
  assert.deepEqual([low.tp,low.fp,low.fn,low.tn],[90,495,10,9405])
  assert.ok(predictiveValues(50).ppv>low.ppv)
})
