import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {parsePlan} from '../src/catalog.ts'
import {patterns} from '../src/atlasCatalog.ts'
import {scans} from '../src/wsi.ts'
import {readings} from '../src/reading.ts'
import {organs3d} from '../src/human/atlas.ts'
import {cellFields} from '../src/human/cellLinks.ts'
import {units} from '../src/human/unitIndex.ts'
import {families} from '../src/blood/directory.ts'
import {related} from '../src/related.ts'
import {studies} from '../src/clinical/directory.ts'
import {stains} from '../src/gallery.ts'
import {cellNotes,cellFocus} from '../src/cellNotes.ts'
import {choices} from '../src/foundations.ts'
import {scanKeys,scanTopic,kind,fields,limits,constrain,project,at,refocus,panBy,linked,begin,fit,scaleBar,poseHash,hashPose} from '../src/studio/optics.ts'
import {validPolygon,measureArea,measureLength,measurement,empty,undo,redo,change,boxPath,colors,selectMark,isMarks,toCSV} from '../src/studio/marks.ts'

const topics=parsePlan(readFileSync('PLAN.md','utf8'))
const ids=topics.map(t=>t.id)
const approx=(x,y,tolerance=1e-7)=>assert.ok(Math.abs(x-y)<tolerance,x+' ≠ '+y)
const point=(p,q,tolerance)=>{approx(p.x,q.x,tolerance);approx(p.y,q.y,tolerance)}
test('45 calibrated whole slides, 90 addressable fields and shareable poses',()=>{
  assert.equal(scanKeys.length,45)
  for(const key of scanKeys){
    const s=scans[key],points=fields(key),{w,h}=limits(key)
    assert.ok(ids.includes(scanTopic(key)) && kind(key))
    assert.ok(s.mpp>0 && s.mpp<2.1)
    assert.equal(points.length,2)
    assert.notEqual(points[0].title,points[1].title,key)
    assert.ok(points.every(p=>p.title.length<=10&&!p.title.startsWith('관찰점')),key)
    for(const [i,p] of points.entries()){
      assert.ok(p.x>0&&p.x<w&&p.y>0&&p.y<h&&p.title&&p.note,key)
      const v=begin(key,i)
      point(p,v)
      const pose=hashPose(poseHash(v))
      assert.equal(pose.key,key)
      point(pose,v,.0051)
      approx(pose.k,v.k,.000006)
      const origin=project(v,{w:1200,h:800},p)
      point(origin,{x:600,y:400})
      assert.equal(constrain({...v,k:Infinity}).key,key)
    }
  }
  assert.deepEqual(hashPose('missing/1/1/1/1'),begin('mucosa'))
  assert.deepEqual(hashPose('coad/NaN/10/1/0'),begin('coad'))
})
test('camera inversion, cursor anchoring and scale remain physical at every rotation',()=>{
  const size={w:1051,h:743},pixel={x:409,y:237}
  for(const key of scanKeys)for(const angle of [0,23,90,-180,176.35,-72]){
    const {w,h}=limits(key),v={key,x:w/2,y:h/2,k:.72,angle}
    const p=at(v,size,pixel)
    point(project(v,size,p),pixel)
    const q=refocus(v,size,pixel,{angle:angle+90,k:.168})
    point(at(q,size,pixel),p)
    const fitView=fit(v,size)
    for(const x of [0,w])for(const y of [0,h]){
      const corner=project(fitView,size,{x,y})
      assert.ok(corner.x>=0&&corner.y>=0&&corner.x<=size.w&&corner.y<=size.h)
    }
    const scale=scaleBar(v.k,size.w)
    approx(measureLength([p,at(v,size,{...pixel,x:pixel.x+scale.pixels})]),scale.um)
    const d={x:235,y:344},a=at(v,size,d)
    const b=at(v,size,{x:d.x+120,y:d.y+45})
    const region=boxPath(v,size,a,b)
    assert.ok(validPolygon(region))
    approx(measureArea(region),120*45*v.k*v.k,.00001)
  }
})
test('linked panes follow displacement in screen axes and retain independent origins',()=>{
  const a={...begin('kidney'),angle:67},b={...begin('ccrcc'),angle:-14}
  const p=panBy(a,-29,37),q=linked(a,p,b)
  const s={w:602,h:762}
  point(project(p,s,a),project(q,s,b))
  const zoom=linked(p,{...p,angle:108,k:.2},q)
  assert.equal(zoom.angle,27)
  assert.equal(zoom.k,.2)
  assert.equal(zoom.key,b.key)
  point(zoom,q)
})
test('annotations retain units, reject malformed geometry and keep bounded edit history',()=>{
  const rect=[{x:1,y:2},{x:5,y:2},{x:5,y:9},{x:1,y:9}]
  const mark={type:'polygon',key:'coad',id:'215',stroke:colors[0],path:rect,k:.7,angle:12,label:'핵 "모양", 불규칙'}
  assert.equal(measurement(mark),'28 µm²')
  assert.ok(isMarks([mark]))
  for(const patch of [{key:'xxx'},{k:0},{angle:NaN},{label:1},{path:rect.slice(0,2)},
    {path:[rect[3],...rect]},{path:[rect[0],rect[2],rect[3],{x:3,y:2}]},{path:[{x:-1,y:0},...rect]}])
    assert.ok(!isMarks([{...mark,...patch}]))
  assert.equal(selectMark({x:2,y:6},[mark],.4),mark)
  assert.equal(selectMark({x:35,y:37},[mark],.4),undefined)
  assert.equal(isMarks([mark,mark]),false)
  const ruler={...mark,id:'216',type:'ruler',label:'=1+1',path:[rect[0],rect[1]]}
  assert.equal(measurement(ruler),'4.0 µm')
  const csv=toCSV([mark,ruler])
  assert.match(csv,/핵 ""모양"", 불규칙/)
  assert.ok(csv.includes("'=1+1")&&csv.includes('28.000')&&csv.includes('4.000'))
  let h=empty()
  for(let j=0;j<72;j++)h=change(h,j%2?[mark,ruler]:[mark])
  assert.equal(h.past.length,50)
  assert.equal(undo(h).list.length,1)
  assert.deepEqual(redo(undo(h)).list,h.list)
  assert.deepEqual(change(undo(h),[mark]).future,[])
})

test('context menu reaches a real destination for every topic without mistaken fallback',()=>{
  const valid=new Set([...ids,...['GI-01','GI-02',...Object.keys(patterns)].map(k=>'cut/'+k),'panel','marrow',...families.map(k=>'blood/'+k+'/model'),'anatomy/series/colon','anatomy/series/pancreas','anatomy/volume/brain','anatomy/volume/chest','anatomy/cell/37/lyso',
    ...scanKeys.map(k=>'slide/'+k),...readings.map(r=>'atlas/read/'+r.key),...units.map(u=>'anatomy/unit/'+u.key),
    ...studies.map(s=>'atlas/stain/'+s.id),...stains.map(([k])=>'atlas/stain/'+k),...organs3d.map(o=>'anatomy/'+o.id),...cellFields.map(([id])=>'anatomy/cell/'+id)])
  const set=new Set()
  let count=0
  for(const t of topics){
    const entries=related(t.id,topics)
    assert.ok(entries.length>0,t.id)
    assert.equal(new Set(entries.map(r=>r.path)).size,entries.length)
    for(const {path,image,name,detail} of entries){
      assert.ok(valid.has(path)&&path!==t.id&&name&&detail,t.id+' -> '+path)
      assert.ok(statSync('public/'+image).size<195000,image)
      set.add(path)
      count++
    }
  }
  for(const study of studies)assert.ok(set.has('atlas/stain/'+study.id),study.id)
  // Repeated sibling diagrams were removed. Require every unique diagram
  // and every distinct destination to remain reachable.
  assert.equal(count,648)
  assert.equal(set.size,323)
  for(const unit of units)assert.ok(set.has('anatomy/unit/'+unit.key),unit.key)
  for(const k of scanKeys)assert.ok(set.has('slide/'+k),k)
})
test('every illustrated cell structure has a focus and bilingual caption',()=>{
  let count=0
  for(const [key,arr] of Object.entries(cellNotes)){
    assert.equal(choices(key).length,arr.length,key)
    for(const i of arr.keys()){
      const {target,term,note}=cellFocus(key,i)
      assert.ok(target.every(n=>n>.02&&n<.98))
      assert.ok(note.length>15 && term)
      count++
    }
  }
  assert.equal(count,33)
})

import {validViews} from '../src/studio/marks.ts'
import {inkPosition} from '../src/studio/ink.ts'
import {rotate} from '../src/studio/optics.ts'

test('saved observations reject duplicate IDs, non-finite or off-slide locations and invalid scales',()=>{
  const view={...begin('mucosa'),id:'1',label:'저배율'}
  assert.ok(validViews([view]))
  assert.ok(!validViews([view,view]))
  for(const patch of [{x:-1},{key:'constructor'},{y:NaN},{k:0},{angle:Infinity},{id:''},{label:'a'.repeat(81)}])
    assert.equal(validViews([{...view,...patch}]),false)
})
test('cached ink follows the camera in native slide coordinates, including ±180° crossings',()=>{
  const area={w:1456,h:1092},viewport={w:1060,h:702}
  const from={...begin('mucosa'),k:.51,angle:177}
  for(const angle of [177,178,-179,-174]){
    for(const mag of [.48,.51,.56]){
      const view={...from,x:from.x+10,y:from.y-17,k:mag,angle}
      const reuse=inkPosition(from,area,view,viewport)
      assert.ok(reuse)
      for(const x of [0,105,917,1060])for(const y of [0,300,702]){
        const p=project(from,area,at(view,viewport,{x,y}))
        const d=rotate({x:(p.x-area.w/2)*reuse.k,y:(p.y-area.h/2)*reuse.k},reuse.angle)
        approx(reuse.x+d.x,x)
        approx(reuse.y+d.y,y)
      }
    }
  }
  for(const patch of [{x:from.x-150},{angle:68},{k:2},{k:.2}])
    assert.equal(inkPosition(from,area,{...from,...patch},viewport),undefined)
})
