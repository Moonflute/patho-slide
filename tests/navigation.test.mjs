import {menuModule} from '../src/start/menuModule.ts'
import {modelList} from '../src/start/modelList.ts'
import {test} from 'node:test'
import {buildTerms,matchTerms} from '../src/start/terms.ts'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {parsePlan} from '../src/catalog.ts'
import {buildMenus,menuFor} from '../src/start/menu.ts'
import {searchRows} from '../src/start/search.ts'
import {materialIndex} from '../src/start/focus.ts'
import {scanKeys} from '../src/studio/optics.ts'
import {slideTerms} from '../src/studio/slideIndex.ts'
import {buildSubjects} from '../src/start/subjects.ts'
import {chapterPath,entryPath,locate} from '../src/start/outline.ts'
import {contents,volumeFor} from '../src/start/volume.ts'
import {buildShelf,systems} from '../src/human/catalog.ts'
import {anatomyShelf,collection,homePath,labAddress,parentPage,primary,sectionForPath} from '../src/sitePaths.ts'
import {blood} from '../src/start/bloodCells.ts'
import {readings} from '../src/reading.ts'
import {studies} from '../src/clinical/directory.ts'
import {organs3d} from '../src/human/atlas.ts'
import {hasComparisons} from '../src/cases/topics.ts'

const topics=parsePlan(readFileSync('PLAN.md','utf8'))
const menus=buildMenus(topics)
const result=buildSubjects(topics,menus.all)
const {index,outline,lookup,data}=result
const paths=ids=>ids.map(i=>data.links[i].path)
const material=key=>paths(data.pages[key].groups.flatMap(([,ids])=>ids))

test('specimens return to the narrowest unambiguous topic listing the original material',()=>{
  const destinations=materialIndex(result)
  assert.deepEqual(Object.keys(destinations).filter(path=>path.startsWith('slide/')).sort(),scanKeys.map(key=>'slide/'+key).sort())
  for(const [path,destination] of Object.entries(destinations)){
    const [key,code]=destination.split('/')
    assert.ok(material(key).includes(path),[path,key])
    if(code)assert.ok(paths(data.focus[code]).includes(path),[path,key,code])
  }
  for(const [path,to] of Object.entries({
    'slide/ccrcc':'kidney/GU-03','slide/kidney':'kidney','slide/adenoma':'colon/GI-02',
    'atlas/cases/papillary':'kidney/GU-03','atlas/read/stad':'stomach','atlas/stain/membrane':'kidney/GU-01'
  }))assert.equal(destinations[path],to,path)
  assert.ok(slideTerms.get('ccrcc').includes('gu03'))
  assert.ok(!slideTerms.get('ccrcc').includes('gu01'))
})

test('five stable destinations, canonical chapter links and old section URLs are routable on Pages',()=>{
  for(const {id} of topics)assert.ok(labAddress(id),id)
  for(const k of ['lab/GI-01','cases/GI-05','diagram/C-04','stain/her','wsi/coad','model/GU-01','volume/L-06'])assert.ok(labAddress(k))
  for(const k of ['bad','atlas','atlas/read/coad','start','start/pairs','anatomy/list','slide/coad','cut/GU-01'])assert.ok(!labAddress(k))
  assert.deepEqual(primary.map(([url])=>url),['start','atlas','start/slides','anatomy/list','start/digital'])
  for(const [url] of primary)assert.equal(sectionForPath(url),url)
  assert.equal(homePath('#'),'start')
  assert.equal(homePath('#start/digital/'),'start/digital')
  assert.equal(collection('lessons'),'dictionary')
  for(const [old,current] of Object.entries({read:'pairs/read',cases:'pairs/cases',models:'models',stain:'stain',hem:'hem',mol:'mol'})){
    assert.equal(collection('atlas/'+old),current)
    assert.equal(collection('atlas/'+old+'/example'),old==='models'?'models/example':undefined)
  }
  assert.equal(collection('atlas/__proto__'),undefined)
  for(const section of ['list','units','cells'])assert.ok(anatomyShelf('anatomy/'+section))
  for(const key of ['anatomy/eye','anatomy/cells/33','anatomy/cell/33','anatomy/unit/kidney-nephron'])assert.ok(!anatomyShelf(key))
  assert.equal(parentPage('anatomy/cell/33'),'anatomy/cells')
  assert.equal(parentPage('anatomy/unit/kidney-nephron'),'anatomy/units')
  assert.equal(parentPage('atlas/read/ccrcc'),'start/pairs/read')
})

test('every planned topic has exactly one textbook chapter and a distinct canonical entry',()=>{
  assert.deepEqual(outline.map(p=>[p.key,p.count]),[['cell',22],['tissue',27],['technique',18],['general',29],['systems',90]])
  const assigned=[],urls=new Set()
  for(const part of outline)for(const c of part.chapters){
    assert.equal(collection(chapterPath(part,c)),'dictionary/'+part.key+'/'+c.key)
    assert.ok(c.units.length&&c.source.length>4)
    for(const unit of c.units){
      assert.equal(locate(outline,unit.key).chapter,c)
      for(const entry of unit.entries){
        assert.equal(lookup[entry.id],unit.key)
        assigned.push(entry.id)
        urls.add(entryPath(unit,entry))
        if(unit.entries.length===1)continue
        const selected=paths(data.focus[entry.id])
        assert.ok(selected.includes(entry.id),entry.id)
        for(const item of unit.entries)if(item!==entry){
          for(const prefix of ['','cut/','model/','volume/'])assert.ok(!selected.includes(prefix+item.id),entry.id+' vs '+item.id)
        }
      }
    }
  }
  assert.equal(urls.size,topics.length)
  assert.deepEqual(assigned.sort(),topics.map(t=>t.id).sort())
  assert.deepEqual(systems(outline).map(c=>c.topics[0].split('-')[0]),
    ['CV','HEM','TH','ENT','GI','HPB','GU','AND','GYN','BR','EN','SK','MSK','NM','CNS','EYE'])
})

test('a single downloaded volume has the correct links, focused views, names and references',()=>{
  const titles=contents(outline)
  assert.equal(titles.size,index.length)
  const seen=new Set()
  for(const volume of new Set([...titles.values()].map(t=>t.volume))){
    const page=volumeFor(result,volume)
    assert.ok(Buffer.byteLength(JSON.stringify(page))<38000,'unexpected full directory in '+volume)
    for(const [key,value] of Object.entries(page.pages)){
      assert.ok(!seen.has(key))
      seen.add(key)
      assert.equal(titles.get(key).name,index.find(s=>s.key===key).name)
      assert.deepEqual(value.see,data.pages[key].see)
      for(const k of value.see)assert.ok(titles.has(k))
      const expand=(entry,links)=>entry.groups.map(([name,items])=>[name,items.map(i=>links[i])])
      assert.deepEqual(expand(value,page.links),expand(data.pages[key],data.links))
    }
    for(const [id,ids] of Object.entries(data.focus))if(page.pages[lookup[id]]){
      assert.deepEqual(page.focus[id].map(i=>page.links[i].path),paths(ids))
    }
  }
  assert.equal(seen.size,index.length)
})

test('anatomical shelves follow the same organ chapters and expose the complete source list',()=>{
  const {list,units,cells}=buildShelf(outline)
  assert.deepEqual([list.length,units.length,cells.length],[48,30,6])
  assert.deepEqual(new Set(list.map(item=>item.id)),new Set(organs3d.map(m=>m.id)))
  const titles=systems(outline).map(c=>c.title)
  for(const set of [list,units]){
    const order=set.map(item=>titles.indexOf(item.group))
    assert.ok(!order.includes(-1))
    assert.deepEqual(order,order.toSorted((a,b)=>a-b))
  }
  for(const row of [...list,...units,...cells]){
    assert.ok(row.index&&row.name)
    assert.ok(existsSync('public/'+row.image),row.id)
  }
  assert.equal(list.find(m=>m.id==='heart').group,'혈관·심장')
  assert.equal(list.find(m=>m.id==='mammary-gland').group,'유방')
})

test('normal references, specific disease comparisons, assays and blood cell families stay distinct',()=>{
  const glomerulus=paths(data.focus['GU-01']),renalTumour=paths(data.focus['GU-03'])
  for(const link of ['atlas/stain/membrane','atlas/stain/crescent','anatomy/barrier']){
    assert.ok(glomerulus.includes(link))
    assert.ok(!renalTumour.includes(link))
  }
  for(const link of ['atlas/read/ccrcc','atlas/cases/papillary','slide/ccrcc']){
    assert.ok(!glomerulus.includes(link))
    assert.ok(renalTumour.includes(link))
  }
  assert.equal(readings.find(r=>r.key==='ccrcc').topic,'GU-03')
  assert.equal(readings.find(r=>r.key==='ccrcc').stain,undefined)
  for(const assay of studies)if(assay.reading)assert.equal(readings.find(r=>r.key===assay.reading).topic,assay.topic)
  for(const key of Object.keys(blood)){
    const links=material(key)
    assert.deepEqual(links.filter(path=>path.startsWith('blood/')),['blood/'+key+'/field','blood/'+key+'/model'])
    assert.ok(!links.includes('volume/L-06'))
    assert.match(data.links.find(l=>l.path==='blood/'+key+'/field').picture,/pbc-.*\.jpg$/)
    assert.match(data.links.find(l=>l.path==='blood/'+key+'/model').picture,/smear-.*\.webp$/)
  }
  const pairs=menuFor(menus,'pairs').rows
  assert.equal(pairs.length,79)
  for(const [group,total] of [['정상과 병변',23],['증례 비교',39],['검사 판독',17]]){
    assert.equal(pairs.filter(p=>p.group===group).length,total)
  }
  for(const row of pairs){
    if(!row.paired)assert.ok(hasComparisons(row.topic))
    assert.ok(material(row.topic).includes(row.path),row.path)
  }
})

test('global search can open digital theory but keeps quizzes and study logs out of the index',()=>{
  const all=menuFor(menus,'all').rows
  for(const q of ['DICOM','합성곱','CNN','MIL','AI','ROC'])assert.equal(searchRows(all,q)[0].id,'digital',q)
  for(const item of all)assert.doesNotMatch(item.path,/practice|review|^start\/guide/)
  assert.equal(all.filter(r=>r.id==='digital').length,17)
  assert.equal(all.filter(r=>r.id==='lab').length,186)
})

test('microscopic structures and lesion subtypes do not leak across adjacent chapters',()=>{
  const diagrams=key=>material(key).filter(p=>p.startsWith('anatomy/unit/')).map(p=>p.slice(13))
  assert.deepEqual(diagrams('ENT-02'),['mouth-gingival-attachment'])
  assert.deepEqual(diagrams('ENT-03').sort(),['mouth-parotid-gland','mouth-sublingual-gland','mouth-submandibular-gland'])
  for(const key of ['TH-05','GI-09','GYN-08'])assert.deepEqual(diagrams(key),[],key)
  const scope=id=>paths(data.focus[id])
  assert.ok(scope('GI-03').includes('anatomy/crypt/twist'))
  assert.ok(!scope('GI-02').includes('anatomy/crypt/twist'))
  assert.ok(scope('GI-02').includes('slide/adenoma'))
  assert.ok(!scope('GI-03').includes('slide/adenoma'))
  assert.ok(scope('BR-02').includes('atlas/cases/sampling'))
  assert.ok(!scope('BR-03').includes('atlas/cases/sampling'))
  for(const [id,organ] of [['CV-04','heart'],['EYE-03','eye'],['GU-03','kidney']]){
    assert.ok(scope(id).includes('anatomy/'+organ))
  }
})

test('model filters cover every asset once in its own book unit including non-gross topics',()=>{
  const rows=menuFor(menus,'models').rows
  const {all,groups,choices,byKey}=modelList(outline,rows)
  assert.equal(all.length,rows.length)
  assert.equal(new Set(all).size,276)
  assert.equal(choices.length,137)
  assert.equal(groups[0].title,systems(outline)[0].title)
  for(const [subject,items] of byKey){
    const choice=choices.find(c=>c.key===subject)
    assert.equal(choice.count,items.length)
    assert.ok(items.every(r=>lookup[r.topic]===subject))
    assert.equal(choice.cut,locate(outline,subject).part.key==='systems')
  }
  for(const [url,id] of [['tissue/tubule','GU-02'],['unit/skin-hair-follicle','SK-02'],['crypt/twist','GI-03'],['crypt/straight','GI-01'],['unit/pancreas-islets-langerhans','HPB-07']]){
    assert.equal(all.find(row=>row.path==='anatomy/'+url).topic,id)
  }
  assert.ok(byKey.get('L-06').some(r=>r.key==='models-blood-neutrophil'))
  assert.deepEqual(new Set(byKey.get('kidney').map(r=>r.topic)),new Set(['GU-01','GU-02','GU-03']))
})

test('Korean and English searches distinguish textbook chapters, sites and compartments',()=>{
  const terms=buildTerms(outline,index,topics)
  assert.equal(new Set(terms.map(t=>t[1])).size,terms.length)
  assert.ok(Buffer.byteLength(JSON.stringify(terms))<26000)
  for(const [q,path] of [
    ['콩팥','start/topic/kidney'],['대장','start/topic/colon'],['colon','start/topic/colon'],
    ['대장 점막','start/topic/colon/GI-01'],['IBD','start/topic/colon/GI-03'],
    ['세뇨관','start/topic/kidney/GU-02'],['타액선','start/topic/ENT-03'],
    ['H&E','start/topic/H-01'],['호산구','start/topic/eosinophil'],['IHC','start/topic/H-07'],
    ['WSI','start/slides'],['소견 비교','start/pairs/read'],['FIB-SEM','anatomy/cells'],
    ['신장·요로','atlas/index/systems/GU'],['소화기','atlas/index/systems/GI'],
    ['hematopathology','atlas/index/systems/HEM'],['종양병리','atlas/index/general/P']
  ]){
    const [first]=matchTerms(terms,q)
    assert.equal(first.path,path,q)
    assert.ok(first.exact)
  }
  for(const s of index)assert.ok(matchTerms(terms,s.name).some(m=>m.path==='start/topic/'+s.key),s.name)
  for(const part of outline)for(const ch of part.chapters){
    assert.ok(matchTerms(terms,ch.title).some(m=>m.path===chapterPath(part,ch)),ch.title)
  }
  const all=menuFor(menus,'all').rows
  for(const q of ['딥러닝','머신러닝','deep learning','신경망','트랜스포머','병리 AI']){
    assert.equal(searchRows(all,q)[0].id,'digital',q)
  }
})

test('each compact menu round-trips all labels, fields, links and filter metadata',async()=>{
  let before=0,after=0
  for(const id of ['all','slides','pairs','models','stain','hem','mol']){
    const menu=menuFor(menus,id),code=menuModule(menu)
    const {default:loaded}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
    const json=JSON.stringify(menu)
    assert.deepEqual(loaded,JSON.parse(json),id)
    before+=Buffer.byteLength(json)
    after+=Buffer.byteLength(code)
  }
  assert.ok(before-after>100000,JSON.stringify({before,after}))
})
