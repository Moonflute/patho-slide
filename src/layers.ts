import {cellID, cellsPerUnit, trait, cryptAxis, glands, goblet, H, lumenRadius, nuclearLevel, sectorCount, type Specimen} from './anatomy.ts'

export const layerNames = {
  shell:'조직 외벽', epithelium:'샘 상피', stroma:'결합조직', vessels:'혈관', immune:'염증세포', muscle:'점막근판',
}
export type Part=keyof typeof layerNames
export type Layers={opacity:Record<Part,number>; separation:number; opened:boolean}
export const initialLayers:Layers={
  opacity:{shell:8,epithelium:100,stroma:78,vessels:100,immune:100,muscle:100},separation:0,opened:false,
}

// Each texel holds the properties of one epithelial cell in the same address
// space as the 2D viewer. A smooth tube mesh interpolates those coordinates,
// avoiding separate draw calls and duplicated geometry for thousands of cells.
export function epithelialMesh(specimen:Specimen) {
  const count=sectorCount(specimen)
  const width=count,height=glands.length*48
  const traits=new Uint8Array(width*height*4),ids=new Uint16Array(width*height)
  const positions:number[]=[], coordinates:number[]=[], indices:number[]=[]
  const segments=specimen==='hp'||specimen==='ssl'?34:29
  const stride=(segments+1)*2
  const quad=(a:number,b:number,c:number,d:number)=>indices.push(a,b,c,a,c,d)
  for(const g of glands){
    for(let row=0;row<48;row++)for(let i=0;i<count;i++){
      const id=cellID(g.id,row-26,i),k=(g.id*48+row)*count+i
      ids[k]=id
      traits[4*k]=Math.round(255*nuclearLevel(id,specimen))
      traits[4*k+1]=goblet(id,specimen)?255:0
      traits[4*k+2]=Math.round(255*trait(id,3))
      traits[4*k+3]=255
    }
    const rings=22
    for(let j=-4;j<=rings;j++){
      const turn=Math.max(0,-j)*Math.PI/8
      const y=j<0?g.bottom:g.bottom+(H-g.bottom)*j/rings
      const a=cryptAxis(g,y,specimen)
      const axial=(y-turn*a.ry*.8)*cellsPerUnit+.42+26+g.id*48
      for(let i=0;i<=segments;i++){
        const sector=i*count/segments
        const start=2*Math.PI*((sector-g.phase)/count-1.5)
        const theta=start-.38*Math.sin(3*start+y*3+g.phase)*2*Math.PI/count
        const mouth=lumenRadius(y,theta,g.phase,a.folds,a.dilation,specimen==='adenoma'?a.bore*.89:a.bore)
        const dx=a.rx*(Math.cos(theta)-a.shear*Math.sin(theta)), dz=a.rz*Math.sin(theta)
        const at=positions.length/3
        const ripple=.034*Math.sin(6*theta+g.phase+3*y)+.019*Math.cos(11*theta-7*y)
        const lip=Math.max(0,j/rings)**6
        const crest=.073*Math.sin(g.phase+theta*3)+.034*Math.cos(6*theta-g.phase)
        for(const r of [mouth+.53*ripple,.947+ripple]){
          const h=y-a.ry*r*Math.sin(turn)+lip*(crest-.094-.115*(1-r))
          positions.push(a.x+dx*r*Math.cos(turn),h,a.z+dz*r*Math.cos(turn))
        }
        coordinates.push(sector,axial,0,sector,axial,1)
        if(i>0 && j>-4){
          quad(at-stride-2,at-stride,at,at-2)
          quad(at-1,at+1,at-stride+1,at-stride-1)
          if(j===rings)quad(at-2,at,at+1,at-1)
        }
      }
    }
  }
  return {positions:new Float32Array(positions),coordinates:new Float32Array(coordinates),
    traits,width,height,indices:new Uint16Array(indices),ids}
}
