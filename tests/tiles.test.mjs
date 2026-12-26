import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import test from 'node:test'
import {tileFile} from '../src/tileFile.ts'
import {scans} from '../src/wsi.ts'
import {avifList,indexCode} from '../scripts/tiles/index.mjs'
import {auditPixels,prefer} from '../scripts/tiles/metrics.mjs'

test('4,270 native and 13,596 pyramid paths resolve independently and exactly once',()=>{
  assert.equal(readFileSync('src/detailFormats.ts','utf8'),indexCode())
  assert.equal(readFileSync('src/pyramidFormats.ts','utf8'),indexCode(true))
  let count=0,whole=0
  for(const key of Object.keys(scans)){
    assert.equal(tileFile(key,'0/0/0'),'0/0/0.webp')
    const seen=new Set()
    for(const filename of readdirSync('public/wsi/'+key,{recursive:true})){
      if(!filename.includes('.'))continue
      const stem=filename.split('.')[0]
      assert.equal(tileFile(key,stem),filename)
      assert.ok(!seen.has(stem))
      seen.add(stem)
      if(stem.startsWith('detail/'))count++
      else whole++
    }
  }
  assert.equal(count,4270)
  assert.equal(whole,13596)
})

for(const base of [false,true])test('every released AVIF tile has a recorded source, browser check and file hash for '+(base?'pyramid':'native'),()=>{
  const summary=JSON.parse(readFileSync(base?'scripts/tiles/baseSelection.json':'scripts/tiles/selection.json'))
  const list=avifList(base)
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
