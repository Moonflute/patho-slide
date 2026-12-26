// Offline licence inventory for every distributed image, image tile and
// volume. Do not classify new media by extension alone. Source-specific
// records below are the handles used by both the site and its release test.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {collections} from './slides.mjs'
import {covers} from '../cases/thumbnails.mjs'
import {groups as caseGroups} from '../cases/catalog.mjs'
import {chapters} from '../../src/cases/topics.ts'
import {observations} from '../../src/cases/observations.ts'
import {pairFor,scans} from '../../src/wsi.ts'
import {organs3d,origin} from '../../src/human/atlas.ts'
import {details as nativePlanes} from '../../src/plexus/details.ts'
import {series as tissueSeries} from '../../src/sections/directory.ts'
import {cellFields} from '../../src/human/cellLinks.ts'
import {units} from '../../src/human/unitIndex.ts'
import {directory} from '../../src/blood/directory.ts'
import {samples} from '../../src/blood/samples.ts'
import {frames} from '../assays/frames.mjs'
import {studies,photoURL} from '../../src/clinical/directory.ts'
import {primary,isOrgan} from '../../src/atlasCatalog.ts'
import {isStudy} from '../../src/foundations.ts'
import {specimens} from '../../src/sculptCatalog.ts'

const json=path=>JSON.parse(readFileSync(path))
const photos=json('scripts/rights/photographs.json')
const unitsAndOrgans=json('scripts/human/sources.json')
const articles=json('scripts/assays/articles.json')
const cc='by/4.0',cc0='zero/1.0',pd='mark/1.0'
export const licenseName={
  'by/4.0':'CC BY 4.0','by/3.0':'CC BY 3.0','by/2.5':'CC BY 2.5','by/2.0':'CC BY 2.0',
  'by-sa/3.0':'CC BY-SA 3.0','by-sa/4.0':'CC BY-SA 4.0','zero/1.0':'CC0 1.0','mark/1.0':'Public domain',
  original:'자체 제작'
}
export const terms=key=>key==='original'?'':'https://creativecommons.org/'+([cc0,pd].includes(key)?'publicdomain/':'licenses/')+key+'/'
const doi=id=>'https://doi.org/'+id
const sha=data=>createHash('sha256').update(data).digest('hex')
const prefixes=['public/','src/previews/']
export function media(){
  const files=[]
  function descend(dir){
    for(const entry of readdirSync(dir,{withFileTypes:true})){
      const key=dir+entry.name
      if(entry.isDirectory())descend(key+'/')
      else if(!/\.(html|txt)$/.test(entry.name)){
        assert.ok(entry.isFile()&&/\.(webp|png|jpg|avif|vol|svg)$/.test(key),'Review unclassified asset '+key)
        files.push(key)
      }
    }
  }
  for(const prefix of prefixes)descend(prefix)
  return files.sort()
}
export function inventory(){
  const rows=new Map(),owners=new Map(),p='public/specimens/',l='public/lesions/'
  const groups=media()
  const present=new Set(groups)
  function claim(id,path){
    assert.ok(present.has(path),'Missing '+path)
    assert.ok(!owners.has(path),'Duplicate attribution for '+path)
    owners.set(path,id)
    rows.get(id).paths.push(path)
  }
  function add(id,section,title,creator,license,details,source,changes,paths=[],keywords=[]){
    assert.ok(!rows.has(id)&&Object.hasOwn(licenseName,license),id+' '+license)
    rows.set(id,{id,section,title,creator,license,details,source,changes,paths:[],keywords:keywords.join(' ')})
    for(const f of paths)claim(id,f)
  }
  function series(files){return files.map(f=>p+f)}
  const organs=['colon',...primary.map(row=>row[2])]
  for(const set of collections){
    for(const k of set.scans){
      const {link,credit}=pairFor(k)
      const id='slide-'+k
      const files=groups.filter(f=>f.startsWith('public/wsi/'+k+'/'))
      assert.ok(files.length>1&&files.every(f=>/\/(?:(?:detail|[1-6])\/\d+\/\d+\.avif|(?:detail|[0-6])\/\d+\/\d+\.webp)$/.test(f)),id)
      const home=p+'home-'+k+'.webp'
      if(present.has(home))files.push(home)
      files.push(p+'slide-'+k+'.webp')
      const i=organs.indexOf(k),other=organs.indexOf(pairFor(k).first)
      if(i!==-1)files.push(l+'normal-'+i+'.webp',l+'second-'+i+'.webp')
      if(other!==-1&&i===-1&&['coad','stad','ileum','lihc','ccrcc','luad','brca'].includes(k))files.push(l+'second-'+(other+7)+'.webp')
      add(id,'전장 슬라이드',scans[k].name+' · '+k,credit.split(' · CC')[0]+' / NCI IDC',
        'by/'+set.license.slice(-3),link.slice(2),'wsi/collections.html#z'+set.doi.split('.').at(-1),
        '조직 영상에서 크기별 타일과 확대 시야, 첫 관찰점 미리보기 추출 · WebP'+(files.some(p=>p.endsWith('.avif'))?'와 AVIF':''),files,[set.doi,set.title,...set.authors])
    }
  }
  for(const [id,r] of Object.entries(photos)){
    const files=[l+id+'.webp']
    const card=p+'card-'+id+'.webp'
    if(present.has(card))files.push(card)
    const source=r.revision?'https://commons.wikimedia.org/w/index.php?oldid='+r.revision:r.url
    add('photo-'+id,'현미경 사진',r.title,r.author,r.license,r.credit,source,'필요 시 축소·패널 발췌 · WebP'+(r.copyright?' · '+r.copyright:''),files)
  }
  for(const [key,a] of Object.entries(articles)){
    const lesson=studies.find(r=>r.id===a.lesson)
    const names=Object.keys(frames[key]).map(k=>key+'-'+k)
    const files=names.map(name=>'public/'+photoURL(name).slice(2))
    if(names.includes(lesson.poster))files.push(p+'assay-'+lesson.id+'.webp')
    if(names.includes('cle-C'))files.push(p+'card-alc.webp')
    add('paper-'+key,'염색 비교',lesson.title+' · '+a.figure,a.authors[0]+' 외',a.license.slice('https://creativecommons.org/licenses/'.length,-1),
      'specimens/assays.html#'+key,doi(a.doi),'논문 패널 발췌·미리보기 · WebP',files,[a.title,a.pmc,...a.authors])
  }
  for(const a of caseGroups){
    const {chapter}=observations[a.items[0]]
    add('case-'+a.id,'증례 비교',chapters[chapter][0]+' · '+a.by+' · PMC'+a.id,a.authors[0]+(a.authors.length>1?' 외':''),a.license,
      'specimens/cases.html#paper-'+a.id,doi(a.doi),'원그림 또는 PDF 패널 발췌 및 목록용 축소본 · WebP · '+(a.copyright||a.citation),
      a.items.flatMap(k=>[p+'cases/'+k+'.webp',...(covers.has(k)?[p+'case-'+k+'.webp']:[])]),[a.title,'PMC'+a.id,a.doi,...a.authors,...a.items.map(k=>observations[k].title)])
  }
  add('markers','염색 비교','DLBCL · H&E, IHC, EBER ISH','Clifford, Clunie, Fedorov · NCI IDC',cc,
    'specimens/markers.html',doi('10.5281/zenodo.17381412'),'11개 절편 · 확대 시야와 축소 영상',groups.filter(f=>f.startsWith(p+'lymph-')))
  for(const [k,list] of Object.entries(samples)){
    add('blood-'+k,'혈액·골수','말초혈액 · '+directory[k].ko,'Andrea Acevedo 외',cc,'specimens/blood.html#'+k,doi('10.17632/snkd93bnjr.1'),
      '원본 JPEG 40장 · 대표 사진의 윤곽을 이용한 교육용 모형과 미리보기',series([...list.map(id=>'pbc-'+id+'.jpg'),'smear-'+k+'.webp']))
  }
  add('marrow','혈액·골수','소아 백혈병 골수도말','Henning Höfener 외',cc,'specimens/marrow.html',doi('10.5281/zenodo.14933087'),
    '원본 JPEG 조각, 관찰 지점 축소본과 선정·번역한 주석',groups.filter(f=>f.startsWith(p+'bm-')))
  add('serial','연속 단면','대장·췌장 연속 절편','B. Roy, M. Gupta, B. Goswami',cc,'specimens/serial.html',doi('10.17632/fzskwpzs5j.1'),
    '절편 일부 선별·축소·정합 · 대장샘 윤곽 보간',groups.filter(f=>f.startsWith(p+'seq-')))
  const colon3d=json('scripts/crypt/source.json')
  assert.equal(colon3d.license,'https://creativecommons.org/licenses/by/4.0/')
  const sourcePanels=Object.keys(json('scripts/crypt/fields.json'))
  const visuals=colon3d.views.flatMap(({id})=>[id+'-thumb',id+'-preview',...Array.from({length:12},(_,i)=>id+'-'+i)])
  add('colon-3d','인체 조직 3D','대장샘 · 샘염, 샘농양과 구조 왜곡',colon3d.authors.join(', '),cc,'specimens/crypt.html',
    doi(colon3d.doi),'그림 3·5·8과 보충 영상 1–4 · 발췌, 시점 선택, 축소본과 WebP 변환 · '+colon3d.copyright,
    series([...visuals,...sourcePanels].map(k=>'crypt/'+k+'.webp')),[colon3d.title,colon3d.pmc,'궤양성 대장염 PAFhy-3D cryptitis abscess'])
  const plexus=json('scripts/plexus/volumes.json')
  assert.equal(plexus.license,'cc-by-4.0')
  const channels=plexus.fields.flatMap(({id})=>[id+'.vol',id+'.webp',id+'-thumb.webp'])
  const focal=Object.keys(nativePlanes).map(k=>k+'.vol')
  add('plexus','인체 조직 3D','결장 근층간신경총 · 히르슈스프룽병',plexus.authors.join(', '),cc,'specimens/plexus.html#confocal',
    doi(plexus.doi),'SPARC 423 v1 공초점 영상 4영역 · 시야 선별, 2 × 2 평균, 광학면 차분, 투영과 가색',
    series([...channels,...focal].map(f=>'plexus/'+f)),[plexus.title,'HuC/D nNOS ChAT HSCR SPARC 423'])
  const captions=['근층간신경총과 장벽의 층 · 면역염색','직장 생검 · 신경절세포와 칼레티닌','직장 생검 · 대조 염색']
  for(const [index,paper] of json('scripts/plexus/papers.json').entries()){
    assert.equal(paper.license,'cc-by-4.0')
    const pmc=paper.pmcid.split('.')[0]
    add('plexus-'+pmc,'현미경 사진',captions[index],paper.authors.join(', '),cc,'specimens/plexus.html#paper-'+pmc,
      doi(paper.doi),'PMC 원문 그림 전체 JPEG · 화면에서 영역 선택과 확대',
      series(paper.images.map(i=>'plexus/'+i.id+'.jpg')),[paper.title,paper.pmcid,paper.journal,'Hirschsprung'])
  }
  const tissues=json('scripts/sections/sources.json')
  for(const {id,name,method,search} of tissueSeries){
    const study=tissues[id],prefix='tissue-'+id
    assert.equal(study.license,'CC BY 4.0')
    const extra=id==='acinus'?['tissue-he.webp','tissue-insulin.webp','tissue-ki67.webp']:[]
    add(prefix,'인체 조직 3D',name+' · '+method,study.authors.join(', '),cc,'specimens/tissue.html#'+id,
      doi(study.doi),'BioImage Archive '+study.id+' · 일부 발췌와 표시 변환 · 명암 기반 관찰 영역과 3D 미리보기'+
      (extra.length?' · 기증 코어의 염색 사진 3장 축소와 WebP 변환':''),
      series([prefix+'.webp',prefix+'.vol',...extra]),[search,study.title])
  }
  add('barrier','연속 단면','생쥐 사구체 여과장벽','CellMap Project Team 외 · Janelia',cc,'specimens/barrier.html',doi('10.25378/janelia.24164004.v1'),
    '동일 시야의 일부를 세 단계로 발췌 · 무손실 압축 · 밝기 기반 추정 표면',series(['barrier.webp',...['loop','wall','slit'].map(n=>'barrier-'+n+'.vol')]))
  add('chest','연속 단면','흉부 CT','NCI CPTAC · NCI IDC',cc,'specimens/human.html#ct-lung-ct',doi('10.7937/k9/tcia.2018.pat12tbs'),
    '공개 흉부 영상의 범위 선택·축소와 미리보기',series(['study-chest.vol','study-chest.webp']))
  add('brain','연속 단면','기증 뇌 HiP-CT · SRB 2026a','Keenlyside 외 · UCL',cc,'specimens/human.html#srb',doi('10.5522/04/34842685.v1'),
    '평균 참조 영상을 두 단계로 축소·변환',series(['study-brain-p2.vol','study-detail-p2.vol','study-brain.webp']))
  for(const [id,name,,cell] of cellFields){
    const k='em-'+id
    add(k,'연속 단면',name+' · '+cell,'Janelia CellMap / COSEM',cc,'specimens/em.html#'+k,'https://registry.opendata.aws/janelia-cosem/',
      'FIB-SEM과 주석 발췌 · 표면 메시와 미리보기',series([k+'.webp',k+'.vol','human-'+k+'.vol','turn-'+k+'.vol']))
  }
  function citation(key){
    const src=unitsAndOrgans[key]
    // Same exception as scripts/human/index.py. This version's DOI resolves to another FTU.
    return key==='skin-epidermal-ridge'?src.citation.replace(src.doi+'. ',''):src?.citation||''
  }
  function hra(key){
    const src=unitsAndOrgans[key]
    assert.ok(src.license.includes(terms(cc)),key)
    return src.links[0].split('/assets/')[0]+'/metadata.json'
  }
  for(const {key,ko} of units){
    add('unit-'+key,'조직 도해',ko,'HuBMAP Human Reference Atlas',cc,'specimens/human.html#'+key,hra(key),
      '원화·식별 영역·미리보기 변환 · 한글 설명과 선택 기능',series(['guide-'+key+'.webp','unit-'+key+'.webp','unit-'+key+'.vol']),[citation(key)])
  }
  for(const model of organs3d){
    const {id,name,source:k}=model
    const ext=k.startsWith('ct-')?doi('10.5281/zenodo.23825858'):k.startsWith('bp-')?'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html':hra(k)
    add('organ-'+id,'해부 모형',name,origin(model),cc,'specimens/human.html#'+k,ext,
      '구조 선택·경량화 · 색상·단면·명칭·미리보기',series(['human-'+id+'.vol','human-'+id+'.webp','turn-'+id+'.vol']),[citation(k)])
  }
  add('glomerulus','해부 모형','사구체 3D · GU-01','Heidi Schlehlein · HuBMAP HRA',cc,'specimens/sculpt.html',doi('10.48539/HBM523.RDFD.869'),
    '참조 메시를 단순화하고 구조별 색상·절단·명칭 추가',groups.filter(f=>f.startsWith(p+'GU-01-sculpt')))
  for(const [id,label,prefix] of [['atoms','단백질과 리간드','pdb'],['pathway','신호 경로 단백질','pathway']]){
    add(id,'분자 구조',label,'wwPDB · 구조별 연구진',cc0,'specimens/sculpt.html#'+prefix,'https://www.wwpdb.org/about/usage-policies',
      id==='atoms'?'좌표 선별·모형 변환·미리보기 렌더링':'잔기 좌표에서 윤곽 단순화 · 이동은 학습용',
      groups.filter(f=>id==='atoms'?/^(?:pdb|atoms)-/.test(f.slice(p.length))&&f.startsWith(p):f===p+'pathways.vol'))
  }
  const generated={
    slides:'세포·조직 모의 시야 및 미리보기',organs:'장기·병변별 모의 절편과 입체 모형',colon:'대장 점막과 샘의 모의 절편',sculpt:'정밀 절단 실습용 모형',mark:'Patho Slide 아이콘'
  }
  const base='https://github.com/Moonflute/patho-slide'
  for(const [g,title] of Object.entries(generated))add(g,'자체 제작',title,'Patho Slide','original',base,base+'/tree/main/scripts',
    g==='mark'?'벡터 그래픽':'코드로 생성한 교육용 도식')
  for(const path of groups){
    if(owners.has(path))continue
    if(path==='public/mark.svg'){claim('mark',path);continue}
    if(/^src\/previews\/[A-Z]+-\d\d\.webp$/.test(path)){claim('slides',path);continue}
    assert.ok(path.startsWith(p),'Unassigned '+path)
    const file=path.slice(p.length)
    const code=/^(?:field-|card-)?([A-Z]+-\d\d)/.exec(file)?.[1]
    if(/^(?:colon-(?:normal|adenoma|hp|ssl)|(?:normal|adenoma|hp|ssl)-)/.test(file))claim('colon',path)
    else if(code&&file.includes('-sculpt')&&code!=='GU-01'&&(specimens[code]||code==='L-06'))claim('sculpt',path)
    else if(code&&isOrgan(code))claim('organs',path)
    else if(code&&isStudy(code))claim('slides',path)
    else assert.fail('Unassigned '+path)
  }
  assert.equal(owners.size,groups.length)
  for(const row of rows.values()){
    assert.ok(row.paths.length,'Empty '+row.id)
    row.paths.sort()
    assert.ok(row.creator&&row.title&&row.details&&row.changes&&row.source,row.id)
  }
  return [...rows.values()]
}

export function signatures(rows){
  const result={}
  for(const r of rows){
    // Digest paths as well as content so moving one image between two groups
    // of the same size cannot silently change its attribution.
    const group=createHash('sha256')
    for(const path of r.paths)group.update(path+'\0'+sha(readFileSync(path))+'\n')
    result[r.id]=[r.paths.length,r.license,group.digest('hex')]
  }
  return result
}
