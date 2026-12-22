import {useLayoutEffect,useMemo,useRef,useState} from 'react'
import {BoxGeometry,BufferGeometry,Color,CylinderGeometry,DirectionalLight,DoubleSide,HemisphereLight,
  LatheGeometry,Mesh,MeshStandardMaterial,OrthographicCamera,Plane,PlaneGeometry,Scene,SphereGeometry,
  Vector2,Vector3,WebGLRenderer,Box3,EdgesGeometry,LineSegments,LineBasicMaterial} from 'three'
import {clamp} from './anatomy'
import {choices,type StudyID} from './foundations'
import {practical,type Body} from './practical'
import {PhotoField} from './PhotoField'

const egg=new SphereGeometry(1,18,12)
const block=new BoxGeometry(2,2,2)
const cylinder=new CylinderGeometry(1,1,2,20)
const disc=new LatheGeometry([0,.4,.72,.92,1,.92,.72,.4,0].map((r,j)=>new Vector2(r,[-.4,-.58,-1,-.8,0,.8,1,.58,.4][j])),24)
const shapes={egg,box:block,tube:cylinder,disc}
type Solid={geometry:BufferGeometry;body:Body}
function solids(parts:Body[],isolate:boolean,index:number){
  const selected=parts.some(b=>b.group===index)
  const items=parts.filter(part=>!isolate||part.group===index).map(body=>{
    const geometry=shapes[body.shape].clone()
    geometry.scale(...body.r).rotateZ(body.tilt).translate(...body.p)
    const dim=!isolate&&body.group>=0&&body.group!==index&&selected
    return {geometry,body:dim?{...body,alpha:body.alpha*.32}:body}
  })
  if(isolate){
    const bounds=new Box3()
    for(const {geometry} of items){
      geometry.computeBoundingBox()
      bounds.union(geometry.boundingBox!)
    }
    const center=bounds.getCenter(new Vector3()),s=2.38/Math.max(...bounds.getSize(new Vector3()).toArray())
    for(const {geometry} of items)geometry.translate(-center.x,-center.y,-center.z).scale(s,s,s)
  }
  return items
}

// Each intersected triangle contributes one segment. Join their shared
// endpoints into closed loops, including separate islands of a curved disc.
function trace(items:Solid[],angle:number,depth:number){
  const el=document.createElement('canvas')
  el.width=el.height=1060
  const c=el.getContext('2d')!
  c.fillStyle='#fffaf6';c.fillRect(0,0,1060,1060)
  c.translate(530,530);c.scale(293,293)
  const cs=Math.cos(angle),sn=Math.sin(angle)
  const start=new Vector3(),end=new Vector3()
  for(const {geometry,body} of items){
    const triangles=geometry.index!,pos=geometry.attributes.position
    const lines=new Map<string,string[]>(),points=new Map<string,[number,number]>()
    function add(a:string,b:string){
      if(!lines.has(a))lines.set(a,[])
      lines.get(a)!.push(b)
    }
    const distance=(p:Vector3)=>p.y*cs+p.z*sn-depth
    for(let i=0;i<triangles.count;i+=3){
      let first=''
      for(let j=0;j<3;j++){
        start.fromBufferAttribute(pos,triangles.getX(i+j))
        end.fromBufferAttribute(pos,triangles.getX(i+(j+1)%3))
        const a=distance(start),b=distance(end)
        if((a>0)===(b>0))continue
        start.lerp(end,a/(a-b))
        const x=start.x,y=start.z*cs-start.y*sn
        const key=Math.round(x*100000)+'/'+Math.round(y*100000)
        points.set(key,[x,y])
        if(!first)first=key
        else if(first!==key){add(first,key);add(key,first)}
      }
    }
    if(!lines.size)continue
    c.beginPath()
    for(const [origin,neighbors] of lines){
      if(!neighbors.length)continue
      c.moveTo(...points.get(origin)!)
      let current=origin
      while(lines.get(current)?.length){
        const next=lines.get(current)!.pop()!
        const result=lines.get(next)!
        result.splice(result.indexOf(current),1)
        c.lineTo(...points.get(next)!)
        current=next
      }
      c.closePath()
    }
    c.fillStyle=body.color;c.globalAlpha=body.alpha<.3?.19:Math.max(.57,body.alpha)
    c.fill('evenodd')
    c.strokeStyle=body.color;c.lineWidth=.008;c.globalAlpha=.91;c.stroke()
  }
  return el
}

type Camera={x:number;y:number;zoom:number}
const initial={x:.43,y:-.52,zoom:1}
function Volume({items,angle,depth,open,camera,move}:{items:Solid[];angle:number;depth:number;open:boolean;camera:Camera;move:(v:Camera)=>void}){
  const ref=useRef<HTMLCanvasElement>(null)
  const paint=useRef<()=>void>(()=>{})
  const settings=useRef({angle,depth,open,camera})
  const [failed,fail]=useState(false)
  const pointers=useRef(new Map<number,Vector2>())
  useLayoutEffect(()=>{
    const el=ref.current!
    const gl=el.getContext('webgl2',{antialias:true,alpha:true})
    if(!gl){fail(true);return}
    const renderer=new WebGLRenderer({canvas:el,context:gl,alpha:true,antialias:true})
    renderer.localClippingEnabled=true
    const scene=new Scene(),cam=new OrthographicCamera(-2,2,2,-2,.1,50)
    const light=new DirectionalLight('#fff7ee',2.12)
    light.position.set(3,5,6)
    scene.add(new HemisphereLight(0xfffafd,0xe0d7ff,1.86),light)
    const plane=new Plane()
    const tile=new Mesh(new PlaneGeometry(3.45,3.45),new MeshStandardMaterial({color:'#21bca8',side:DoubleSide,transparent:true,opacity:.12,depthWrite:false}))
    const border=new LineSegments(new EdgesGeometry(tile.geometry),new LineBasicMaterial({color:'#008978'}))
    scene.add(tile,border)
    const materials=new Map<string,MeshStandardMaterial>()
    let meshes:Mesh[]=[]
    function render(){
      const {angle,depth,open,camera}=settings.current
      const w=el.clientWidth,h=el.clientHeight
      if(!w||!h)return
      const d=Math.min(devicePixelRatio,1.5,1200/w,1250/h)
      if(el.width!==Math.round(w*d)||el.height!==Math.round(h*d))renderer.setSize(Math.round(w*d),Math.round(h*d),false)
      const scale=1.94/Math.min(w,h)/camera.zoom
      cam.left=-w*scale;cam.right=w*scale;cam.top=h*scale;cam.bottom=-h*scale
      const {x,y}=camera
      cam.position.set(8*Math.sin(y)*Math.cos(x),8*Math.sin(x),8*Math.cos(y)*Math.cos(x))
      cam.lookAt(0,0,0);cam.updateProjectionMatrix()
      const normal=new Vector3(0,Math.cos(angle),Math.sin(angle))
      tile.position.copy(normal).multiplyScalar(depth)
      tile.quaternion.setFromUnitVectors(new Vector3(0,0,1),normal)
      border.position.copy(tile.position);border.quaternion.copy(tile.quaternion)
      plane.set(normal.negate(),open?depth:6)
      renderer.render(scene,cam)
      el.dataset.quality='fine'
    }
    paint.current=render
    const observer=new ResizeObserver(render);observer.observe(el)
    const refresh=(objects:Solid[])=>{
      scene.remove(...meshes)
      for(const m of materials.values())m.dispose()
      materials.clear()
      meshes=objects.map(({geometry,body})=>{
        const key=body.color+body.alpha
        if(!materials.has(key))materials.set(key,new MeshStandardMaterial({
          color:new Color(body.color),transparent:body.alpha<1,opacity:body.alpha,side:DoubleSide,
          roughness:.52,depthWrite:body.alpha>.63,clippingPlanes:[plane],
        }))
        return new Mesh(geometry,materials.get(key))
      })
      scene.add(...meshes)
    }
    replace.current=refresh
    return ()=>{
      observer.disconnect()
      for(const m of materials.values())m.dispose()
      tile.geometry.dispose();tile.material.dispose();border.geometry.dispose();border.material.dispose()
      renderer.dispose()
    }
  },[])
  const replace=useRef<(items:Solid[])=>void>(()=>{})
  useLayoutEffect(()=>{replace.current(items)},[items])
  useLayoutEffect(()=>{
    settings.current={angle,depth,open,camera}
    paint.current()
  },[items,angle,depth,open,camera])
  const zoom=(factor:number)=>move({...camera,zoom:clamp(camera.zoom*factor,.66,4)})
  return <div className="practice-volume">
    <canvas ref={ref} aria-label="입체 구조 모형" tabIndex={0}
      onKeyDown={e=>{
        const step=({ArrowUp:[1,0],ArrowDown:[-1,0],ArrowLeft:[0,1],ArrowRight:[0,-1]} as Record<string,number[]>)[e.key]
        if(step){e.preventDefault();move({...camera,x:clamp(camera.x+step[0]*.17,-1.5,1.5),y:camera.y+step[1]*.17})}
      }}
      onPointerDown={e=>{
        e.currentTarget.setPointerCapture(e.pointerId)
        pointers.current.set(e.pointerId,new Vector2(e.clientX,e.clientY))
      }}
      onPointerMove={e=>{
        const old=pointers.current.get(e.pointerId)
        if(!old)return
        const next=new Vector2(e.clientX,e.clientY)
        const other=[...pointers.current.values()].find(p=>p!==old)
        if(other)zoom(next.distanceTo(other)/Math.max(1,old.distanceTo(other)))
        else move({...camera,x:clamp(camera.x+(next.y-old.y)*.011,-1.51,1.51),y:camera.y-(next.x-old.x)*.011})
        pointers.current.set(e.pointerId,next)
      }} onLostPointerCapture={e=>pointers.current.delete(e.pointerId)} onDoubleClick={()=>move(initial)}/>
    {failed&&<p>입체 화면을 열려면 WebGL 2가 필요합니다. 단면은 계속 볼 수 있습니다.</p>}
    <div className="view-tools">
      <button aria-label="입체 축소" onClick={()=>zoom(.8)}>−</button>
      <button aria-label="입체 방향 복원" onClick={()=>move(initial)}>복원</button>
      <button aria-label="입체 확대" onClick={()=>zoom(1.25)}>+</button>
    </div>
  </div>
}

export default function VolumeLab({id,index,choose,zoom,setZoom}:{id:StudyID;index:number;choose:(n:number)=>void;zoom:number;setZoom:(n:number)=>void}){
  const [solo,focus]=useState(false)
  const [open,cut]=useState(false)
  const [degrees,rotate]=useState((id==='M-01'||id==='M-02')&&index<2?(index===0?90:0):32)
  const [depth,slide]=useState(0)
  const [camera,move]=useState(initial)
  const names=choices(id)
  const pieces=useMemo(()=>practical(id,index),[id,index])
  const separable=pieces.some(b=>b.group===index)&&pieces.some(b=>b.group!==index)
  const isolated=solo&&separable
  const objects=useMemo(()=>solids(pieces,isolated,index),[pieces,isolated,index])
  useLayoutEffect(()=>()=>objects.forEach(o=>o.geometry.dispose()),[objects])
  const angle=degrees*Math.PI/180
  const section=useMemo(()=>trace(objects,angle,depth),[objects,angle,depth])
  const caption=[id,names[index],isolated?'분리':'전체',degrees+'°',depth].join(' · ')
  return <div className="work-grid volumes">
    <section className="work-pane">
      <header><b>3D</b><strong>{names[index]}</strong>
        {separable&&<button aria-pressed={isolated} onClick={()=>{focus(!isolated);move(initial);slide(0)}}>분리 관찰</button>}
        <button aria-pressed={open} onClick={()=>cut(!open)}>절단면 열기</button>
      </header>
      <Volume {...{items:objects,angle,depth,open,camera,move}}/>
      <div className="plate-choices">{names.map((name,i)=><button key={i} aria-pressed={i===index} onClick={()=>{
        choose(i);slide(0)
        if((id==='M-01'||id==='M-02')&&i<2)rotate(i===0?90:0)
        if(id==='S-02'||id==='S-06'){rotate([0,32,65,90][i]);slide([0,.21,.54,.74][i])}
      }}>{name}</button>)}</div>
    </section>
    <section className="work-pane">
      <header><b>단면</b><strong>같은 모형의 절단 위치</strong><small>교육용 도식</small></header>
      <PhotoField key={caption} source={section} zoom={zoom} setZoom={setZoom} caption={caption}/>
      <div className="plate-choices section-settings">
        <label>방향<input aria-label="입체 절단 방향" type="range" min={0} max={90} value={degrees} onChange={e=>rotate(+e.target.value)}/>{degrees}°</label>
        <label>위치<input aria-label="입체 절단 위치" type="range" min={-1.2} max={1.2} step={.02} value={depth} onChange={e=>slide(+e.target.value)}/>{Math.round(depth/1.2*100)}%</label>
      </div>
    </section>
  </div>
}
