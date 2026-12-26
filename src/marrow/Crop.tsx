import {memo} from 'react'
import {frame,type Site} from './catalog'
import {center} from './optics'
import './crop.css'

export const Crop=memo(function Crop({s,um}:{s:Site;um:number}){
  const {field:f}=s,p=center(s)
  const w=um/f.step[0],h=um/f.step[1]
  const centerCrop=(pt:number,size:number,span:number)=>span>=size?size/2:Math.min(size-span/2,Math.max(span/2,pt))
  const x=centerCrop(p.x,1024*f.cols,w),y=centerCrop(p.y,1024*f.rows,h)
  const tiles=[]
  for(let v=0;v<f.rows;v++)for(let u=0;u<f.cols;u++){
    const left=(u*1024-x)/w+.5,top=(v*1024-y)/h+.5
    const width=1024/w,height=1024/h
    if(left>=1||top>=1||left+width<=0||top+height<=0)continue
    tiles.push(<img key={v*2+u} aria-hidden="true" alt="" decoding="async" draggable={false} fetchPriority="low"
      src={frame(f,v*f.cols+u)} style={{left:left*100+'%',top:top*100+'%',width:width*100+'%',height:height*100+'%'}}/>)
  }
  return <span className="mr-crop" aria-hidden="true">{tiles}</span>
})
