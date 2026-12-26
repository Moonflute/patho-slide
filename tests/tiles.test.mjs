import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import test from 'node:test'
import {tileFile} from '../src/tileFile.ts'
import {scans} from '../src/wsi.ts'
import {avifList,indexCode} from '../scripts/tiles/index.mjs'
import {auditPixels,prefer} from '../scripts/tiles/metrics.mjs'

test('all 4,270 native tile paths are unique and preserve the pyramid names',()=>{
  assert.equal(readFileSync('src/detailFormats.ts','utf8'),indexCode())
  let count=0
  for(const key of Object.keys(scans)){
    assert.equal(tileFile(key,'0/0/0'),'0/0/0.webp')
    if(key==='colon')continue
    const seen=new Set()
    for(const filename of readdirSync('public/wsi/'+key+'/detail',{recursive:true})){
      if(!filename.includes('.'))continue
      const stem=filename.split('.')[0]
      assert.equal(tileFile(key,'detail/'+stem),'detail/'+filename)
      assert.equal(tileFile(key,'4/'+stem),'4/'+stem+'.webp')
      assert.ok(!seen.has(stem))
      seen.add(stem)
      count++
    }
  }
  assert.equal(count,4270)
})

test('every released AVIF tile has a recorded source, browser check and file hash',()=>{
  const summary=JSON.parse(readFileSync('scripts/tiles/selection.json'))
  const list=avifList()
  assert.equal(summary.count,list.length)
  assert.ok(list.length>0&&summary.count<=summary.checked&&summary.checked<=summary.examined)
  assert.ok(summary.avif<=summary.webp*.94)
  for(const gains of [summary.browserGains,summary.sharpGains]){
    assert.ok(gains.rgb.min>=.35)
    assert.ok(gains.edge.min>=.1&&gains.dark.min>=.1)
    assert.ok(gains.ssim.min>=0&&gains.luma.min>=.05)
  }
  const digest=data=>createHash('sha256').update(data).digest('hex')
  function verify(items,report){
    assert.equal(items.length,report.count)
    assert.match(report.beforeHash,/^[0-9a-f]{64}$/)
    assert.match(report.sourceHash,/^[0-9a-f]{64}$/)
    let total=0
    const body=items.map(name=>{
      const file=readFileSync('public/wsi/'+name+'.avif')
      total+=file.length
      return name+' '+digest(file)+'\n'
    }).join('')
    assert.equal(total,report.avif)
    assert.equal(digest(body),report.afterHash)
  }
  verify(list,summary)
  for(const [key,items] of Object.entries(Object.groupBy(list,id=>id.split('/')[0])))verify(items,summary.groups[key])
})

test('near-flat image, masked metrics, sharp edges and odd-size windows',()=>{
  const raw=new Uint8Array(9*19*3).fill(248)
  const count=a=>auditPixels(raw,a,9,19)
  const flat=count(raw)
  assert.equal(flat.edge,null)
  assert.equal(flat.dark,null)
  assert.equal(flat.ssim,1)
  assert.equal(flat.p99,0)
  assert.throws(()=>count(raw.subarray(1)))
  raw.fill(39,26,160)
  const perfect=count(raw)
  const shifted=count(raw.map(c=>c-4))
  assert.ok(shifted.ssim<1)
  assert.deepEqual(shifted.bias,[4,4,4])
  assert.equal(shifted.p99,4)
  assert.ok(prefer(shifted,perfect))
  assert.ok(!prefer(shifted,{...perfect,ssim:0}))
  assert.ok(!prefer(shifted,{...perfect,edge:shifted.edge}))
  assert.ok(!prefer(shifted,{...perfect,p99:5}))
  assert.ok(!prefer(shifted,{...perfect,bias:[0,-1,0]}))
  assert.ok(!prefer(shifted,{...perfect,ch:[120,120,shifted.ch[2]]}))
})
