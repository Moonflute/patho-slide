import {tileFile} from '../src/tileFile.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {newScans,descriptions} from '../src/scanLibrary.ts'
import {landmark,scans,scanNotes,tilePlan,nearby,pairFor} from '../src/wsi.ts'
import {practical} from '../src/practical.ts'

test('the expanded gallery links every slide to its provenance and both teaching fields',()=>{
  assert.equal(Object.keys(scans).length,45)
  assert.equal(Object.keys(newScans).length,31)
  const credits=readFileSync('public/wsi/library.html','utf8')
  for(const key of Object.keys(newScans)){
    assert.match(credits,new RegExp('id="'+key+'"'))
    const {first,other,credit}=pairFor(key)
    assert.ok(scans[first]&&scans[other])
    assert.match(credit,/CC BY/)
    assert.ok(descriptions[key].group)
  }
  for(const [key,s] of Object.entries(scans)){
    assert.equal(scanNotes[key].length,2)
    for(const [i,[x,y]] of s.points.entries()){
      assert.ok(x>0&&x<s.width&&y>0&&y<s.height&&scanNotes[key][i].length>10,key)
    }
  }
})

test('prefetch only schedules offscreen neighbours inside the scan and native windows',()=>{
  for(const key of Object.keys(scans)){
    for(const zoom of [0,50,200,800]){
      const r=landmark(false,zoom,key)
      for(const x of [0,r.x,scans[key].width]){
        const plan=tilePlan({...r,x},790,570)
        const ids=nearby(key,plan,4)
        assert.ok(ids.length<=4)
        assert.equal(new Set(ids).size,ids.length)
        for(const id of ids){
          assert.ok(!plan.tiles.some(t=>t.key===id))
          assert.ok(existsSync('public/wsi/'+key+'/'+tileFile(key,id)),key+'/'+id)
        }
      }
    }
  }
})

test('branch tips meet their parent and granulocyte types have one folded nucleus each',()=>{
  for(const id of ['M-04','M-05','L-09']){
    const segments=practical(id,id==='L-09'?1:0).filter(p=>p.axis)
    assert.ok(segments.length>=28)
    const ends=new Set(segments.map(s=>s.axis.at(-1)))
    for(const part of segments){
      const start=part.axis[0]
      assert.ok(ends.has(start)||Math.hypot(...start)<.55)
      assert.ok(part.r[0]>part.r[1])
    }
  }
  for(const [index,shape] of ['segmented','bilobed','folded'].entries()){
    const parts=practical('L-06',index)
    assert.equal(parts.filter(p=>p.shape===shape).length,1)
    assert.ok(parts.filter(p=>p.group===index).length>140)
  }
})
