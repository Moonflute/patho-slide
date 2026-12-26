// Initial views of our teaching models, including a static fallback. Node 22+
// and ImageMagick's convert command with WebP support. No photograph is encoded.
import {readFileSync,mkdtempSync,writeFileSync,unlinkSync,rmdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import {renderer} from '../../src/blood/raster.ts'
import {families} from '../../src/blood/directory.ts'
import {front} from '../../src/blood/plane.ts'
const module=new WebAssembly.Module(readFileSync('src/blood/cell.wasm'))
for(const kind of families){
  const draw=renderer(new WebAssembly.Instance(module),kind)
  const w=736
  const bytes=draw({w,h:w,cx:(w-1)*.5,cy:(w-1)*.5,scale:w*.437,matrix:front(),
    mask:15,cut:null,opacity:.105,fine:true,planeOnly:false})
  const rgba=new Uint8Array(bytes,0,w*w*4)
  const dir=mkdtempSync(tmpdir()+'/smear-'),file=dir+'/preview.rgba'
  writeFileSync(file,rgba)
  try{
    execFileSync('convert',['-size',w+'x'+w,'-depth','8',file,'-resize','462x462','-quality','90',
      'public/specimens/smear-'+kind+'.webp'])
  }finally{unlinkSync(file);rmdirSync(dir)}
}
