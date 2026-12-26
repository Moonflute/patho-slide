import type {Outline} from '../meshSlice.ts'

export type Region={
  id:number;closed:boolean;shared:boolean;arcs:Outline[];area:number
}

function area(points:number[]){
  let value=0
  for(let i=0,j=points.length-2;i<points.length;j=i,i+=2)value+=points[j]*points[i+1]-points[i]*points[j+1]
  return Math.abs(value)*.5
}

export function contains(points:number[],x:number,y:number){
  let covered=false
  for(let i=0,j=points.length-2;i<points.length;j=i,i+=2){
    const a=points[i+1],b=points[j+1]
    if((a>y)!==(b>y)&&x<points[i]+(points[j]-points[i])*(y-a)/(b-a))covered=!covered
  }
  return covered
}

// A recessed surface can have its own closed cut even when the external
// wall is open (or hidden). It is never a freestanding disc of tissue.
// Untagged older meshes retain their original per-material even-odd fill.
export function regions(paths:Outline[],present:(index:number)=>boolean){
  const out:Region[]=[],holes:Outline[]=[]
  const simple=new Map<number,Region>(),hulls=new Map<number,Region[]>()
  function add(line:Outline,closed:boolean){
    const id=line.material+1
    const item={id,closed,arcs:[line],area:closed?area(line.path):0,shared:(line.patches?.length??0)>1}
    out.push(item)
    return item
  }
  for(const line of paths){
    if(!present(line.material+1)||line.patches?.some(i=>!present(i+1)))continue
    if(!line.closed){add(line,false);continue}
    if(line.inward){holes.push(line);continue}
    if(line.inward===undefined){
      const existing=simple.get(line.material)
      if(existing){
        existing.arcs.push(line);existing.area+=area(line.path)
      }else simple.set(line.material,add(line,true))
      continue
    }
    const shell=line.shell??line.material
    const list=hulls.get(shell)??[]
    list.push(add(line,true));hulls.set(shell,list)
  }
  for(const line of holes){
    const points=line.path
    const size=area(points)
    let shell:Region|undefined
    for(const shape of hulls.get(line.shell??line.material)??[]){
      if(shape.area<=size||shape.area>=(shell?.area??Infinity))continue
      // Stay conservative at grazing intersections and overlapping labels.
      const outer=shape.arcs[0].path
      let samples=0
      for(let i=0;i<5;i++){
        const k=Math.floor(points.length*i/10)*2
        if(contains(outer,points[k],points[k+1]))samples++
      }
      if(samples>=4)shell=shape
    }
    if(shell){
      shell.arcs.push(line)
      if(shell.id!==line.material+1||(line.patches?.length??0)>1)shell.shared=true
    }else add(line,false)
  }
  return out.sort((a,b)=>b.area-a.area)
}
