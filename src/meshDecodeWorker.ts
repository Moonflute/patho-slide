import {unpackMesh} from './meshData'
self.onmessage=async({data:url}:MessageEvent<string>)=>{
  try{
    const r=await fetch(url)
    if(!r.ok||!r.body)throw new Error('Mesh '+r.status)
    const deflated=r.body.pipeThrough(new DecompressionStream('deflate'))
    const mesh=unpackMesh(await new Response(deflated).arrayBuffer())
    self.postMessage({key:url,mesh},{transfer:[mesh.vertices.buffer]})
  }catch{
    self.postMessage({key:url})
  }
}
