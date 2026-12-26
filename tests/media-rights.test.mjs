import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inventory,licenseName,media,terms,signatures} from '../scripts/rights/inventory.mjs'
import {render} from '../scripts/rights/render.mjs'
const read=path=>readFileSync(path,'utf8')
const rows=inventory()
const photos=JSON.parse(read('scripts/rights/photographs.json'))
const index=read('public/sources.html')

test('every distributed scientific image, tile, preview and 3D asset has one source and the reviewed bytes',()=>{
  const paths=rows.flatMap(row=>row.paths)
  assert.equal(new Set(paths).size,paths.length)
  assert.deepEqual(paths.sort(),media())
  assert.deepEqual(signatures(rows),JSON.parse(read('scripts/rights/media-lock.json')))
  assert.ok(rows.filter(row=>row.license==='original').every(row=>row.creator==='Patho Slide'))
  assert.equal(rows.filter(row=>row.id.startsWith('slide-')).length,45)
  assert.equal(rows.filter(row=>row.id.startsWith('unit-')).length,30)
  assert.equal(rows.filter(row=>row.id.startsWith('organ-')).length,48)
})

test('licence index is current and each external group has a reachable local credit and a reuse statement',()=>{
  assert.equal(index,render(rows))
  for(const row of rows){
    assert.ok(index.includes('<tr id="'+row.id+'"'))
    assert.ok(row.changes&&row.creator&&row.title&&row.source)
    assert.ok(Object.hasOwn(licenseName,row.license))
    if(row.license==='original')continue
    assert.match(row.license,/^(?:by(?:-sa)?\/[234]\.[05]|(?:mark|zero)\/1\.0)$/)
    assert.ok(index.includes('href="'+terms(row.license)+'"'))
    const [file,id]=row.details.split('#')
    const html=read('public/'+file)
    if(id)assert.ok(html.includes('id="'+id+'"'),row.id+' '+row.details)
    assert.ok(html.includes(terms(row.license).slice(0,-1)),row.id+' '+row.license)
    if(row.id.startsWith('slide-')){
      const [name,anchor]=row.source.split('#')
      assert.ok(read('public/'+name).includes('id="'+anchor+'"'))
    }else assert.ok(/^https:\/\//.test(row.source))
    if(row.id==='unit-skin-epidermal-ridge'){
      // A DOI misprinted in its versioned metadata resolves to a different drawing.
      assert.ok(row.source.endsWith('/metadata.json'))
      assert.doesNotMatch(row.keywords,/doi\.org/)
    }
  }
  const notices=read('public/THIRD-PARTY-NOTICES.txt')
  for(const term of ['sources.html','janelia.24164004.v1','10.18632/oncotarget.10291',terms('by-sa/3.0'),terms('by-sa/4.0')])assert.ok(notices.includes(term))
})

test('microscopy credits identify the original photograph or journal figure and preserve share-alike versions',()=>{
  let commons=0
  assert.equal(Object.keys(photos).length,45)
  for(const [key,photo] of Object.entries(photos)){
    const row=rows.find(r=>r.id==='photo-'+key)
    assert.equal(row.license,photo.license)
    assert.match(photo.sourceSHA256,/^[a-f0-9]{64}$/)
    const [file,id]=row.details.split('#')
    const entry=read('public/'+file).split('id="'+id+'"')[1].split(/<\/(?:article|section)>/)[0]
    assert.ok(entry.includes(terms(row.license).slice(0,-1)),key)
    assert.ok(entry.includes('lesions/'+key+'.webp')||entry.includes(photo.url),key)
    if(photo.revision){
      commons++
      assert.ok(Number.isSafeInteger(photo.revision)&&photo.revision>0)
      assert.match(photo.url,/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
      assert.equal(row.source,'https://commons.wikimedia.org/w/index.php?oldid='+photo.revision)
    }else{
      assert.match(photo.url,/^https:\/\/doi\.org\/10\./)
      assert.ok(photo.copyright)
    }
  }
  assert.equal(commons,43)
  const image=rows.find(r=>r.paths.includes('public/lesions/alc.webp'))
  assert.equal(image.id,'paper-cle')
  assert.equal(image.license,'by/2.5')
  assert.ok(image.paths.includes('public/specimens/card-alc.webp'))
  assert.doesNotMatch(read('public/wsi/extra.html'),/AFIP|Armed Forces Institute of Pathology/i)
})
