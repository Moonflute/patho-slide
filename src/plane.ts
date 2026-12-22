// Pointer coordinates in the unrotated slide, in CSS pixels.
export function planeBox(el:HTMLElement){
  const rect=el.getBoundingClientRect()
  const turn=Number(el.closest<HTMLElement>('.viewport')?.dataset.turn)||0
  const width=turn%2?rect.height:rect.width,height=turn%2?rect.width:rect.height
  function xy(clientX:number,clientY:number){
    if(turn===1)return {x:clientY-rect.top,y:rect.right-clientX}
    if(turn===2)return {x:rect.right-clientX,y:rect.bottom-clientY}
    if(turn===3)return {x:rect.bottom-clientY,y:clientX-rect.left}
    return {x:clientX-rect.left,y:clientY-rect.top}
  }
  const point=(e:{clientX:number;clientY:number})=>xy(e.clientX,e.clientY)
  function offsets(p:{x:number;y:number}):[number,number] {
    return [p.x/width-.5,(p.y-height/2)/width]
  }
  return {width,height,xy,point,offsets}
}
export function readLocal<T>(key:string,fallback:T):T{
  try{return JSON.parse(localStorage.getItem(key)??'null')??fallback}
  catch{return fallback}
}
export function writeLocal(key:string,value:unknown){
  try{localStorage.setItem(key,JSON.stringify(value));return true}
  catch{return false}
}
