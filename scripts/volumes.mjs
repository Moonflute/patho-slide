// node scripts/volumes.mjs [GI-08 ...]   -- static GitHub Pages assets
import {deflateSync} from 'node:zlib'
import {writeFileSync} from 'node:fs'
import {prepareDissection} from '../src/tissueVolume.ts'
import {primary,patterns} from '../src/atlasCatalog.ts'
import {specimens} from '../src/anatomy.ts'
import {sampleVolume,bakedName} from '../src/volumeData.ts'

const requested=process.argv.slice(2)
const sources=[...Object.keys(patterns).flatMap(topic=>[false,true].map(altered=>({topic,altered}))),
  ...specimens.map(specimen=>({specimen}))]
for(const src of sources){
  if(requested.length&&!requested.includes(src.topic??src.specimen))continue
  const t=Date.now()
  const detail=!src.topic||primary.some(([id])=>id===src.topic)
  const {grid,rate}=sampleVolume(src,detail?(src.altered?36:44):src.altered?30:34)
  const visible=prepareDissection(src,{grid,rate})
  const mask=new Uint8Array(Math.ceil(grid.length/8))
  for(let k=0;k<grid.length;k++)if(visible[k])mask[k>>3]|=1<<(k&7)
  const bytes=Buffer.concat([Buffer.from([rate]),deflateSync(Buffer.concat([grid,mask]),{level:6})])
  writeFileSync('public/specimens/'+bakedName(src)+'.vol',bytes)
  console.log(bakedName(src),bytes.length,Date.now()-t)
}
