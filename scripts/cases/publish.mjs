// Re-extract reviewed, openly licensed, fixed fields. Not part of a website build.
// Requires Node 24, Poppler pdfimages, and sharp 0.35.6.
import {createRequire} from 'node:module'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {existsSync,mkdirSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'

const sharp=createRequire(import.meta.url)('sharp')
sharp.concurrency(1)
sharp.cache(false)
const root=resolve(fileURLToPath(new URL('../../',import.meta.url)))
const input=resolve(process.argv[2]||'')
const out=resolve(process.env.FIELDS_ROOT||join(root,'public/specimens/cases'))
if(!process.argv[2]||input===root||input.startsWith(root+'/'))throw Error('Supply the external cache directory first')
const record=process.argv.includes('--record')
const path=name=>new URL('./'+name+'.json',import.meta.url)
const read=name=>JSON.parse(readFileSync(path(name)))
const sources=read('sources'),panels=read('panels')
const lossless=new Set(read('lossless'))
for(const id of lossless)assert.ok(Object.hasOwn(panels,id),id)
const getHash=b=>createHash('sha256').update(b).digest('hex')
const originalURL=r=>'https://pmc-oa-opendata.s3.amazonaws.com/PMC'+r.paper+'.1/'+r.file
mkdirSync(input,{recursive:true})
mkdirSync(out,{recursive:true})
const files=new Set(),pages=new Set()
async function restore(r){
  const file=join(input,r.file)
  if(!files.has(file)){
    if(!existsSync(file)&&process.argv.includes('--fetch')){
      execFileSync('curl',['--fail','--location','--proto','=https','--max-filesize','70000000','--max-time','120',originalURL(r),'-o',file+'.pending'])
      assert.equal(getHash(readFileSync(file+'.pending')),r.sha256,r.file)
      renameSync(file+'.pending',file)
    }
    assert.equal(getHash(readFileSync(file)),r.sha256,r.file)
    files.add(file)
  }
  if(!r.page)return sharp(file)
  // CMYK PDFs must go through Poppler's RGB conversion. Using a raw
  // embedded JPEG from these files can show markedly different stains.
  const prefix=join(input,'figure-'+r.paper+'-'+r.page)
  if(!pages.has(prefix)){
    const p=String(r.page)
    execFileSync('pdfimages',['-f',p,'-l',p,...(r.rgb?[]:['-j']),'-png',file,prefix])
    pages.add(prefix)
  }
  const parts=r.images.map((index,i)=>{
    const part=prefix+'-'+String(index).padStart(3,'0')
    for(const ext of ['.png','.jpg']){
      if(!existsSync(part+ext))continue
      const bytes=readFileSync(part+ext)
      if(getHash(bytes)===r.imagesSHA256[i])return bytes
    }
    throw Error('Extraction differs for '+part)
  })
  if(r.render){
    // Original text or arrows may be separate PDF vectors. Render those
    // fields at the source sampling rate, then use page crop coordinates.
    const [dpi,x,y,w,h]=r.render
    const args=['-f',r.page,'-l',r.page,'-r',dpi,'-x',x,'-y',y,'-W',w,'-H',h].map(String)
    const dst=prefix+'-vector-'+r.images[0]
    execFileSync('pdftoppm',[...args,'-singlefile','-png',file,dst])
    return sharp(dst+'.png')
  }
  if(parts.length===1)return sharp(parts[0])
  // One original Pyo figure spans two contiguous PDF image streams.
  assert.equal(r.paper,'11434461')
  const a=await sharp(parts[0]).metadata()
  const b=await sharp(parts[1]).metadata()
  assert.equal(a.width,b.width)
  return sharp(Buffer.concat(await Promise.all(parts.map(p=>sharp(p).removeAlpha().raw().toBuffer()))),{raw:{width:a.width,height:a.height+b.height,channels:3}})
}
const generated={}
let total=0
for(const [source,ref] of Object.entries(sources)){
  const photo=await restore(ref)
  const {width,height}=await photo.metadata()
  for(const [id,[key,,region]] of Object.entries(panels)){
    if(source!==key)continue
    const [left,top,right,bottom]=region??[0,0,width,height]
    assert.ok(left>=0&&top>=0&&right<=width&&bottom<=height&&right>left&&bottom>top,id)
    const w=right-left,h=bottom-top
    const item=photo.clone().extract({left,top,width:w,height:h})
    // No enhancement. Retain native pixel dimensions. Preserve a journal's
    // WebP unchanged when there is no crop and no embedded metadata.
    const direct=!region&&ref.file.endsWith('.webp')
    // Protect small probe dots and the published signal plots. Lossless
    // refers to this export from the decoded article, including its RGB conversion.
    const preserve=lossless.has(id)
    const data=direct?readFileSync(join(input,ref.file)):await item.clone().webp(preserve
      ?{lossless:true,effort:6}:{quality:89,effort:6,smartSubsample:true}).toBuffer()
    if(preserve)assert.equal(getHash(await sharp(data).raw().toBuffer()),getHash(await item.toColourspace('srgb').raw().toBuffer()),id)
    const meta=await sharp(data).metadata()
    assert.equal(meta.width,w)
    assert.equal(meta.height,h)
    assert.ok(!meta.exif&&!meta.icc&&!meta.xmp&&!meta.iptc&&!meta.orientation&&!meta.hasAlpha,id)
    generated[id]=[w,h,data.length,getHash(data)]
    total+=data.length
    if(record)writeFileSync(join(out,id+'.webp'),data)
    else assert.equal(getHash(readFileSync(join(out,id+'.webp'))),getHash(data),id)
  }
}
assert.equal(Object.keys(generated).length,Object.keys(panels).length)
if(record)writeFileSync(path('assets'),JSON.stringify(generated,null,2)+'\n')
else assert.deepEqual(generated,read('assets'))
console.log(Object.keys(generated).length,'panels in',total,'bytes')
