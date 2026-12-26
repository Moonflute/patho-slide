import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fields,labels,diagnoses} from '../src/marrow/fields.ts'
import {branches,featureAt,lexicon,order,peripheral} from '../src/marrow/atlas.ts'
import {cases,references} from '../src/marrow/cases.ts'
import {bloodTerms,keys} from '../src/marrow/dictionary.ts'
import {byClass,consensus,defaults,exemplars,frame,here,locate,noAgreement,parse,pathFor,sites,tally,tracks,unresolved,varied} from '../src/marrow/catalog.ts'
import {aim,center,dims,fit,inverse,length,matrix,niceScale,project,shift,within} from '../src/marrow/optics.ts'
import {eligible,fresh,graded,validate} from '../src/marrow/practice.ts'
import {families} from '../src/blood/directory.ts'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)
const manifest=JSON.parse(readFileSync('scripts/marrow/manifest.json','utf8'))
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')

test('source manifest includes slides, all annotation layers, original native frames and attribution',()=>{
  const credit=readFileSync('public/specimens/marrow.html','utf8')
  assert.ok(credit.includes('10.5281/zenodo.14933087'))
  assert.ok(credit.includes('creativecommons.org/licenses/by/4.0/'))
  assert.ok(credit.includes('Henning Höfener'))
  for(const [,doi] of references)assert.ok(credit.includes(doi))
  assert.equal(manifest.slides.length,20)
  assert.equal(manifest.slides.reduce((n,s)=>n+s.annotations.length-1,0),102)
  const index=new Set(manifest.slides.map(s=>s.index))
  assert.equal(index.size,20)
  for(const s of manifest.slides){
    assert.equal(s.sha256.length,64)
    assert.ok(s.annotations.every(a=>a.sha256.length===64))
    assert.ok(s.header>65536&&s.slide.endsWith('.dcm'))
  }
  assert.deepEqual(manifest.labels,labels)
  const originals=new Set()
  let total=0
  for(const [i,f] of fields.entries()){
    const [key,slide,x,y,cols,rows]=manifest.fields[i]
    assert.ok(index.has(slide))
    assert.deepEqual([key,cols,rows],[f.id,f.cols,f.rows])
    for(let pos=0;pos<rows*cols;pos++){
      const orig=manifest.frames.find(a=>a.case===slide&&a.x===x+pos%cols&&a.y===y+Math.floor(pos/cols))
      const data=readFileSync('public/'+frame(f,pos))
      assert.equal(data.length,orig.size)
      assert.ok(orig.start>65536)
      assert.equal(hash(data),orig.sha256)
      const start=data.indexOf(Buffer.from([255,192]))
      assert.ok(start>0)
      assert.equal(data.readUInt16BE(start+5),1024)
      assert.equal(data.readUInt16BE(start+7),1024)
      assert.ok(!data.includes(Buffer.from('Exif\x00\x00')))
      originals.add(orig.sha256)
      total+=data.length
    }
  }
  assert.equal(originals.size,45)
  assert.equal(total,7638536)
})

test('49 original labels, session tallies and case diagnoses remain separate, including unsolved cases',()=>{
  assert.equal(sites.length,1375)
  assert.equal(varied.length,178)
  assert.equal(unresolved.length,43)
  assert.equal(labels.length,49)
  assert.equal(fields.length,23)
  assert.equal(cases.length,9)
  assert.equal(new Set(fields.map(f=>f.group)).size,9)
  assert.equal(sites.reduce((n,s)=>n+s.box.length-5,0),3081)
  assert.deepEqual(fields.map(f=>f.id),order)
  assert.deepEqual(branches.flatMap(g=>g.types),labels)
  assert.equal(bloodTerms.length,66)
  assert.equal(new Set(bloodTerms.map(a=>a.id)).size,66)
  assert.ok(bloodTerms.every(v=>v.title&&v.sub&&v.tags))
  assert.ok(bloodTerms.find(v=>v.id==='apl').tags.includes('PML::RARA'))
  for(const [n,s] of defaults.entries()){
    assert.equal(s.index,n)
    assert.equal(featureAt(s.field.id)[1],labels[s.kind])
    const k=s.field.group
    assert.ok(keys[k]&&cases[k].ko&&cases[k].genetics&&diagnoses[k])
    assert.notEqual(fields[cases[k].compare].group,k)
    assert.equal(parse('marrow/'+s.field.id).at,s)
    assert.equal(pathFor(here(s,'auto')),'marrow/'+s.field.id)
  }
  for(const [k,list] of byClass.entries()){
    assert.ok(list.length>0)
    const desc=lexicon(k)
    assert.equal(exemplars.get(k).kind,k)
    assert.ok(desc.ko&&desc.en&&desc.look&&desc.pitfall)
    if(peripheral(k))assert.ok(families.includes(peripheral(k)))
    for(const s of list){
      const [x,y,w,h,tag,...votes]=s.box
      assert.equal(tag,k)
      assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=1024*s.field.cols&&y+h<=1024*s.field.rows)
      assert.ok(votes.length>=2&&votes.length<=6&&votes.every(n=>labels[n]&&n!==noAgreement))
      assert.equal(tally(s).reduce((n,[,c])=>n+c,0),votes.length)
      assert.equal(parse(pathFor(here(s))).at,s)
      assert.equal(locate(s.index,x+w/2,y+h/2),s)
    }
  }
  assert.equal(parse('marrow/__proto__/3').at,defaults[0])
  assert.equal(parse('marrow/apl/-2').at,defaults.at(-1))
})

test('six maturation tracks use a common calibrated scale and independent unanimous annotations',()=>{
  const sequence=[[2,3,5,7,8],[10,11,12,13],[14,15,16,17],[30,31,32,33,34],[18,19,20],[35,36,38]]
  assert.deepEqual(tracks.map(t=>t.members.map(m=>m.kind)),sequence)
  for(const t of tracks)for(const s of t.members){
    assert.equal(consensus(s),true)
    const width=s.box[2]*s.field.step[0],height=s.box[3]*s.field.step[1]
    assert.ok(t.um>Math.max(width,height))
  }
})

test('non-square DICOM pitch, rotation, scale bar, focus and shared URLs survive camera transforms',()=>{
  const sizes=[{width:343,height:510},{width:875,height:500},{width:1536,height:810}]
  assert.deepEqual(fields[0].step,[.19447514,.19447514])
  assert.deepEqual(fields[2].step,[.11054455,.11072368])
  for(const f of fields){
    const d=dims(f)
    for(const size of sizes)for(const degrees of [0,38,90,177,275]){
      const v={x:d.width/2,y:d.height/2,degrees,scale:fit(f,size,degrees)}
      const [a,b,c,e,u,w]=matrix(f,v,size).slice(7,-1).split(',').map(Number)
      for(const x of [0,d.width])for(const y of [0,d.height]){
        const p=project(f,v,{x,y}),q=inverse(f,v,p)
        close(q.x,x);close(q.y,y)
        close(a*x+c*y+u,p.x+size.width/2)
        close(b*x+e*y+w,p.y+size.height/2)
        assert.ok(Math.abs(p.x)<=size.width/2+.01&&Math.abs(p.y)<=size.height/2+.01)
      }
      const p={x:17,y:10},s=shift(f,v,p,p,v.scale*2,degrees+30)
      const pt=inverse(f,v,p),after=project(f,s,pt)
      close(after.x,p.x);close(after.y,p.y)
      const ruler=niceScale(s.scale,size.width)
      const from=inverse(f,s,{x:0,y:0}),to=inverse(f,s,{x:ruler.px,y:0})
      close(length(f,{from,to}),ruler.um)
      assert.ok(within(f,from))
    }
  }
  for(const s of defaults)for(const size of sizes){
    const a=project(s.field,aim(here(s,'auto'),size),center(s))
    assert.ok(Math.abs(a.x)<=size.width/2&&Math.abs(a.y)<=size.height/2)
  }
})

test('every exercise uses only confirmed labels and review is retained across sessions',()=>{
  assert.equal(eligible.length,511)
  const seen=new Set()
  let saved={},now=0
  for(let i=0;i<50;i++){
    const items=fresh(saved)
    assert.equal(items.length,12)
    assert.equal(new Set(items.map(v=>v.s.id)).size,12)
    for(const {s,options} of items){
      assert.equal(consensus(s),true)
      assert.ok(s.kind!==noAgreement&&options.includes(s.kind))
      assert.ok(eligible.includes(s))
      saved=graded(saved,s,s.kind,++now)
      seen.add(s.id)
    }
  }
  assert.ok(seen.size>100)
  assert.equal(fresh(saved,true).length,0)
  saved=graded(saved,eligible[0],-1,++now)
  const reads=validate(JSON.parse(JSON.stringify(saved)))
  assert.deepEqual(reads,saved)
  assert.deepEqual(fresh(reads,true).map(e=>e.s),[eligible[0]])
  assert.deepEqual(validate({[eligible[0].id]:{attempts:1,correct:-4,last:1}}),{})
  assert.deepEqual(validate(null),{})
})
