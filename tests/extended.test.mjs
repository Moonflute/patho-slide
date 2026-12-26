import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync,statSync} from 'node:fs'
import {field} from '../src/studyFormats.ts'
import {studies,choices} from '../src/foundations.ts'
import {organs,photo,fields} from '../src/caseCatalog.ts'
import {createHash} from 'node:crypto'
import {parsePlan} from '../src/catalog.ts'
import {patterns,defaultAngle,regionChange} from '../src/atlasCatalog.ts'
import {prepareOrgan} from '../src/microanatomy.ts'
import {prepareLayer} from '../src/slide.ts'
import {sameSection} from '../src/slide.ts'

const view={zoom:100,w:240,h:193,position:50,angle:0,stain:'H&E',u:0,v:0,focus:0,topic:'GU-01'}
test('the 85 additional practical lessons have distinct drawings and complete labels',()=>{
  const ids=parsePlan(readFileSync('PLAN.md','utf8')).map(t=>t.id)
  const legacy=['GI-01','GI-02','E-08','L-02','L-01','T-01','C-01','C-02','C-03','E-03','S-01','H-01','H-02']
  assert.deepEqual(new Set([...legacy,...Object.keys(patterns),...Object.keys(studies)]),new Set(ids))
  assert.equal(Object.keys(studies).length,85)
  const duplicates=[]
  for(const id of Object.keys(studies)){
    const modes=choices(id)
    assert.ok(modes.length>=2&&studies[id][1].length>10,id)
    const results=new Map()
    for(let i=0;i<modes.length;i++){
      // Test the exact field served to learners, including the optical pass.
      const path='public/'+field(id,i).slice(2)
      const frame=readFileSync(path)
      const type=frame.toString('ascii',8,16)
      let size
      if(path.endsWith('.avif')){
        assert.ok(!existsSync(path.replace('.avif','.webp')))
        assert.ok(type.startsWith('avif'))
        const offset=frame.indexOf('ispe')
        assert.ok(offset>0)
        size=[frame.readUInt32BE(offset+8),frame.readUInt32BE(offset+12)]
      }else{
        assert.ok(!existsSync(path.replace('.webp','.avif')))
        assert.match(type,/^WEBPVP8[ X]$/)
        size=type==='WEBPVP8X'?[frame.readUIntLE(24,3)+1,frame.readUIntLE(27,3)+1]
          :[frame.readUInt16LE(26)&16383,frame.readUInt16LE(28)&16383]
      }
      assert.deepEqual(size,[1320,990])
      const signature=createHash('sha256').update(frame).digest('hex')
      if(results.has(signature))duplicates.push([id,results.get(signature),i])
      results.set(signature,i)
    }
  }
  assert.deepEqual(duplicates,[])
})
test('the 28 fields have photos and credits, with separate findings in every lesion model',()=>{
  assert.equal(fields.length,28)
  for(const id of Object.keys(patterns))assert.ok(regionChange(id),id)
  for(let i=0;i<28;i++){
    const {url,credit,link}=photo(i)
    assert.ok(statSync('public/'+url).size>10000,url)
    assert.ok(credit.includes('CC'))
    assert.ok(statSync('public/'+link.split('#')[0]).size>0)
    const topic=i<4?'GI-03':organs[Math.floor(i/4)][0]
    const model={...view,topic,angle:defaultAngle(topic),disease:i%4,altered:i===9,zoom:200}
    const job=prepareOrgan(model)
    job.rows(0,model.h)
    assert.equal(job.layer.kinds.includes(5),!!(i%4),topic+' '+i)
    assert.ok(!sameSection(model,{...model,disease:(i+1)%4}))
  }
})
test('wide view continues tissue without reflecting or changing the original field',()=>{
  for(const prepare of [prepareOrgan,prepareLayer]){
    const base=prepare(view),expanded=prepare({...view,wide:true},base.layer)
    base.rows(0,view.h)
    expanded.rows(0,view.h)
    const {data,cells,pas}=expanded.layer
    let mismatch=0
    for(let k=0;k<cells.length;k++){
      assert.equal(data[4*k+3],255)
      if(base.layer.data[4*k+3]){
        assert.equal(base.layer.data[4*k],data[4*k])
        assert.equal(base.layer.cells[k],cells[k])
      }else if(prepare===prepareLayer)assert.equal(cells[k],0)
      if(k%view.w<40 && data[4*k]!==data[4*(k+93-2*(k%view.w))])mismatch++
    }
    assert.ok(mismatch>4000)
    assert.notDeepEqual(data,pas)
  }
})

import {hasVolume,practical} from '../src/practical.ts'
import {another,findings,stains} from '../src/gallery.ts'
import {companions,pairFor,scans} from '../src/wsi.ts'
test('practical anatomy sets contain bounded, nondegenerate solids for every choice',()=>{
  const ids=Object.keys(studies).filter(hasVolume)
  assert.equal(ids.length,63)
  for(const id of ids)for(const [k] of choices(id).entries()){
    const bodies=practical(id,k)
    assert.ok(bodies.length>0,id)
    for(const b of bodies){
      assert.ok([...b.r,...b.p,b.tilt].every(Number.isFinite),id)
      assert.ok(b.r.every(q=>q>0)&&b.alpha>0&&b.alpha<=1)
    }
  }
})
test('the slide switch is reversible, and every extra field is credited',()=>{
  assert.equal(Object.keys(companions).length,7)
  for(const [first,second] of Object.entries(companions)){
    assert.equal(pairFor(first).other,second)
    assert.equal(pairFor(second).other,first)
    assert.equal(pairFor(second).first,first)
    assert.ok(scans[second].mpp>.9)
    assert.ok(readFileSync('public/wsi/extra.html','utf8').includes('id="'+second+'"'))
  }
  assert.equal(findings.length,fields.length)
  for(const [i,p] of findings.entries()){
    assert.ok(p.every(v=>v>0&&v<1))
    const second=another(i)
    if(!second)continue
    assert.ok(second.credit.includes('CC'))
    assert.ok(statSync('public/'+second.url).size>5000)
    assert.notEqual(second.url,photo(i).url)
  }
  const topics=Object.keys(studies).filter(id=>id.startsWith('H-'))
  assert.deepEqual(new Set(stains.map(row=>row[4])),new Set(topics))
  for(const [key,_,by,,id,n] of stains){
    assert.ok(choices(id)[n]&&by)
    const file=readFileSync('public/lesions/'+key+'.webp')
    assert.equal(file.toString('ascii',8,16),'WEBPVP8 ')
    assert.equal(file.readUInt32LE(16)+20+(file.readUInt32LE(16)%2),file.length)
    assert.ok((file.readUInt16LE(26)&16383)>96&&(file.readUInt16LE(28)&16383)>96,key)
  }
})
