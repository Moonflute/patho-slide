// Offline build. Same NCI IDC slide tiles used in the microscope. Centre
// each square on landmark 1 and match the field widths for the colon pair.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {scans} from '../src/wsi.ts'
import {tileFile} from '../src/tileFile.ts'
const sharp=createRequire(import.meta.url)('sharp')
async function crop(key,um){
  const {points,mpp,maxLevel,width,height}=scans[key]
  const [x,y]=points[0],side=Math.round(um/mpp)
  const left=Math.round(x-side/2),top=Math.round(y-side/2)
  assert.ok(left>=0&&top>=0&&left+side<=width&&top+side<=height)
  const planes=[]
  let area=0
  for(let row=Math.floor(top/512);row*512<top+side;row++){
    for(let col=Math.floor(left/512);col*512<left+side;col++){
      const x1=col*512,y1=row*512,x2=Math.max(x1,left),y2=Math.max(y1,top)
      const w=Math.min(x1+512,left+side)-x2,h=Math.min(y1+512,top+side)-y2
      const file='public/wsi/'+key+'/'+tileFile(key,maxLevel+'/'+row+'/'+col)
      const {data,info}=await sharp(file).extract({left:x2-x1,top:y2-y1,width:w,height:h}).raw().toBuffer({resolveWithObject:true})
      assert.equal(info.channels,3)
      planes.push({input:data,raw:{width:w,height:h,channels:3},left:x2-left,top:y2-top})
      area+=w*h
    }
  }
  assert.equal(area,side*side)
  const image=await sharp({create:{width:side,height:side,channels:3,background:'#fff'}})
    .composite(planes).removeAlpha().png().toBuffer()
  return sharp(image)
}
for(const [key,um] of [['kidney',560],['mucosa',640],['adenoma',640]]){
  const result=await (await crop(key,um)).resize(256,256).webp({quality:84,effort:6})
    .toFile('public/specimens/home-'+key+'.webp')
  console.log(key,um,result.size)
}
// The two comparison halves stay separate for source attribution. Use
// landmark 1 from the same reference slide and lesion as the 800 µm view.
let total=0
for(const key of Object.keys(scans)){
  const result=await (await crop(key,800)).resize(96,96).webp({quality:76,effort:6})
    .toFile('public/specimens/slide-'+key+'.webp')
  total+=result.size
}
console.log('WSI navigation covers',Object.keys(scans).length,total)
