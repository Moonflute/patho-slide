// Node 24 + Python Pillow. Uses the same volume, pose, and renderer as the desk.
import {readFileSync as read} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {restoreGrid} from '../../src/human/predict.ts'
import {grids} from '../../src/barrier/volumes.ts'
import {renderer,initialPose} from '../../src/barrier/raster.ts'
import {lessons} from '../../src/barrier/study.ts'
const raw=inflateSync(read('public/specimens/barrier-wall.vol'))
const [x,y]=grids.wall.dims
restoreGrid(raw,x,y,0,raw.length)
const module=new WebAssembly.Module(read('src/barrier/surface.wasm'))
const draw=renderer(new WebAssembly.Instance(module),'wall',raw)
const w=544,h=400
const buffer=draw({...initialPose('wall'),w,h,axis:2,slice:66,black:18,white:161,threshold:lessons.wall.density,
  cut:false,block:false,reverse:false,fine:true})
process.stdout.write(Buffer.from(buffer,0,w*h*4))
