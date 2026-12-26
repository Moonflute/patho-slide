// Rebuild with Node 24 and sharp 0.35.6. Source dimensions and checksums
// are checked before conversion. All three sections retain the full frame.
import {createRequire} from 'node:module'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
import {inflateSync} from 'node:zlib'
import {restoreGrid} from '../../src/human/predict.ts'
import {renderer,initialPose} from '../../src/barrier/raster.ts'
import {humanGrids} from '../../src/sections/grids.ts'
import {readings} from '../../src/sections/learning.ts'
const sharp=createRequire(import.meta.url)('sharp')
assert.equal(sharp.versions.sharp,'0.35.6')
const dir='public/specimens/tissue-'
const hash=data=>createHash('sha256').update(data).digest('hex')
const [root]=process.argv.slice(2)
const wasm=new WebAssembly.Module(read('src/barrier/surface.wasm'))
for(const [id,{dims:[x,y,z]}] of Object.entries(humanGrids)){
  const bytes=inflateSync(read(dir+id+'.vol'))
  const raw=Uint8Array.from(bytes).subarray(0,x*y*z)
  restoreGrid(raw,x,y,0,raw.length)
  const draw=renderer(new WebAssembly.Instance(wasm),id,raw)
  const width=544,height=400
  const {density,at,window:[black,white]}=readings[id]
  const buffer=draw({...initialPose(id),w:width,h:height,axis:2,slice:at[2],black,white,
    threshold:density,cut:false,block:false,trace:id==='acinus',reverse:false,fine:true})
  await sharp(Buffer.from(buffer,0,width*height*4),{raw:{width,height,channels:4}})
    .removeAlpha().webp({quality:88,effort:6}).toFile(dir+id+'.webp')
}
if(!root)process.exit(0)
const sizes={}
for(const [key,name,sha] of [
  ['he','HE','fb063fb347ed4fb55b201da9a72b9c008008c1ce3f5b6602b07f5e32e34d71c6'],
  ['insulin','Insulin','5c27d07731b5f8072de46f4b77a069e95213fd8d975a6361da4dfacffbb61f4b'],
  ['ki67','KI67','7bc5ff43762c2e80b7e76d9bd8df9f15d495f919e66437633490d80434776bbd']
]){
  const data=read(join(root,'core-'+name+'-1.tif'))
  assert.equal(hash(data),sha)
  const info=await sharp(data).resize({width:2688,height:2688,fit:'inside'})
    .webp({quality:89,effort:6,smartSubsample:true}).toFile(dir+key+'.webp')
  sizes[key]=[info.width,info.height,info.size]
}
write('src/sections/stainSizes.ts','// Width, height and WebP bytes from pictures.mjs.\nexport const sizes='+JSON.stringify(sizes,null,2)+' as const\n')
console.log(sizes)
