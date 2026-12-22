import {useLayoutEffect,useMemo,useRef,useState} from 'react'
import {BufferGeometry,Color,DirectionalLight,DoubleSide,HemisphereLight,
  Mesh,MeshStandardMaterial,OrthographicCamera,Plane,PlaneGeometry,Scene,
  Vector2,Vector3,WebGLRenderer,Box3,EdgesGeometry,LineSegments,LineBasicMaterial} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {clamp,random} from './anatomy'
import {choices,type StudyID} from './foundations'
import {practical,type Body} from './practical'
import {PhotoField} from './PhotoField'

import {glaze,reliefMap,surface} from './histologyGeometry'
import {Raycaster} from 'three'

type Solid={geometry:BufferGeometry;body:Body}
function solids(parts:Body[],isolate:boolean,index:number){
  const selected=parts.some(b=>b.group===index)
  const items:Solid[]=[]
  parts.forEach((body,i)=>{
    if(isolate&&body.group!==index)return
    const geometry=surface(body,i)
    const dim=!isolate&&body.group>=0&&body.group!==index&&selected
    items.push({geometry,body:dim?{...body,alpha:body.alpha*(body.shape==='crista'?.81:.57)}:body})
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
  // Keep distal processes inside the field even after a quarter turn.
  let radius2=0
  for(const {geometry} of items){
    const pos=geometry.attributes.position
    for(let i=0;i<pos.count;i++){
      radius2=Math.max(radius2,pos.getX(i)**2+pos.getY(i)**2+pos.getZ(i)**2)
    }
  }
  if(radius2>1.48**2){
    const s=1.48/Math.sqrt(radius2)
    for(const {geometry} of items)geometry.scale(s,s,s)
  }
  return items
}

// Reuse the stained grain across consecutive cuts. Drawing thousands of
// individual granules for each thin fibre makes a slider drag block the UI.
const grains=new Map<boolean,HTMLCanvasElement>()
function grain(nuclear:boolean){
  const cached=grains.get(nuclear)
  if(cached)return cached
  const el=document.createElement('canvas')
  el.width=el.height=512
  const c=el.getContext('2d')!,r=random(nuclear?1637:437)
  for(let i=0;i<2380;i++){
    const x=r()*512,y=r()*512,s=.62+r()*(nuclear?6:4)
    c.globalAlpha=.11+r()*(nuclear?.26:.16)
    c.fillStyle=i%3===0?'#ffffff':nuclear?'#280830':'#9b446a'
    c.beginPath();c.ellipse(x,y,s,s*.71,r()*3,0,6.283);c.fill()
  }
  grains.set(nuclear,el)
  return el
}

// Each intersected triangle contributes one segment. Join their shared
// endpoints into closed loops, including separate islands of a curved disc.
function trace(items:Solid[],angle:number,depth:number,active=-1,side=1060){
  const el=document.createElement('canvas')
  el.width=el.height=side
  const c=el.getContext('2d')!
  c.fillStyle='#fff9f6';c.fillRect(0,0,side,side)
  const unit=side/3.18
  c.translate(side/2,side/2);c.scale(unit,unit)
  const hits:Array<[Path2D,number]>=[]
  const stains=new Map<boolean,CanvasPattern>()
  let selection:Path2D|undefined
  const cs=Math.cos(angle),sn=Math.sin(angle)
  const start=new Vector3(),end=new Vector3()
  const distance=(p:Vector3)=>p.y*cs+p.z*sn-depth
  for(const [index,{geometry,body}] of items.entries()){
    const sphere=geometry.boundingSphere!
    if(Math.abs(distance(sphere.center))>sphere.radius)continue
    const triangles=geometry.index!,pos=geometry.attributes.position
    const lines=new Map<string,string[]>(),points=new Map<string,[number,number]>()
    function add(a:string,b:string){
      if(!lines.has(a))lines.set(a,[])
      lines.get(a)!.push(b)
    }
    // Project the vertices once. Skip faces on one side of the plane
    // before evaluating any interpolated coordinates.
    const distances=new Float64Array(pos.count)
    for(let i=0;i<pos.count;i++)distances[i]=pos.getY(i)*cs+pos.getZ(i)*sn-depth
    const indices=triangles.array
    for(let i=0;i<triangles.count;i+=3){
      const sign=distances[indices[i]]>0
      if(sign===(distances[indices[i+1]]>0)&&sign===(distances[indices[i+2]]>0))continue
      let first=''
      for(let j=0;j<3;j++){
        const u=indices[i+j],v=indices[i+(j+1)%3]
        const a=distances[u],b=distances[v]
        if((a>0)===(b>0))continue
        start.fromBufferAttribute(pos,u)
        end.fromBufferAttribute(pos,v)
        start.lerp(end,a/(a-b))
        const x=start.x,y=start.z*cs-start.y*sn
        const key=Math.round(x*100000)+'/'+Math.round(y*100000)
        points.set(key,[x,y])
        if(!first)first=key
        else if(first!==key){add(first,key);add(key,first)}
      }
    }
    if(!lines.size)continue
    const path=new Path2D()
    for(const [origin,neighbors] of lines){
      if(!neighbors.length)continue
      path.moveTo(...points.get(origin)!)
      let current=origin
      while(lines.get(current)?.length){
        const next=lines.get(current)!.pop()!
        const result=lines.get(next)!
        result.splice(result.indexOf(current),1)
        path.lineTo(...points.get(next)!)
        current=next
      }
      path.closePath()
    }
    const x=sphere.center.x,y=sphere.center.z*cs-sphere.center.y*sn,r=sphere.radius
    const paint=c.createRadialGradient(x-r*.11,y-r*.15,0,x,y,r)
    const nuclear=['folded','bilobed','segmented'].includes(body.shape)||body.color==='#624278'
    const col=body.shape==='membrane'?'#dea3c6':nuclear?'#642979':body.color
    paint.addColorStop(0,col+'ac');paint.addColorStop(.79,col+'ee');paint.addColorStop(1,col)
    c.fillStyle=paint;c.globalAlpha=body.alpha<.3?.27:Math.max(.57,body.alpha)
    c.fill(path,'evenodd')
    c.strokeStyle=col;c.lineWidth=Math.min(.009,r*.1);c.globalAlpha=.93;c.stroke(path)
    if(r>.129&&side>300){
      if(!stains.has(nuclear))stains.set(nuclear,c.createPattern(grain(nuclear),'repeat')!)
      const pattern=stains.get(nuclear)!
      pattern.setTransform(new DOMMatrix([1/unit,0,0,1/unit,x,y]))
      c.fillStyle=pattern;c.globalAlpha=1;c.fill(path,'evenodd')
    }
    if(index===active)selection=path
    hits.push([path,index])
  }
  if(selection){
    c.globalAlpha=1;c.strokeStyle='#fff';c.lineWidth=.022;c.stroke(selection)
    c.strokeStyle='#00887d';c.lineWidth=.012;c.stroke(selection)
  }
  hits.reverse()
  return {el,hit:(x:number,y:number)=>hits.find(([path])=>c.isPointInPath(path,x*side,y*side,'evenodd'))?.[1]??-1}
}

function Sequence({objects,angle,depth,slide}:{objects:Solid[];angle:number;depth:number;slide:(v:number)=>void}){
  const [open,toggle]=useState(false)
  const ref=useRef<HTMLDivElement>(null)
  const positions=[-.6,-.3,0,.3,.6]
  useLayoutEffect(()=>{
    if(!open)return
    const targets=ref.current!.querySelectorAll('canvas')
    let i=0,timer=0
    const render=()=>{
      targets[i].getContext('2d')!.drawImage(trace(objects,angle,positions[i],-1,128).el,0,0)
      if(++i<targets.length)timer=requestAnimationFrame(render)
    }
    timer=requestAnimationFrame(render)
    return ()=>cancelAnimationFrame(timer)
  },[open,objects,angle])
  return <div className="serial-sections">
    <button aria-expanded={open} onClick={()=>toggle(!open)}>연속 절편 {open?'접기':'보기'}</button>
    {open&&<div className="slice-strip" ref={ref}>{positions.map(v=>
      <button key={v} aria-pressed={Math.abs(depth-v)<.01} onClick={()=>slide(v)}>
        <canvas width="128" height="128"/>{Math.round(v/1.2*100)}%</button>)}</div>}
  </div>
}
type Camera={x:number;y:number;zoom:number}
const initial={x:.26,y:-.38,zoom:1}
function Volume({items,angle,depth,open,camera,move,active,pick,label}:{active:number;label?:string;pick:(i:number,point?:Vector3)=>void;items:Solid[];angle:number;depth:number;open:boolean;camera:Camera;move:(v:Camera)=>void}){
  const ref=useRef<HTMLCanvasElement>(null)
  const paint=useRef<()=>void>(()=>{})
  const settings=useRef({angle,depth,open,camera,active})
  const hit=useRef<(x:number,y:number)=>void>(()=>{})
  const click=useRef<Vector2|null>(null)
  const pickRef=useRef(pick)
  pickRef.current=pick
  const [failed,fail]=useState(false)
  const pointers=useRef(new Map<number,Vector2>())
  useLayoutEffect(()=>{
    const el=ref.current!
    const gl=el.getContext('webgl2',{antialias:true,alpha:true})
    if(!gl){fail(true);return}
    const renderer=new WebGLRenderer({canvas:el,context:gl,alpha:true,antialias:true})
    renderer.localClippingEnabled=true
    const scene=new Scene(),cam=new OrthographicCamera(-2,2,2,-2,.1,50)
    const light=new DirectionalLight('#fff0dd',3.12)
    const rim=new DirectionalLight('#b4edff',3.8)
    light.position.set(-3,5,4);rim.position.set(2,1,-4)
    const relief=reliefMap()
    scene.add(new HemisphereLight(0xfffaff,0x9989cc,1.37),light,rim)
    const plane=new Plane()
    const tile=new Mesh(new PlaneGeometry(3.45,3.45),new MeshStandardMaterial({color:'#21bca8',side:DoubleSide,transparent:true,opacity:.12,depthWrite:false}))
    const border=new LineSegments(new EdgesGeometry(tile.geometry),new LineBasicMaterial({color:'#008978'}))
    scene.add(tile,border)
    const materials=new Map<string,MeshStandardMaterial>()
    const meshes:Mesh[]=[]
    const batches:BufferGeometry[]=[]
    const target=new Map<Mesh,(triangle:number)=>number>()
    function clear(){
      scene.remove(...meshes)
      for(const geometry of batches)geometry.dispose()
      batches.length=meshes.length=0
      target.clear()
    }
    function render(){
      const {angle,depth,open,camera}=settings.current
      tile.visible=border.visible=open
      const w=el.clientWidth,h=el.clientHeight
      if(!w||!h)return
      const d=Math.min(devicePixelRatio,1.5,1200/w,1250/h)
      if(el.width!==Math.round(w*d)||el.height!==Math.round(h*d))renderer.setSize(Math.round(w*d),Math.round(h*d),false)
      const scale=1.59/Math.min(w,h)/camera.zoom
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
      clear()
      // Batch the small opaque parts by material. Retain face ranges so
      // selecting a single granule still targets the corresponding 2D profile.
      const groups=new Map<MeshStandardMaterial,number[]>()
      objects.forEach(({geometry,body},i)=>{
        const membrane=body.alpha<.31||body.shape==='membrane'
        const textured=geometry.boundingSphere!.radius>.12
        const key=body.color+'/'+body.alpha+'/'+membrane+'/'+textured
        if(!materials.has(key)){
          const material=new MeshStandardMaterial({
          color:new Color(body.color),transparent:body.alpha<1,opacity:body.alpha,side:DoubleSide,
          roughness:membrane?.3:.51,depthWrite:body.alpha>.63,clippingPlanes:[plane],
          map:textured?relief:null,bumpMap:textured?relief:null,bumpScale:membrane?.011:.026,
          })
          glaze(material,membrane);materials.set(key,material)
        }
        const material=materials.get(key)!
        if(body.alpha===1&&geometry.boundingSphere!.radius<.18){
          if(!groups.has(material))groups.set(material,[])
          groups.get(material)!.push(i)
          return
        }
        const mesh=new Mesh(geometry,material)
        mesh.renderOrder=membrane?3:body.alpha<1?2:0
        meshes.push(mesh)
        target.set(mesh,()=>i)
      })
      for(const [material,ids] of groups){
        let sum=0
        const ends=ids.map(i=>sum+=objects[i].geometry.index!.count/3)
        const combined=mergeGeometries(ids.map(i=>objects[i].geometry))
        batches.push(combined)
        const mesh=new Mesh(combined,material)
        meshes.push(mesh)
        target.set(mesh,face=>ids[ends.findIndex(end=>face<end)])
      }
      scene.add(...meshes)
    }
    const ray=new Raycaster()
    hit.current=(x,y)=>{
      ray.setFromCamera(new Vector2(x*2-1,1-y*2),cam)
      const hits=ray.intersectObjects(meshes,false).filter(t=>plane.distanceToPoint(t.point)>=0)
      const found=hits.find(t=>(t.object as Mesh<BufferGeometry,MeshStandardMaterial>).material.opacity>.35)??hits[0]
      const index=found?target.get(found.object as Mesh)!(found.faceIndex??0):-1
      pickRef.current(index,found?.point)
    }
    replace.current=refresh
    return ()=>{
      observer.disconnect();clear()
      for(const m of materials.values())m.dispose()
      tile.geometry.dispose();tile.material.dispose();border.geometry.dispose();border.material.dispose()
      relief.dispose();renderer.dispose()
    }
  },[])
  const replace=useRef<(items:Solid[])=>void>(()=>{})
  useLayoutEffect(()=>{
    replace.current(items.map((o,i)=>i===active?{...o,body:{...o.body,color:'#2ce1bb',alpha:Math.max(o.body.alpha,.55)}}:o))
  },[items,active])
  useLayoutEffect(()=>{
    settings.current={angle,depth,open,camera,active}
    paint.current()
  },[items,angle,depth,open,camera,active])
  const zoom=(factor:number)=>move({...camera,zoom:clamp(camera.zoom*factor,.66,4)})
  return <div className="practice-volume">
    <canvas ref={ref} aria-label="입체 구조 모형" tabIndex={0}
      onKeyDown={e=>{
        const step=({ArrowUp:[1,0],ArrowDown:[-1,0],ArrowLeft:[0,1],ArrowRight:[0,-1]} as Record<string,number[]>)[e.key]
        if(step){e.preventDefault();move({...camera,x:clamp(camera.x+step[0]*.17,-1.5,1.5),y:camera.y+step[1]*.17})}
      }}
      onPointerDown={e=>{
        e.currentTarget.setPointerCapture(e.pointerId)
        click.current=pointers.current.size?null:new Vector2(e.clientX,e.clientY)
        pointers.current.set(e.pointerId,new Vector2(e.clientX,e.clientY))
      }}
      onPointerMove={e=>{
        const old=pointers.current.get(e.pointerId)
        if(!old)return
        const next=new Vector2(e.clientX,e.clientY)
        if(click.current&&next.distanceTo(click.current)>4)click.current=null
        const other=[...pointers.current.values()].find(p=>p!==old)
        if(other)zoom(next.distanceTo(other)/Math.max(1,old.distanceTo(other)))
        else move({...camera,x:clamp(camera.x+(next.y-old.y)*.011,-1.51,1.51),y:camera.y-(next.x-old.x)*.011})
        pointers.current.set(e.pointerId,next)
      }} onPointerUp={e=>{
        const rect=e.currentTarget.getBoundingClientRect()
        if(click.current)hit.current((e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height)
        click.current=null
      }} onLostPointerCapture={e=>pointers.current.delete(e.pointerId)} onDoubleClick={()=>move(initial)}/>
    {failed&&<p>입체 화면을 열려면 WebGL 2가 필요합니다. 단면은 계속 볼 수 있습니다.</p>}
    <div className="volume-hint">{active<0?'드래그로 회전 · 클릭으로 구조 선택':
      <button onClick={()=>pick(-1)}>{label&&label+' · '}선택 해제 ×</button>}</div>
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
  const [active,select]=useState(-1)
  const [camera,move]=useState(initial)
  const names=choices(id)
  const pieces=useMemo(()=>practical(id,index),[id,index])
  const separable=pieces.some(b=>b.group===index)&&pieces.some(b=>b.group!==index)
  const isolated=solo&&separable
  const objects=useMemo(()=>solids(pieces,isolated,index),[pieces,isolated,index])
  useLayoutEffect(()=>()=>objects.forEach(o=>o.geometry.dispose()),[objects])
  const angle=degrees*Math.PI/180
  const section=useMemo(()=>trace(objects,angle,depth,active),[objects,angle,depth,active])
  function pick(i:number,point?:Vector3){
    if(i<0||active===i){select(-1);return}
    select(i)
    const sphere=objects[i].geometry.boundingSphere!
    // Move just inside the picked surface. A curved body may have an empty
    // centre, so cutting at its bounding sphere origin can miss it entirely.
    const center=point?point.clone().lerp(sphere.center,.046):sphere.center
    slide(clamp(center.y*Math.cos(angle)+center.z*Math.sin(angle),-1.2,1.2))
  }
  const caption=[id,names[index],isolated?'분리':'전체',degrees+'°',depth].join(' · ')
  return <div className="work-grid volumes">
    <section className="work-pane">
      <header><b>3D</b><strong>{names[index]}</strong>
        {separable&&<button aria-pressed={isolated} onClick={()=>{select(-1);focus(!isolated);move(initial);slide(0)}}>분리 관찰</button>}
        <button aria-pressed={open} onClick={()=>cut(!open)}>절단면 열기</button>
      </header>
      <Volume {...{items:objects,angle,depth,open,camera,move,active,pick}}
        label={objects[active]?.body.label||names[objects[active]?.body.group]}/>
      <div className="plate-choices">{names.map((name,i)=><button key={i} aria-pressed={i===index} onClick={()=>{
        select(-1);choose(i);slide(0)
        if((id==='M-01'||id==='M-02')&&i<2)rotate(i===0?90:0)
        if(id==='S-02'||id==='S-06'){rotate([0,32,65,90][i]);slide([0,.21,.54,.74][i])}
      }}>{name}</button>)}</div>
    </section>
    <section className="work-pane">
      <header><b>단면</b><strong>같은 모형의 절단 위치</strong><small>구조를 눌러 선택</small></header>
      <PhotoField key={caption} source={section.el} onPick={(x,y)=>select(section.hit(x,y))} zoom={zoom} setZoom={setZoom} caption={caption}/>
      <div><Sequence {...{objects,angle,depth,slide}}/>
      <div className="plate-choices section-settings">
        <label>방향<input aria-label="입체 절단 방향" type="range" min={0} max={90} value={degrees} onChange={e=>rotate(+e.target.value)}/>{degrees}°</label>
        <label>위치<input aria-label="입체 절단 위치" type="range" min={-1.2} max={1.2} step={.02} value={depth} onChange={e=>slide(+e.target.value)}/>{Math.round(depth/1.2*100)}%</label>
      </div></div>
    </section>
  </div>
}
