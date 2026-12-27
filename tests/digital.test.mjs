import assert from 'node:assert/strict'
import test from 'node:test'
import {classifyPatches,fold,smallFocus} from '../src/start/digitalDemo.ts'

test('each patch is counted once, with scores at the cutoff counted as positive',()=>{
  for(const [cutoff,expected] of [
    [0,   [0,5,100,0]],
    [.35, [0,2,100,60]],
    [.50, [1,1,80,80]],
    [.70, [3,1,40,80]],
    [.75, [3,0,40,100]],
    [1,   [5,0,0,100]]
  ]){
    const [present,absent]=classifyPatches(cutoff)
    assert.equal(present.lesion,true)
    assert.equal(absent.lesion,false)
    assert.deepEqual([present.errors,absent.errors,present.rate,absent.rate],expected)
    for(const row of [present,absent]){
      assert.equal(row.correct+row.errors,5)
      assert.equal(row.patches.length,5)
    }
  }
})

test('raising the cutoff cannot fix both the fold and the missed focus',()=>{
  let sensitivity=100,specificity=0
  for(let i=0;i<=20;i++){
    const [present,absent]=classifyPatches(i/20)
    assert.ok(present.rate<=sensitivity&&absent.rate>=specificity)
    assert.ok(absent.patches.find(p=>p.score===fold).positive||!present.patches.find(p=>p.score===smallFocus).positive)
    sensitivity=present.rate
    specificity=absent.rate
  }
})
