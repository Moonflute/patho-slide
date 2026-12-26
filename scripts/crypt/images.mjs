// npm install --prefix /tmp/crypt sharp@0.35.6
// NODE_PATH=/tmp/crypt/node_modules node scripts/crypt/images.mjs <scratch> <output>
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
const sharp=createRequire(import.meta.url)('sharp')
assert.equal(sharp.versions.sharp,'0.35.6')
sharp.concurrency(1)
const [, , dir,out]=process.argv
assert(dir&&out)
mkdirSync(out,{recursive:true})
const read=file=>JSON.parse(readFileSync(new URL(file,import.meta.url)))
const q=quality=>({quality,smartSubsample:true,effort:5})
const write=async(img,name,quality=93)=>{
  const {width,height,size}=await img.webp(q(quality)).toFile(join(out,name+'.webp'))
  console.log(name,width,height,size)
}
for(const [key,[,page,left,top,x,y]] of Object.entries(read('fields.json'))){
  await write(sharp(join(dir,'page'+page+'.png')).extract({left,top,width:x-left,height:y-top}),key)
}
for(const {id,crop:[,,w,h]} of read('source.json').views){
  // One preview sheet retains every other angle at half linear resolution.
  // A full-size decode for the current view needs only eight more images.
  const small=[]
  for(let sheet=0;sheet<12;sheet++){
    const path=join(dir,id+'-'+sheet+'.png')
    const {width,height}=await sharp(path).metadata()
    assert.equal(width,4*w)
    assert.equal(height,2*h)
    if(!sheet)await write(sharp(path).extract({left:0,top:0,width:w,height:h})
      .resize(144,156,{fit:'contain',background:'#000'}),id+'-thumb',86)
    const half=await sharp(path).resize(width/2,height/2).removeAlpha().raw().toBuffer()
    for(let j=0;j<4;j++){
      const n=sheet*4+j
      small.push({
        input:await sharp(half,{raw:{width:width/2,height:height/2,channels:3}})
          .extract({left:j%2*w,top:Math.floor(j/2)*h/2,width:w/2,height:h/2}).raw().toBuffer(),
        raw:{width:w/2,height:h/2,channels:3},left:n%8*w/2,top:Math.floor(n/8)*h/2
      })
    }
    await write(sharp(path),id+'-'+sheet,90)
  }
  await write(sharp({create:{width:4*w,height:3*h,channels:3,background:'#000'}}).composite(small),id+'-preview',78)
}
