import {useLayoutEffect,useRef} from 'react'
import {spacing,type Vector} from '../barrier/fields'
import {plane,planeNames,section} from '../barrier/study'
import type {Axis} from '../barrier/raster'
import {useBox} from '../barrier/useGrid'
import {humanGrids,type Tissue} from './grids'

type Props={
  id:Tissue;axis:Axis;p:Vector;changeAxis:(d:Axis)=>void
  marks:boolean;raw?:Uint8Array;black:number;white:number
}
export const axes:Axis[]=[2,1,0]

function Tile({id,axis,on,p,marks,raw,black,white,changeAxis}:Props&{on:boolean}){
  const panel=useRef<HTMLSpanElement>(null),layer=useRef<HTMLCanvasElement>(null)
  const {w,h}=useBox(panel),[i,j]=plane[axis]
  const {dims,step}=humanGrids[id],depth=p[axis]
  const x=dims[i],y=dims[j],sy=spacing(id,j)/step
  const unit=Math.min(w/x,h/(y*sy))
  useLayoutEffect(()=>{
    if(!raw||!layer.current||!unit)return
    const data=section(id,axis,depth,raw,black,white)
    layer.current.getContext('2d')?.putImageData(new ImageData(data.image,x,y),0,0)
  },[id,axis,depth,raw,black,white,x,y,unit])
  return <button type="button" aria-pressed={on} onClick={()=>changeAxis(axis)}
    title={planeNames[axis]+' 단면 크게 보기'}>
    <span>{planeNames[axis]}<small>{depth+1} / {dims[axis]}</small></span>
    <span ref={panel}>
      <span style={{width:x*unit,height:y*sy*unit}}>
        <canvas ref={layer} width={x} height={y} aria-hidden="true"/>
        {raw&&marks&&<>
          <i style={{left:100*(p[i]+.5)/x+'%'}}/>
          <i style={{top:100*(p[j]+.5)/y+'%'}}/>
        </>}
      </span>
    </span>
  </button>
}

export function PlaneStrip(props:Props){
  return <nav className="td-strip" aria-label="같은 위치의 세 단면">
    {axes.map(d=><Tile key={d} {...props} axis={d} on={props.axis===d}/>)}
  </nav>
}
