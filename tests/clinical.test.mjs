import {tileFile} from '../src/tileFile.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {markers,technique,imageFile,marker,notes,sets,review} from '../src/clinical/notes.ts'
import {markerImages,markerMpp,markerSize} from '../src/clinical/fields.ts'
import {scanKeys,kind,scanNumber} from '../src/studio/optics.ts'
import {scans} from '../src/wsi.ts'

const record=key=>JSON.parse(readFileSync('scripts/clinical/'+key+'.json'))
const webp=(key,field)=>{
  const data=readFileSync('public/'+imageFile(key,field))
  assert.equal(data.toString('ascii',8,16),'WEBPVP8 ')
  return [data.readUInt16LE(26)&16383,data.readUInt16LE(28)&16383]
}
test('11 separately credited public sections have three correctly calibrated crops each',()=>{
  const src=record('panel'),html=readFileSync('public/specimens/markers.html','utf8')
  assert.equal(markers.length,11)
  assert.equal(markerMpp*markerSize,484.8)
  assert.equal(markers.filter(k=>technique(k)==='IHC').length,9)
  assert.equal(technique('eber'),'ISH')
  const hashes=new Set()
  for(const key of markers){
    const {size,angle,centers}=markerImages[key]
    assert.deepEqual({size,angle,centers},{size:src[key].size,angle:src[key].angle,centers:src[key].centers})
    assert.ok(html.includes('id="'+key+'"'))
    for(const level of ['native','overview']){
      const hash=src[key].sha256[level]
      assert.match(hash,/^[a-f0-9]{64}$/)
      hashes.add(hash)
      assert.ok(html.includes(src[key][level]))
    }
    assert.equal(centers.length,3)
    const map=webp(key,'map')
    assert.equal(Math.max(...map),1536)
    for(const [i,center] of centers.entries()){
      assert.deepEqual(webp(key,i),[markerSize,markerSize])
      assert.deepEqual(webp(key,i?'preview'+i:'thumb'),[152,152])
      for(const d of [0,1]){
        assert.ok(center[d]>=markerSize/2&&center[d]+markerSize/2<=size[d])
        assert.ok(Math.abs(map[d]-1536*size[d]/Math.max(...size))<1.5)
      }
    }
  }
  assert.equal(hashes.size,22)
})
test('each stain is covered by an exercise and has a linked comparator, controls and limitations',()=>{
  assert.deepEqual(new Set(sets.flatMap(([,rows])=>rows)),new Set(markers))
  assert.equal(review.length,sets.length)
  assert.equal(marker('__proto__'),'cd20')
  for(const key of markers){
    const {partner,look,check,avoid}=notes[key]
    assert.notEqual(partner,key)
    assert.ok(markers.includes(partner))
    assert.ok(look&&check&&avoid)
  }
  for(const [q,options,i,answer] of review)assert.ok(q&&options.length===3&&options[i]&&answer)
})
test('public H&E reference pyramid metadata, detail region footprints and study categories',()=>{
  const counts=Object.fromEntries(Object.entries(Object.groupBy(scanKeys,kind)).map(([k,ids])=>[k,ids.length]))
  assert.deepEqual(counts,{'정상 참고':22,'악성':15,'염증':4,'양성':4})
  const ids=new Set()
  for(const [key,it] of Object.entries(record('reference'))){
    assert.equal(it.lic,'CC BY 4.0')
    ids.add(scanNumber(key))
    for(const prop of ['width','height','maxLevel','mpp','points'])assert.deepEqual(scans[key][prop],it[prop])
    assert.ok(Math.abs(it.mpp/it.native.mpp-4)<.005)
    const files=new Set(readdirSync('public/wsi/'+key+'/detail',{recursive:true}).filter(f=>/\.(webp|avif)$/.test(f)))
    const coords=new Set()
    for(const [x,y] of it.points)for(let i=-it.radius;i<=it.radius;i++)for(let j=-it.radius;j<=it.radius;j++){
      coords.add(tileFile(key,'detail/'+(Math.floor(y/128)+i)+'/'+(Math.floor(x/128)+j)).slice(7))
    }
    assert.deepEqual(files,coords)
  }
  assert.deepEqual(ids,new Set(['043','044','045']))
})

import {readPanel,panelPath,initialView,bounded} from '../src/clinical/route.ts'

test('stain comparison links preserve original shortcuts, single/paired/quad layouts, positions and independent cameras',()=>{
  for(const m of markers)assert.equal(panelPath(readPanel('panel/'+m)),'panel/'+m)
  for(const path of [
    'panel/he/2/1/s','panel/eber~cd20/3/1/srfq4/38.7,-56.2,0.25124,-88.7',
    'panel/he~cd20~cd3~cd79a/0/2/ifq1',
    'panel/he~cd10~bcl6~mum1/1/4/i/35,16,1,0~0,0,0.59,0~80,-9,2.01,270~1,3,4,90'
  ]){
    assert.equal(panelPath(readPanel(path)),path)
  }
  for(const s of ['__proto__','he~constructor','he~he','cd3~cd10~bcl6','cd20~he~tp53~mum1~eber']){
    assert.deepEqual(readPanel('panel/'+s+'/1/1/i'),readPanel('panel'))
  }
  const bad=readPanel('panel/he~cd20/9/4/rfqq99/---,-.5,1,30')
  assert.equal(bad.active,0)
  assert.equal(bad.field,0)
  assert.equal(bad.q,-1)
  assert.deepEqual(bad.poses,Array(4).fill(initialView))
  assert.deepEqual(readPanel('panel/he/2/1/iq9/0,0,-1,490').poses[0],{x:0,y:0,scale:.12,turn:130})
})
test('a shared microscope center always falls within all direction-corrected crops',()=>{
  for(let deg=0;deg<360;deg+=3){
    const a=deg*Math.PI/180
    const {x,y}=bounded({x:1e4*Math.sin(a),y:1e4*Math.cos(a),scale:1,turn:0},markers,true)
    assert.ok(Math.hypot(x,y)>=markerSize*.49-.001)
    for(const k of markers){
      const r=markerImages[k].angle*Math.PI/180,cs=Math.cos(r),sn=Math.sin(r)
      assert.ok(Math.abs(cs*x+sn*y)<=markerSize*.49+.001)
      assert.ok(Math.abs(cs*y-sn*x)<=markerSize*.49+.001)
    }
  }
})
