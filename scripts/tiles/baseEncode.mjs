// Usage, dependencies and the selection rule are in README.md. Can be
// resumed. Change the output directory whenever changing a source corpus.
import {createRequire} from 'node:module'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readdirSync,readFileSync,renameSync,statSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
import {scans} from '../../src/wsi.ts'
import {auditPixels,prefer} from './metrics.mjs'
import {region,sourceTile} from './baseSource.mjs'
const sharp=createRequire(import.meta.url)('sharp')
assert.equal(sharp.versions.sharp,'0.35.6')
sharp.concurrency(1)
sharp.cache(false)
const [root,tiles,cache]=process.argv.slice(2,5).map(s=>resolve(s))
const previews=join(cache,'objects')
mkdirSync(previews,{recursive:true})
const hash=b=>createHash('sha256').update(b).digest('hex')
const tasks=[]
const bytesMin=24000
for(const source of ['lab17','lab21']){
  for(const id of readdirSync(join(root,source)).sort()){
    if(!existsSync(join(root,source,id,'slide.rgb')))continue
    const {width,height,maxLevel}=scans[id]
    const meta=JSON.parse(readFileSync(join(root,source,id,'info.json')))
    assert.equal(width,meta.width)
    assert.equal(height,meta.height)
    for(let row=0;row<Math.ceil(height/512);row++)for(let col=0;col<Math.ceil(width/512);col++){
      const name=[id,maxLevel,row,col].join('/')
      const current=join(tiles,name+'.webp')
      const reference=existsSync(current)?current:join(cache,'previous',name+'.webp')
      const bytes=statSync(reference).size
      if(bytes>=bytesMin)tasks.push({name,source,bytes,reference})
    }
  }
}
const shards=+(process.env.SHARDS||1),shard=+(process.env.SHARD||0)
assert.ok(Number.isInteger(shard)&&Number.isInteger(shards)&&shard>=0&&shards>shard)
console.log('tiles',tasks.length,'shard',shard,'of',shards)
let at=0
for(const task of tasks){
  if(at++%shards!==shard)continue
  const {name,source,bytes,reference}=task
  const path=join(previews,name.replaceAll('/','_'))
  if(existsSync(path+'.json'))continue
  const {w,h}=region(name)
  const rgb=sourceTile(root,source,name)
  const legacy=source==='lab17'
  const pipeline=()=>sharp(rgb,{raw:{width:w,height:h,channels:3}})
  const original=readFileSync(reference)
  const copy=await pipeline().webp({quality:legacy?81:78,effort:legacy?2:1}).toBuffer()
  assert.ok(copy.equals(original),'source does not reproduce '+name)
  const audit=async b=>auditPixels(rgb,await sharp(b).removeAlpha().raw().toBuffer(),w,h)
  const record={source,name,w,h,bytes,webp:hash(original),raw:hash(rgb),attempts:[],chosen:0}
  const initial=legacy?68:66
  const quality=[initial]
  let best=original.length*.94
  for(const q of quality){
    const encoded=await pipeline().avif({quality:q,effort:4,chromaSubsampling:'4:4:4'}).toBuffer()
    let pass=false
    if(encoded.length<=best){
      record.before??=await audit(original)
      const after=await audit(encoded)
      if(prefer(record.before,after)){
        best=encoded.length
        pass=true
        Object.assign(record,{after,chosen:q,next:best,avif:hash(encoded)})
        writeFileSync(path+'.avif',encoded)
      }
    }
    record.attempts.push([q,encoded.length,pass])
    if(q===initial){
      if(pass||encoded.length>bytes*.94)quality.push(initial-1)
      else if(encoded.length<bytes*.9)quality.push(initial+1)
    }
  }
  writeFileSync(path+'.tmp',JSON.stringify(record))
  renameSync(path+'.tmp',path+'.json')
  console.log(at,name,bytes,record.next??0,record.chosen)
}
