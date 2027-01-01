import {tileFile} from './tileFile.ts'
import {scans,type ScanKey} from './wsi.ts'

export function windowTiles(key:ScanKey,um:number,point:number) {
  const scan=scans[key]
  // Keep around 800 native pixels across a field. The colon scan has
  // a finer base level and needs no additional detail layer.
  const down=key==='colon'&&um===800?2:0
  const step=key!=='colon'&&um<=300?128:512*2**down
  const [cx,cy]=scan.points[point]
  const w=um/scan.mpp,h=w*.6,left=cx-w/2,top=cy-h/2
  const tiles=[]
  for(let row=Math.max(0,Math.floor(top/step));row*step<Math.min(scan.height,top+h);row++){
    for(let col=Math.max(0,Math.floor(left/step));col*step<Math.min(scan.width,left+w);col++){
      const src='./wsi/'+key+'/'+tileFile(key,(step===128?'detail':scan.maxLevel-down)+'/'+row+'/'+col)
      tiles.push({src,style:{left:(col*step-left)/w*100+'%',top:(row*step-top)/h*100+'%',
        width:Math.min(step,scan.width-col*step)/w*100+'%',height:Math.min(step,scan.height-row*step)/h*100+'%'}})
    }
  }
  return tiles
}
