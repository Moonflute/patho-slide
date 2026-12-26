import {createRequire} from 'node:module'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {auditPixels,prefer} from './metrics.mjs'
import assert from 'node:assert/strict'
const sharp=createRequire(import.meta.url)('sharp')
assert.equal(sharp.versions.sharp,'0.35.6')
sharp.concurrency(1)
sharp.cache(false)
const hash=b=>createHash('sha256').update(b).digest('hex')
const root=resolve(process.argv[2]),tiles=resolve(process.argv[3]),output=resolve(process.argv[4])
const dir=join(output,'objects')
mkdirSync(dir,{recursive:true})
const tasks=[]
for(const [source,quality,effort,target] of [['lab17',88,2,75],['lab21',84,1,70]]){
  for(const key of readdirSync(join(root,source)).sort()){
    const path=join(root,source,key,'detail')
    if(!existsSync(path))continue
    for(const file of readdirSync(path).sort()){
      if(!file.endsWith('.rgb'))continue
      const [row,col,w,h]=file.split('.')[0].split('-').map(Number)
      const name=key+'/detail/'+row+'/'+col
      tasks.push({source,name,path:join(path,file),w,h,quality,effort,target})
    }
  }
}
const shards=+(process.env.SHARDS||1),shard=+(process.env.SHARD||0)
let i=0
for(const task of tasks){
  if((i++)%shards!==shard)continue
  const {source,name,path,w,h,quality,effort,target}=task
  const base=name.replaceAll('/','_')
  const marker=join(dir,base+'.json')
  if(existsSync(marker))continue
  const rgb=readFileSync(path)
  assert.equal(rgb.length,w*h*3)
  const pipe=sharp(rgb,{raw:{width:w,height:h,channels:3}})
  const original=await pipe.clone().webp({quality,effort}).toBuffer()
  const previous=join(tiles,name+'.webp')
  if(existsSync(previous))assert.equal(hash(original),hash(readFileSync(previous)),name)
  else assert.ok(existsSync(join(tiles,name+'.avif')),name)
  const record={name,source,w,h,raw:hash(rgb),webp:hash(original),bytes:original.length,chosen:0}
  const scores=async bytes=>auditPixels(rgb,await sharp(bytes).raw().toBuffer(),w,h)
  if(original.length>=24000){
    const encoded=await pipe.avif({quality:target,effort:4,chromaSubsampling:'4:4:4'}).toBuffer()
    record.next=encoded.length
    if(encoded.length<=original.length*.94){
      record.before=await scores(original)
      record.after=await scores(encoded)
      if(prefer(record.before,record.after)){
        record.chosen=target
        record.avif=hash(encoded)
        writeFileSync(join(dir,base+'.avif'),encoded)
      }
    }
  }
  writeFileSync(marker,JSON.stringify(record))
  console.log(i,name,record.bytes,record.next??0,record.chosen)
}
