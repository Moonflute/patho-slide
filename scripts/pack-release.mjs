// Vite copies the full archival set into dist. Reduce that copy only.
// Retain each clinical image, every pyramid level and all original sources.
import {readFileSync,writeFileSync,unlinkSync,readdirSync,statSync} from 'node:fs'
import {deflateSync,inflateSync} from 'node:zlib'
import {strict as assert} from 'node:assert'
import {choices,studies} from '../src/foundations.ts'
import {field} from '../src/studyFormats.ts'
import {patterns} from '../src/atlasCatalog.ts'
import {dimensions} from '../src/volumeData.ts'
import {volumeOrders} from '../src/tissueVolume.ts'
import {packGrid,readGrid} from '../src/voxelCodec.ts'
import {commonMasks} from './release-index.mjs'
import {bakeSections,bakeColon,bakePosters} from './section-cache.mjs'
import sharp from 'sharp'

const path='dist/specimens/'
// The first field, the projected cut and the selection map are exported
// together. No separate images need to be downloaded for individual cells.
await bakeSections(path)
await bakeColon(path)
await bakePosters(path)
const fields=Object.keys(studies).flatMap(id=>choices(id).map((_,i)=>field(id,i)))
let removed=0
async function previewOf(name){
  assert.match(name,/^\.\/specimens\/field-[A-Z]+-\d{2}-\d\.(avif|webp)$/)
  const preview='dist/'+name.replace('/field-','/thumb-').replace('.avif','.webp')
  const {size}=await sharp('dist/'+name).resize(384,288).webp({quality:68,effort:3}).toFile(preview)
  removed+=statSync('dist/'+name).size-size
  unlinkSync('dist/'+name)
}
// Limit simultaneous AVIF decodes on runners with little memory.
sharp.concurrency(1)
for(let i=0;i<fields.length;i+=3)await Promise.all(fields.slice(i,i+3).map(previewOf))
for(const id of commonMasks){
  const file=path+id+'-alt-ids.png'
  assert(readFileSync(file).equals(readFileSync(path+id+'-ids.png')))
  removed+=statSync(file).size
  unlinkSync(file)
}
console.log('Reconstructed plates',fields.length,'shared maps',commonMasks.length,'saved',removed,'bytes')

let count=0,saved=0
for(const id of Object.keys(patterns).flatMap(id=>[id,id+'-alt'])){
  const file=path+id+'.vol'
  const input=readFileSync(file)
  // Leave complex, time-sensitive volumes on the native DEFLATE fast path.
  if(input.length>230000||!(input[0]&128))continue
  const bytes=inflateSync(input.subarray(1))
  const [x,y]=volumeOrders[bytes[512]],n=dimensions(input[0]&127)
  const row=n[x],plane=row*n[y]
  const grid=bytes.subarray(513)
  const packed=packGrid(grid,row,plane)
  const body=deflateSync(Buffer.concat([bytes.subarray(0,513),packed]),{level:1})
  if(body.length+2>input.length*.9)continue
  const result=Buffer.concat([Buffer.from([0,input[0]]),body])
  const check=inflateSync(result.subarray(2))
  const restored=Buffer.alloc(n[0]*n[1]*n[2]+513)
  restored.set(check.subarray(0,513))
  readGrid(check.subarray(513),restored.subarray(513),row,plane)
  assert(restored.equals(bytes),id+' volume mismatch')
  writeFileSync(file,result)
  count++
  saved+=input.length-result.length
}
const size=readdirSync('dist',{recursive:true,withFileTypes:true}).reduce((n,e)=>n+(e.isFile()?statSync(e.parentPath+'/'+e.name).size:0),0)
console.log('Lossless volumes',count,'saved',saved,'bytes. Total',size,'bytes')
assert(size<950000000,'Check Pages size and reserve headroom for the archive')
