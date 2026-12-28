// Production stills and exact ID maps use the live sampler. Keep expensive
// AVIF encoding off the user's device. Worker threads bound peak memory.
import {availableParallelism} from 'node:os'
import {Worker,isMainThread,workerData} from 'node:worker_threads'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {pathToFileURL} from 'node:url'
import sharp from 'sharp'
import {regionMap} from './region-png.mjs'
import {commonMasks} from './release-index.mjs'
import {patterns,defaultAngle,primary} from '../src/atlasCatalog.ts'
import {section,W,specimens} from '../src/anatomy.ts'
import {prepareOrgan} from '../src/microanatomy.ts'
import {finishLayer,prepareLayer} from '../src/slide.ts'
import {inflateSync} from 'node:zlib'
import {unpackVolume,tissueRenderer} from '../src/tissueVolume.ts'
import {volumeName,initialCamera} from '../src/volumeView.ts'
import {make,poses,block} from '../src/cut/session.ts'
import {renderer} from '../src/blood/raster.ts'
import {families} from '../src/blood/directory.ts'
import {front} from '../src/blood/plane.ts'

function model(src){
  const packet=readFileSync('public/specimens/'+volumeName(src)+'.vol')
  return tissueRenderer(src,unpackVolume(src,packet[0],inflateSync(packet.subarray(1))))
}
function rgba(data,width,height=width){
  return sharp(data,{raw:{width,height,channels:4}})
}
export async function bakePosters(dir){
  const lib=new WebAssembly.Module(readFileSync('src/blood/cell.wasm'))
  for(const kind of families){
    const draw=renderer(new WebAssembly.Instance(lib),kind)
    const w=736
    const buffer=draw({w,h:w,cx:(w-1)*.5,cy:(w-1)*.5,scale:w*.437,matrix:front(),
      mask:15,cut:null,opacity:.105,fine:true,planeOnly:false})
    await rgba(new Uint8Array(buffer,0,w*w*4),w).resize(462).webp({quality:90})
      .toFile(dir+'/smear-'+kind+'.webp')
  }
  const base={mask:0,selected:null,stain:'H&E',fine:true}
  for(const [id,stem] of Object.entries(poses)){
    const {cut,camera}=make(id)
    const {pixels}=model(block(id,0))({...base,...cut,...camera,open:true,w:320,h:325})
    await rgba(pixels,320,325).webp({quality:82}).toFile(dir+'/'+stem+'-section.webp')
  }
  // Silhouettes changed in these sources. Generate from the uncompressed
  // grids before pack-release applies the distribution codec.
  for(const topic of ['BR-01','HPB-01','HEM-02'])for(const altered of [false,true]){
    const src={topic,altered}
    const {pixels}=model(src)({...base,...initialCamera(topic),angle:defaultAngle(topic),position:50,
      w:560,h:560,open:false})
    await rgba(pixels,560).webp({quality:90}).toFile(dir+'/'+volumeName(src)+'-3d.webp')
  }
}

// finishLayer only needs the RGBA buffer and dimensions, not the DOM.
globalThis.ImageData??=class{
  constructor(width,height){
    this.width=width;this.height=height
    this.data=new Uint8ClampedArray(width*height*4)
  }
}

export async function bakeColon(dir){
  for(const specimen of specimens)for(const angle of [0,45,90]){
    const {min,max}=section({angle,position:50})
    const w=640,h=Math.round(w*(max-min)/(2*W))
    const job=prepareLayer({specimen,w,h,angle,position:50,stain:'H&E',zoom:820/(2*W),u:0,v:0,focus:0})
    job.rows(0,h)
    const {image}=finishLayer(job.layer,0)
    await sharp(image.data,{raw:{width:w,height:h,channels:4}}).webp({quality:83,effort:3})
      .toFile(dir+'/'+specimen+'-cut'+angle+'.webp')
  }
}

export async function bakeSections(dir,topics=Object.keys(patterns)){
  mkdirSync(dir,{recursive:true})
  const n=Math.min(4,Math.max(1,availableParallelism()-1),topics.length)
  const start=Date.now()
  await Promise.all(Array.from({length:n},(_,slot)=>new Promise((resolve,reject)=>{
    const workerData={dir,topics:topics.filter((_,i)=>i%n===slot)}
    const worker=new Worker(new URL(import.meta.url),{workerData})
    worker.on('error',reject)
    worker.on('exit',code=>code?reject(new Error('Section worker '+code)):resolve())
  })))
  for(const topic of topics){
    if(commonMasks.includes(topic)){
      assert(readFileSync(dir+'/'+topic+'-ids.png').equals(readFileSync(dir+'/'+topic+'-alt-ids.png')),topic+' changed shared mask')
    }
  }
  console.log('Generated',topics.length*2,'matched tissue planes in',Math.round((Date.now()-start)/1000),'s')
}

if(!isMainThread){
  sharp.concurrency(1)
  sharp.cache(false)
  const {dir,topics}=workerData
  for(const [i,topic] of topics.entries()){
    if(!Object.hasOwn(patterns,topic))throw Error('Unknown tissue '+topic)
    for(const altered of [false,true]){
      const angle=defaultAngle(topic)
      const {min,max}=section({angle,position:50})
      const high=!altered&&primary.some(([id])=>id===topic)
      const w=high?1600:1440,h=Math.round(w*(max-min)/(2*W))
      const view={topic,altered,w,h,angle,position:50,stain:'H&E',zoom:820/(2*W),u:0,v:0,mask:0,focus:0}
      const job=prepareOrgan(view)
      job.rows(0,h)
      const {image,cells}=finishLayer(job.layer,0)
      const name=dir+'/'+topic+(altered?'-alt':'')
      const pixels=sharp(image.data,{raw:{width:w,height:h,channels:4}}).removeAlpha()
      await pixels.clone().avif({quality:high?73:68,effort:2,chromaSubsampling:'4:4:4'}).toFile(name+'-hd.avif')
      await pixels.resize(440).webp({quality:78,effort:3}).toFile(name+'.webp')
      writeFileSync(name+'-ids.png',regionMap(w,h,cells))
    }
    if(i%8===0)console.log('Baked',topic,i+1,'/',topics.length)
  }
}else if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  await bakeSections(process.argv[2]||'dist/specimens',process.argv.length>3?process.argv.slice(3):undefined)
}
