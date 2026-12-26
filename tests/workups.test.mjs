import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cases,connection,initialPair,parsePair,pairPath} from '../src/cases/studies.ts'
import {investigationRows,isInvestigation,structureFor,forProtein} from '../src/cases/investigations.ts'
import {workups,stepAt} from '../src/cases/workups.ts'
import {readouts} from '../src/cases/readouts.ts'
import {findCase,comparisons} from '../src/cases/directory.ts'
import {stepKeys,revisit,caseCover} from '../src/cases/thumbs.ts'
import {scores,progress,rememberChoice,nextFor,scoreKey} from '../src/cases/score.ts'
import {molecules} from '../src/molecules.ts'
import {imageInfo} from '../src/cases/media.ts'
import {covers,thumbModule} from '../scripts/cases/thumbnails.mjs'
import {groups} from '../scripts/cases/catalog.mjs'

test('17 guided investigations contain 68 independent prompts for 104 referenced fields',()=>{
  assert.deepEqual(Object.keys(workups),investigationRows.map(x=>x[0]))
  assert.equal(investigationRows.length,17)
  assert.equal(new Set(investigationRows.map(x=>x[1])).size,8)
  const images=new Set(),questions=new Set(),papers=new Set()
  assert.ok(!isInvestigation('prototype')&&!isInvestigation('__proto__'))
  for(const [k,chapter,label,,keywords,pdb] of investigationRows){
    assert.ok(isInvestigation(k)&&findCase(k).title.includes(label))
    assert.equal(findCase(k).organ,chapter)
    assert.ok(keywords)
    if(pdb){
      assert.equal(structureFor(k),pdb)
      assert.ok(forProtein(pdb).some(r=>r[0]===k))
      assert.ok(molecules.some(r=>r.pdb===pdb))
    }else assert.equal(structureFor(k),undefined,k)
    const x=workups[k]
    assert.equal(x,cases[k])
    assert.ok(x.control.length>35&&x.limit.length>40&&x.why.length>40,k)
    assert.ok(x.steps.length>=3&&x.steps.length<=6)
    assert.equal(x.steps.length,stepKeys[k].length)
    assert.deepEqual(initialPair(k),x.steps[0].pair)
    assert.deepEqual(new Set(x.fields),new Set(x.steps.flatMap(s=>s.pair)))
    const sources=new Set()
    for(const [j,s] of x.steps.entries()){
      const pair=s.pair
      assert.equal(stepAt(x,pair),j)
      assert.equal(stepAt(x,pair.toReversed()),j)
      assert.equal(pairPath(k,pair),stepKeys[k][j])
      assert.deepEqual(parsePair(k,revisit(k,j).split('/')[3]||''),pair)
      assert.notEqual(pair[0],pair[1])
      assert.equal(connection(pair),connection(pair.toReversed()))
      assert.doesNotMatch(connection(pair),/^동일 검체 여부 미확인$/)
      assert.equal(s.choices.length,3)
      assert.equal(new Set(s.choices).size,3)
      assert.ok(s.choices[s.answer]&&s.reason.length>=34,k+' '+s.label)
      assert.ok(s.prompt.endsWith('?')&&!questions.has(s.prompt),s.prompt)
      questions.add(s.prompt)
      for(const f of pair){
        assert.equal(readouts[f].chapter,chapter)
        assert.ok(readouts[f].sample&&readouts[f].note.length>=28)
        images.add(f)
        sources.add(imageInfo[f][2])
      }
    }
    assert.equal(sources.size,1,k)
    for(const paper of sources){
      assert.equal(groups.find(p=>p.id===paper).license,'by/4.0')
      papers.add(paper)
    }
  }
  assert.equal(papers.size,12)
  assert.equal(questions.size,68)
  assert.equal(images.size,104)
  assert.deepEqual(images,new Set(Object.keys(readouts)))
})

test('internal controls, multiple lesions, matched blocks and differing papers are distinct',()=>{
  for(const [pair,note] of [
    [['herMembrane','herFish'],/같은 침윤암 블록/],[['herMorph','herFish'],/미상/],
    [['herOther','herMembrane'],/다른 블록/],[['lobFish','herOther'],/서로 다른 논문/],
    [['ptenBrain','veBrain'],/같은 부위/],[['ptenSkin','veBrain'],/다른 부위/],
    [['colonMlh','rectMlh'],/서로 다른 두 원발/],[['rectMlh','nodeMlh'],/림프절 전이/],
    [['idhFirst','idhRepeat'],/재발/],[['idhFirst','idhSecond'],/다른 교종/],
    [['alkYesF','alkNoF'],/다른 폐암 검체/],[['alkYesI','alkYesF'],/같은 폐암 표본/]
  ])assert.match(connection(pair),note,pair.join(' / '))
  assert.match(workups['her2-blocks'].control,/대조 슬라이드가 없습니다/)
  assert.match(workups['glioma-arms'].limit,/팔 전체/)
  assert.match(workups.sdhb.limit,/유전 여부/)
  assert.match(workups['colon-mmr'].control,/판정을 보류/)
})

test('the list uses small, linked crops and all fluorescence and result plots use the lossless export',()=>{
  assert.equal(readFileSync('src/cases/thumbs.ts','utf8'),thumbModule())
  assert.equal(covers.size,55)
  let total=0
  for(const {id} of comparisons){
    const b=readFileSync('public/'+caseCover(id).slice(2))
    assert.equal(b.toString('ascii',8,12),'WEBP')
    total+=b.length
  }
  assert.ok(total<220000)
  const list=JSON.parse(readFileSync('scripts/cases/lossless.json'))
  assert.equal(list.length,22)
  for(const [k,obs] of Object.entries(readouts)){
    const signal=/FISH|PCR|Sanger|복제수/.test(obs.stain)
    assert.equal(list.includes(k),signal,k)
    if(signal)assert.equal(readFileSync('public/specimens/cases/'+k+'.webp').toString('ascii',12,16),'VP8L',k)
  }
})

test('restart, review and unavailable storage never leak a choice into a different exam',()=>{
  const before=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const id='her2-blocks'
  try{
    let store='{"her2-blocks":["new","other"],"__proto__":["review","review"],"bad":["new","passed"]}'
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
      getItem:key=>key===scoreKey?store:null,setItem:(key,value)=>{assert.equal(key,scoreKey);store=value}
    }})
    assert.deepEqual(scores(),{})
    const list=progress(id,3)
    list[0]='review'
    assert.ok(rememberChoice(id,list))
    assert.equal(nextFor(list,0),1)
    assert.deepEqual(progress(id,3),list)
    assert.deepEqual(progress(id,2),['new','new'])
    assert.deepEqual(progress('sdhb',3),['new','new','new'])
    list[1]='passed';list[2]='passed'
    assert.equal(nextFor(list,2),0)
    assert.equal(nextFor(list,0),undefined)
    assert.ok(rememberChoice(id,list.fill('new')))
    assert.equal(store,'{}')
    Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('disabled')}})
    assert.equal(rememberChoice(id,['review','passed','new']),false)
    assert.deepEqual(scores(),{})
  }finally{
    if(before)Object.defineProperty(globalThis,'localStorage',before)
    else delete globalThis.localStorage
  }
})
