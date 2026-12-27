import {readFileSync,existsSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parsePlan} from '../src/catalog.ts'
import {buildSubjects} from '../src/start/subjects.ts'
import {buildMenus} from '../src/start/menu.ts'
import {valid} from '../src/cut/session.ts'
import {studies} from '../src/foundations.ts'
import {hasVolume} from '../src/practical.ts'

const topics=parsePlan(readFileSync('PLAN.md','utf8')),rows=buildMenus(topics).all
const {data:{links,pages},index,lookup}=buildSubjects(topics,rows)
const paths=key=>pages[key].groups.flatMap(([,indices])=>indices.map(i=>links[i].path))

test('Subject index includes all lesson routes, slides, dictionary entries and 3D cuts',()=>{
  assert.equal(index.length,167)
  assert.equal(Object.keys(lookup).length,topics.length)
  for(const topic of topics)assert.ok(paths(lookup[topic.id]).includes(topic.id))
  assert.equal(new Set(index.map(s=>s.key)).size,index.length)
  const used=new Set(index.flatMap(s=>paths(s.key)))
  assert.equal(used.size,704)
  assert.equal(index.flatMap(s=>paths(s.key)).length,1479)
  for(const key of ['colon','stomach','small','liver','kidney','lung','breast'])
    assert.equal(paths(key).filter(s=>s.startsWith('cases/')).length,1)
  for(const key of ['L-06','H-12'])for(const s of ['blood/practice','marrow/practice'])assert.ok(paths(key).includes(s))
  assert.ok(paths('V-05').includes('cut/CV-01'))
  assert.ok(paths('H-10').includes('atlas/cases/alk-rna'))
  for(const {path} of rows)if(path!=='slide/practice')assert.ok(used.has(path),path)
  for(const key of Object.keys(studies).filter(hasVolume))assert.ok(used.has('volume/'+key),key)
  const cuts=[...used].filter(x=>x.startsWith('cut/'))
  assert.equal(cuts.length,89)
  assert.ok(cuts.every(x=>valid(x.slice(4))))
  assert.equal([...used].filter(x=>x.startsWith('slide/')).length,45)
  for(const l of links)if(l.picture)assert.ok(existsSync('public/'+l.picture),l.picture)
  for(const {key} of index){
    const refs=paths(key)
    assert.ok(refs.length&&new Set(refs).size===refs.length,key)
    for(const twin of pages[key].see)assert.ok(twin!==key&&pages[twin],twin)
  }
})
test('Links use explicit specimen and family keys, including look-alike names',()=>{
  for(const [key,expected] of Object.entries({
    kidney:['cut/GU-01','anatomy/barrier','anatomy/tissue/tubule','slide/kidney','atlas/read/ccrcc','atlas/cases/sdhb','atlas/stain/membrane','atlas/mol/1LM8'],
    'L-06':['volume/L-06','blood/eosinophil/model','atlas/hem/pbc-basophil','atlas/hem/segmented_neutrophil','start/guide/blood'],
    'C-06':['C-06','volume/C-06','anatomy/cell/33'],
    'L-02':['L-02','slide/mucosa','atlas/stain/alc'],
    colon:['start/guide/plexus','atlas/cases/colon-mmr','anatomy/crypt/twist','GI-02'],
    heart:['anatomy/heart','cut/CV-03']
  }))for(const route of expected)assert.ok(paths(key).includes(route),key+' → '+route)
  assert.ok(!paths('neutrophil').includes('blood/basophil/model'))
  assert.ok(paths('basophil').includes('atlas/hem/basophilic_myelocyte'))
  assert.ok(paths('erythroblast').includes('atlas/hem/basophilic_erythroblast'))
  for(const key of ['L-06','basophil','ig','neutrophil','eosinophil']){
    assert.ok(!paths(key).some(path=>path.includes('erythroblast')),key)
  }
  assert.ok(!paths('stomach').includes('slide/esophagus'))
  assert.ok(!paths('liver').includes('slide/kidney'))
})
