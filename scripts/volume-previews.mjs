// Render the exact home pose at sidebar resolution. Chromium only encodes
// the resulting RGBA frame; the model and shader are shared with the worker.
import {chromium} from 'playwright'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {defaultAngle,patterns,primary} from '../src/atlasCatalog.ts'
import {home,specimens} from '../src/anatomy.ts'
import {volumeName,initialCamera} from '../src/volumeView.ts'
import {bakedName,sampleRate,sampleVolume} from '../src/volumeData.ts'
import {unpackVolume,tissueRenderer} from '../src/tissueVolume.ts'

const requested=process.argv.slice(2)
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
try{
  const page=await browser.newPage()
  const ids=[...new Set([...primary.map(p=>p[0]),...Object.keys(patterns)])]
  const sources=[...specimens.map(specimen=>({specimen})),...ids.flatMap(topic=>[false,true].map(altered=>({topic,altered})))]
  for(const source of sources){
    const name=volumeName(source)
    if(requested.length&&!requested.includes(source.topic??source.specimen))continue
    const key=bakedName(source)
    let volume
    if(key){
      const asset=readFileSync('public/specimens/'+key+'.vol')
      volume=unpackVolume(source,asset[0],inflateSync(asset.subarray(1)))
    }else volume=sampleVolume(source,sampleRate(source))
    const size=key?560:416
    const camera=source.topic?initialCamera(source.topic):home
    const angle=source.topic?defaultAngle(source.topic):0
    const frame=tissueRenderer(source,volume)({...camera,angle,position:50,mask:0,selected:null,stain:'H&E',open:false,fine:true,w:size,h:size})
    const encoded=await page.evaluate(({raw,size})=>{
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=size
      const image=new ImageData(new Uint8ClampedArray(Uint8Array.from(atob(raw),c=>c.charCodeAt(0)).buffer),size,size)
      canvas.getContext('2d').putImageData(image,0,0)
      return canvas.toDataURL('image/webp',.92).split(',')[1]
    },{raw:Buffer.from(frame.pixels).toString('base64'),size})
    writeFileSync('public/specimens/'+name+'-3d.webp',Buffer.from(encoded,'base64'))
    console.log(name,encoded.length)
  }
}finally{await browser.close()}
