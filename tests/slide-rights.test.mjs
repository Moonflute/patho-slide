import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pairFor,scans} from '../src/wsi.ts'
import {collections,page} from '../scripts/rights/slides.mjs'
const text=name=>readFileSync('public/wsi/'+name+'.html','utf8')

test('the viewer, crop links and per-slide credits match the 17 registered DICOM licences',()=>{
  const seen=new Set()
  assert.equal(text('collections'),page())
  for(const record of collections){
    assert.match(record.license,/^cc-by-[34]\.0$/)
    assert.match(record.doi,/^10\.5281\/zenodo\.\d+$/)
    for(const k of record.scans){
      assert.ok(!seen.has(k),k)
      seen.add(k)
      const info=pairFor(k)
      const v=record.license.slice(-3)
      assert.ok(info.credit.endsWith('CC BY '+v),k+': '+info.credit)
      const file=info.link.split('/')[2].split('.')[0]
      let content=text(file)
      if(file!=='source'){
        const entry=content.split(' id="'+k+'">')[1]
        assert.ok(entry,k)
        content=entry.split(/<\/(?:article|section)>/)[0]
      }
      assert.ok(content.includes('https://doi.org/'+record.doi),k)
      assert.ok(content.includes('https://creativecommons.org/licenses/by/'+v+'/'),k)
      assert.ok(content.includes('CC BY '+v),k)
      assert.ok(content.includes('https://idc-open-data.s3.amazonaws.com/'),k)
    }
  }
  assert.deepEqual([...seen].sort(),Object.keys(scans).sort())
  for(const k of ['ccrcc','gbm','pda'])assert.equal(pairFor(k).credit,'CPTAC · CC BY 3.0')
})

test('HRA credit links identify the exact version and do not reuse the follicle DOI for epidermal ridge',()=>{
  const page=readFileSync('public/specimens/human.html','utf8')
  const sources=JSON.parse(readFileSync('scripts/human/sources.json'))
  for(const [key,record] of Object.entries(sources)){
    const fragment=page.split('<article id="'+key+'">')[1].split('</article>')[0]
    assert.ok(fragment.includes(record.links[0].split('/assets/')[0]+'/metadata.json'),key)
    assert.ok(fragment.includes('/licenses/by/4.0/'),key)
    if(key==='skin-epidermal-ridge')assert.ok(!fragment.includes(sources['skin-hair-follicle'].doi))
    else assert.ok(fragment.includes(record.doi),key)
  }
})
