// Navigation artwork only. Source measurements always use the original
// annotated JPEG fields or the coordinates, never these small pictures.
import assert from 'node:assert/strict'
import {inflateSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {bloodTerms,keys} from '../src/marrow/dictionary.ts'
import {defaults,exemplars,frame} from '../src/marrow/catalog.ts'
import {labels} from '../src/marrow/fields.ts'
import {center,dims} from '../src/marrow/optics.ts'
import {pockets,palette} from '../src/molecular/pockets.ts'
import {unpackMesh} from '../src/meshData.ts'
import {prepare} from '../src/sculptSoftware.ts'
import {camera,pigment} from '../src/sculptPose.ts'
import {materials} from '../src/materials.ts'
const dir='public/specimens/'
const sharp=createRequire(import.meta.url)('sharp')
sharp.cache(false)
let count=0,total=0
async function write(input,name){
  const {size}=await input.resize(96,96).webp({quality:80,effort:6}).toFile(dir+name+'.webp')
  count++;total+=size
}

// Use the exact same lecturer-selected exemplar as the atlas. A broader
// crop of the first reference field accompanies each disease entry.
for(const {id} of bloodTerms){
  if(id.startsWith('pbc-'))continue
  const group=keys.indexOf(id)
  const at=group===-1?exemplars.get(labels.indexOf(id)):defaults.find(s=>s.field.group===group)
  assert.ok(at,id)
  const {field,box}=at
  const {width,height}=dims(field),c=center(at)
  const side=Math.min(width,height,Math.round(Math.max(box[2],box[3])*(group===-1?1.52:2.86)))
  const left=Math.max(0,Math.min(width-side,Math.round(c.x-side/2)))
  const top=Math.max(0,Math.min(height-side,Math.round(c.y-side/2)))
  const planes=[]
  for(let i=0;i<field.cols*field.rows;i++){
    planes.push({input:'public/'+frame(field,i).slice(2),left:i%field.cols*1024,top:Math.floor(i/field.cols)*1024})
  }
  const img=await sharp({create:{width,height,channels:3,background:'#fff'}})
    .composite(planes).removeAlpha().raw().toBuffer({resolveWithObject:true})
  const input=sharp(img.data,{raw:img.info}).extract({left,top,width:side,height:side})
  await write(input,'bm-guide-'+id)
}
console.log('Marrow',count,total)
const colors=pigment(palette)
for(const [code,{view,extent}] of Object.entries(pockets)){
  const id='pdb-'+code
  const mesh=unpackMesh(Uint8Array.from(inflateSync(readFileSync(dir+id+'-sculpt.vol'))).buffer)
  const draw=prepare({mesh,palette:colors,finishes:materials(id,palette.length),fine:true})
  const [yaw,pitch,zoom]=view
  const scale=extent?Math.min(.91/extent[0],.926/extent[1]):.91*zoom
  const side=416
  const {pixels,ids}=draw({width:side,height:side,matrix:camera({yaw,pitch}),transform:[scale,scale,0,0],
    motion:false,fine:true,group:0,cut:null,axis:2,separation:0,pxPerUnit:scale*side/2,serial:1,pose:code})
  assert.ok(ids.some(x=>x>0),code)
  const input=sharp(pixels,{raw:{width:side,height:side,channels:4}}).flatten({background:'#303846'})
  await write(input,id)
}
console.log('Marrow and molecular',count,total)
