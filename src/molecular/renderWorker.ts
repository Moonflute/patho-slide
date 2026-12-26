import {assemble,materials,type Assemblage,type OutlineTable} from './assembly'
import {raster} from './raster'
import {accelerated} from './wasm'
import binary from './spheres.wasm?url&inline'
import type {Shapes} from './model'
import type {Window3D} from './camera'

let layers:Shapes[]=[]
const pool:Shapes={balls:[],rods:[]}
let library:ReturnType<typeof materials>|undefined
function init(){
  try{
    const bytes=Uint8Array.from(atob(binary.split(',')[1]),c=>c.charCodeAt(0))
    return accelerated(new WebAssembly.Module(bytes))
  }catch{
    // Use the identical TypeScript pipeline when WebAssembly is unavailable.
    return undefined
  }
}
const native=init()
const render=native?[native,native]:[raster(),raster()]
export type Request={layers?:Shapes[];windows:Window3D[];fine:boolean;buffers:ArrayBuffer[]}
self.onmessage=({data}:MessageEvent<Request|{components:OutlineTable}>)=>{
  if('components' in data){library=materials(data.components);return}
  if(data.layers){
    const deck=library
    layers=deck?data.layers.map(row=>assemble(row as Assemblage,deck,pool)):data.layers
  }
  const pixels=data.windows.map((cam,i)=>render[i](layers[i],cam,data.fine,data.buffers[i]))
  self.postMessage({pixels,kernel:native?'wasm':'js'},{transfer:pixels})
}
