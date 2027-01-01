import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {groups,panels,sources,assets,plateDetails,moduleText} from '../scripts/cases/catalog.mjs'
import {renderCredits} from '../scripts/cases/credits.mjs'
import {imageInfo,clinicalPhoto} from '../src/cases/media.ts'
import {observations,fieldList,isReference} from '../src/cases/observations.ts'
import {comparisons,findCase} from '../src/cases/directory.ts'
import {chapters,hasComparisons} from '../src/cases/topics.ts'
import {cases,initialPair,parsePair,pairPath,replaceField,isAssigned,connection,choicesFor} from '../src/cases/studies.ts'
import {start,fit,locate,screenPoint} from '../src/clinical/photoView.ts'
import {slidePoint,slidePath,aim} from '../src/cases/geometry.ts'
import {scans} from '../src/wsi.ts'
import {keepEntry,historyRows,saveRows,reviewBundle,reviewURL} from '../src/cases/record.ts'

const read=file=>readFileSync(file,'utf8')
const digest=b=>createHash('sha256').update(b).digest('hex')
const hash=/^[a-f0-9]{64}$/
const approx=(x,y)=>assert.ok(Math.abs(x-y)<1e-9,x+' vs '+y)
test('the gallery contains only the reviewed 197 panels, with credit, byte hash, dimensions and links to each figure',()=>{
  assert.equal(read('src/cases/media.ts'),moduleText())
  const credits=read('public/specimens/cases.html')
  assert.equal(credits,renderCredits())
  assert.equal(groups.length,33)
  assert.equal(new Set(Object.values(sources).map(s=>s.paper+'-'+s.figure)).size,65)
  assert.equal(Object.keys(panels).length,197)
  assert.deepEqual(readdirSync('public/specimens/cases').sort(),Object.keys(panels).map(k=>k+'.webp').sort())
  const ids=new Set(),counts={}
  for(const row of groups){
    assert.ok(row.items.length&&row.authors.length&&row.by&&(row.copyright||row.citation)&&row.title,row.id)
    assert.match(row.xmlSHA256,hash)
    assert.match(row.doi,/^10\.\d+\//)
    assert.ok(credits.includes('id="paper-'+row.id+'"')&&credits.includes('https://doi.org/'+row.doi))
    assert.ok(credits.includes('https://creativecommons.org/licenses/'+row.license+'/'))
    for(const k of row.items){
      const [reference,,region]=panels[k],s=sources[reference]
      assert.ok(s.file&&!s.file.includes('/')&&s.anchor)
      assert.match(s.sha256,hash)
      assert.equal(s.paper,row.id)
      assert.ok(s.paper!=='13814638'||s.figure!==2,'separately licensed figure excluded')
      assert.ok(credits.includes('id="'+k+'"')&&credits.includes('PMC'+row.id+'/#'+s.anchor+'"'))
      if(s.page){
        assert.equal(s.imagesSHA256.length,s.images.length)
        for(const h of s.imagesSHA256)assert.match(h,hash)
        if(s.render)assert.ok(s.render.length===5&&s.render.every(x=>Number.isInteger(x)&&x>0))
      }
      const [w,h,paper,author,fig]=imageInfo[k]
      assert.equal(paper,row.id)
      assert.equal(author,row.by)
      assert.equal(fig,plateDetails(k).label)
      assert.ok(Math.min(w,h)>100)
      if(region)assert.deepEqual([region[2]-region[0],region[3]-region[1]],[w,h])
      const b=readFileSync('public/'+clinicalPhoto(k).slice(2))
      assert.equal(b.toString('ascii',8,12),'WEBP')
      assert.deepEqual([w,h,b.length,digest(b)],assets[k])
      assert.ok(!ids.has(digest(b)))
      ids.add(digest(b))
      counts[row.license]=(counts[row.license]||0)+1
    }
  }
  assert.deepEqual(counts,{'by/2.0':1,'by/3.0':13,'by/4.0':183})
})

test('each lesson, including its alternate fields, stays in one organ and opens an addressable comparison',()=>{
  const used=new Set()
  assert.equal(comparisons.length,56)
  assert.deepEqual(new Set(comparisons.map(c=>c.id)),new Set(Object.keys(cases)))
  const organs=new Set(comparisons.map(c=>c.organ))
  assert.deepEqual(Object.keys(chapters).sort(),[...organs].sort())
  for(const scan of Object.keys(scans))assert.equal(hasComparisons(scan),organs.has(scan))
  for(const organ of organs){
    assert.ok(scans[organ]&&scans[chapters[organ][1]])
  }
  for(const row of comparisons){
    const {id,organ}=row,{fields,why,limit,prompt,ref}=cases[id]
    assert.ok(why&&limit&&prompt&&row.tags&&row.sub&&row.title,id)
    if(ref)assert.match(ref[1],/^10\.\d+\//)
    const opts=choicesFor(id),pair=initialPair(id)
    assert.equal(new Set(fields).size,fields.length)
    assert.deepEqual(opts.slice(0,fields.length),fields)
    assert.ok(isAssigned(id,pair))
    assert.deepEqual(replaceField(pair,1,pair[0]),[...pair].reverse())
    assert.deepEqual(replaceField(pair,0,pair[1]),[...pair].reverse())
    assert.equal(pairPath(id,pair),'')
    for(const t of ['','bad','__proto__~constructor',pair.join('~')+'~',pair[0]+'~'+pair[0],'air~renal']){
      assert.deepEqual(parsePair(id,t),pair)
    }
    for(const key of fields)used.add(key)
    for(const a of opts){
      assert.equal(observations[a].chapter,organ,a)
      for(const b of opts){
        if(a===b)continue
        const p=[a,b],tail=pairPath(id,p)
        assert.ok(tail.length<=60&&connection(p))
        assert.deepEqual(parsePair(id,tail),p)
        assert.equal(isAssigned(id,p),p.every(k=>fields.includes(k)))
        assert.equal(reviewURL(id,p),'#atlas/cases/'+id+(tail?'/'+tail:''))
      }
    }
  }
  assert.deepEqual(used,new Set(fieldList))
  assert.equal(fieldList.length,206)
  assert.equal(fieldList.filter(isReference).length,9)
  assert.match(connection(['fad1','dcis1']),/한 환자/)
  assert.match(connection(['fad3','dcis1']),/다른 환자/)
  assert.match(connection(['papck','trisomy']),/여러 결절/)
  assert.match(connection(['egfrneg','egfrpos']),/음성·양성 대조/)
  assert.match(connection(['renal','ain']),/별도 전장/)
})

test('marks and example circles remain on the same source pixel through turns, resize and relative zoom',()=>{
  for(const id of fieldList){
    const o=observations[id],p=aim(id)
    assert.ok(o.title&&o.stain&&o.spot[3]&&o.note.length>=28,id)
    assert.ok(p.x>0&&p.y>0&&p.x<1&&p.y<1&&p.r>0&&p.r<.4)
    const [w,h]=isReference(id)?[1000,600]:imageInfo[id]
    const r=Math.min(w,h)*p.r
    assert.ok(Math.min(p.x*w,p.y*h,(1-p.x)*w,(1-p.y)*h)>=r,id)
    for(const size of [{w:279,h:170},{w:513,h:422},{w:1000,h:700}]){
      for(const turn of [0,1,2,3])for(const zoom of [1,3.75,10]){
        const pose=fit({turn,zoom,x:p.x,y:p.y},size,w,h)
        const marker=screenPoint(pose,size,w,h,p)
        const unturned=locate(pose,size,w,h,marker)
        approx(unturned.x,p.x)
        approx(unturned.y,p.y)
        assert.ok(marker.x>=0&&marker.y>=0&&marker.x<=size.w&&marker.y<=size.h,id)
      }
    }
    if(!isReference(id)){assert.equal(slidePoint(id,p),undefined);continue}
    const [key,i,width]=o.wsi,scan=scans[key],[x,y]=scan.points[i]
    const xy=slidePoint(id,start)
    approx(xy.x,x*scan.mpp)
    approx(xy.y,y*scan.mpp)
    const end=slidePoint(id,{x:1,y:1})
    approx(end.x-xy.x,width/2);approx(end.y-xy.y,width*.3)
    assert.equal(slidePath(key,xy,width,1000),'slide/'+[key,xy.x.toFixed(2),xy.y.toFixed(2),(width/1000).toFixed(5),0].join('/'))
  }
})

test('review logs expose only the two fields, distinguish marks from view centres and never put notes in URLs',()=>{
  const p={x:.331,y:.764},v={...p,turn:3,zoom:4.75}
  const entry={time:'2026-12-26T12:00:00.000Z',id:'interstitium',fields:['renal','ain'],role:'전공의',issue:'근거 확인',
    evidence:'  A와 B 차이   ',limitation:' ',marks:{renal:p,hp:p},views:{renal:v,hp:v}}
  const row=keepEntry(entry)
  assert.deepEqual(row.views,{renal:v,ain:start})
  assert.deepEqual(row.marks,{renal:p})
  const base='https://moonflute.github.io/patho-slide/'
  const result=reviewBundle([entry],base)
  assert.match(result.scope,/자기 신고/)
  const [out]=result.items
  assert.equal(out.caseURL,base+'#atlas/cases/interstitium')
  assert.equal(out.evidence,entry.evidence.trim())
  const [a,b]=out.sources
  assert.equal(a.from,'mark')
  assert.deepEqual(a.um,slidePoint('renal',p))
  assert.equal(b.from,'view-centre')
  assert.equal(b.px.y,Math.floor(imageInfo.ain[1]/2))
  const corner=keepEntry({...row,marks:{ain:{x:1,y:1}}})
  assert.equal(reviewBundle([corner],base).items[0].sources[1].px.x,imageInfo.ain[0]-1)
  const broken=[null,{},...[
    {time:'Jan'},{id:['interstitium']},{issue:'문항 모호'},{role:'인증'},{evidence:'\0'},
    {limitation:'x'.repeat(481)},{fields:['renal','renal']},{fields:['renal','air']},
    {views:{...row.views,ain:{...start,turn:4}}},{marks:{ain:{x:1,y:-1}}},{views:[]},{marks:'bad'}
  ].map(update=>({...row,...update}))]
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  try{
    let serial=JSON.stringify([...broken,row])
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>serial,setItem:(k,data)=>{serial=data}}})
    assert.deepEqual(historyRows(),[row])
    assert.equal(saveRows([entry]),true)
    assert.deepEqual(JSON.parse(serial),[row])
    serial=JSON.stringify(Array(246).fill(row))
    assert.equal(historyRows().length,240)
    serial='{'
    assert.deepEqual(historyRows(),[])
    Object.defineProperty(globalThis,'localStorage',{get(){throw Error('restricted')},configurable:true})
    assert.deepEqual(historyRows(),[])
    assert.equal(saveRows([entry]),false)
  }finally{
    if(previous)Object.defineProperty(globalThis,'localStorage',previous)
    else delete globalThis.localStorage
  }
})
