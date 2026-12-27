import {InstancedMesh,Matrix3,Matrix4,Mesh,Vector3,WebGLRenderer,
  type Object3D,type OrthographicCamera,type Plane,type Scene} from 'three'
import {rasterizer,stride,type Frame,type Surface} from './cellRaster'

type Section={plane:Plane;tile:Mesh}
type Renderer={
  replace:(roots:Object3D[])=>void
  render:(scene:Scene,camera:OrthographicCamera,ratio:number,cut?:Section)=>void
  dispose:()=>void
}

// A WebGL canvas cannot become a 2D canvas after a context loss. In that case
// the view remounts just the canvas and retains the camera and specimen state.
export function cellRenderer(el:HTMLCanvasElement,software:boolean,restart:()=>void):Renderer|undefined{
  if(software)return canvasRenderer(el)
  let gpu:WebGLRenderer
  try{
    const gl=el.getContext('webgl2',{alpha:true,antialias:true})
    if(!gl)return canvasRenderer(el)
    gpu=new WebGLRenderer({canvas:el,context:gl,alpha:true,antialias:true})
  }catch{
    restart()
    return
  }
  el.dataset.backend='webgl2'
  gpu.localClippingEnabled=true
  const lost=(event:Event)=>{event.preventDefault();restart()}
  el.addEventListener('webglcontextlost',lost)
  gpu.debug.onShaderError=restart
  return {
    replace(){},
    render(scene,camera,ratio){
      const w=Math.round(el.clientWidth*ratio),h=Math.round(el.clientHeight*ratio)
      try{
        if(el.width!==w||el.height!==h)gpu.setSize(w,h,false)
        gpu.render(scene,camera)
        el.dataset.quality='fine'
      }catch{restart()}
    },
    dispose(){
      el.removeEventListener('webglcontextlost',lost)
      gpu.dispose()
    }
  }
}

type Draw={object:Mesh;instance?:Matrix4;center:Vector3}
type Picture={frame:Frame;revision:number;outline?:Vector3[];preview:boolean}
function canvasRenderer(el:HTMLCanvasElement):Renderer{
  const ctx=el.getContext('2d')!
  let worker:Worker|undefined,local:ReturnType<typeof rasterizer>|undefined
  let surfaces:Surface[]=[],draws:Draw[]=[]
  let revision=0,sent=-1,scheduled=0,settle=0,lastTime=-Infinity
  let busy:Picture|undefined,pending:Picture|undefined,disposed=false
  const model=new Matrix4(),view=new Matrix4(),project=new Matrix4(),normal=new Matrix3()
  const clip=new Vector3(),point=new Vector3()
  // Keep one in-flight frame and one latest pose. The worker owns a copy of
  // the static arrays. Three.js keeps the originals for picking and 2D cuts.
  function send(){
    scheduled=0
    if(!pending||busy||disposed)return
    busy=pending;pending=undefined
    const request={frame:busy.frame,surfaces:sent===revision?undefined:surfaces}
    sent=revision
    if(worker){
      try{worker.postMessage(request)}
      catch{useLocal()}
    }else complete(local!(request))
  }
  function queue(){
    if(!busy&&!scheduled&&!disposed)scheduled=requestAnimationFrame(send)
  }
  function useLocal(){
    if(disposed)return
    worker?.terminate()
    worker=undefined
    el.dataset.backend='canvas'
    local=rasterizer()
    sent=-1
    pending??=busy
    busy=undefined
    if(pending)queue()
  }
  function complete(pixels:Uint8ClampedArray<ArrayBuffer>){
    const current=busy
    if(!current||disposed)return
    busy=undefined
    if(current.revision===revision){
      const {width,height}=current.frame
      if(el.width!==width)el.width=width
      if(el.height!==height)el.height=height
      ctx.putImageData(new ImageData(pixels,width,height),0,0)
      if(current.outline){
        ctx.beginPath()
        for(const {x,y} of current.outline)ctx.lineTo((x+1)*width/2,(1-y)*height/2)
        ctx.closePath()
        ctx.fillStyle='rgba(33,188,168,.12)';ctx.fill()
        ctx.strokeStyle='#29b6a4';ctx.lineWidth=Math.max(1,width/el.clientWidth);ctx.stroke()
      }
      el.dataset.quality=current.preview||pending?'preview':'fine'
    }
    if(pending)queue()
  }
  try{
    worker=new Worker(new URL('./cellRasterWorker.ts',import.meta.url),{type:'module'})
    worker.onmessage=({data})=>complete(data)
    worker.onerror=e=>{e.preventDefault();useLocal()}
    worker.onmessageerror=useLocal
    el.dataset.backend='canvas-worker'
  }catch{useLocal()}
  function replace(roots:Object3D[]){
    revision++
    surfaces=[];draws=[]
    pending=undefined
    clearTimeout(settle)
    for(const root of roots)root.traverse(o=>{
      if(!(o instanceof Mesh))return
      const {geometry:g,material:mat}=o
      if(!g.boundingSphere)g.computeBoundingSphere()
      const surface:Surface={
        positions:g.attributes.position.array,normals:g.attributes.normal.array,indices:g.index!.array,
        color:mat.color.getHex(),opacity:mat.opacity,flat:!!mat.isMeshBasicMaterial,
        membrane:!!mat.userData.membrane
      }
      if(o instanceof InstancedMesh){
        for(let i=0;i<o.count;i++){
          const instance=new Matrix4()
          o.getMatrixAt(i,instance)
          draws.push({object:o,instance,center:g.boundingSphere!.center})
          surfaces.push(surface)
        }
      }else{
        draws.push({object:o,center:g.boundingSphere!.center})
        surfaces.push(surface)
      }
    })
  }
  function render(scene:Scene,camera:OrthographicCamera,ratio:number,cut?:Section){
    scene.updateMatrixWorld()
    camera.updateMatrixWorld()
    const w=el.clientWidth,h=el.clientHeight
    if(!w||!h)return
    const now=performance.now(),preview=now-lastTime<85
    lastTime=now
    const matrices=new Float32Array(draws.length*stride)
    const order=new Uint32Array(draws.length),depths=new Float32Array(draws.length)
    let opaque=0,alpha=order.length
    for(let i=0;i<draws.length;i++){
      const {object,instance,center}=draws[i]
      model.copy(object.matrixWorld)
      if(instance)model.multiply(instance)
      view.multiplyMatrices(camera.matrixWorldInverse,model)
      project.multiplyMatrices(camera.projectionMatrix,view)
      const offset=i*stride
      project.toArray(matrices,offset)
      normal.getNormalMatrix(view).toArray(matrices,offset+16)
      if(cut){
        const {plane}=cut
        clip.copy(plane.normal).applyMatrix3(normal.setFromMatrix4(model).transpose())
        clip.toArray(matrices,offset+25)
        matrices[offset+28]=plane.distanceToPoint(point.setFromMatrixPosition(model))
      }else matrices[offset+28]=1
      if(surfaces[i].opacity===1)order[opaque++]=i
      else{
        depths[i]=point.copy(center).applyMatrix4(view).z
        order[--alpha]=i
      }
    }
    order.subarray(opaque).sort((a,b)=>depths[a]-depths[b])
    const outline=cut&&[0,1,3,2].map(i=>new Vector3()
      .fromBufferAttribute(cut.tile.geometry.attributes.position,i)
      .applyMatrix4(cut.tile.matrixWorld).project(camera))
    function paint(draft:boolean){
      const cap=draft?155000:930000
      const d=Math.min(draft?1:Math.max(1.35,ratio),Math.sqrt(cap/(w*h)),1600/w,1600/h)
      const width=Math.max(1,Math.round(w*d)),height=Math.max(1,Math.round(h*d))
      pending={frame:{width,height,matrices,order},revision,outline,preview:draft}
      el.dataset.quality='preview'
      queue()
    }
    clearTimeout(settle)
    paint(preview)
    if(preview)settle=window.setTimeout(()=>paint(false),110)
  }
  return {replace,render,dispose(){
    disposed=true
    cancelAnimationFrame(scheduled)
    clearTimeout(settle)
    worker?.terminate()
  }}
}
