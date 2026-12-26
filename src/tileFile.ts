import {detail} from './detailFormats.ts'

// Relative to the WSI root for the scan. All pyramids are WebP. A single
// digit in the detail lookup indicates the codecs of four sensor tiles.
export function tileFile(scan:string,key:string){
  if(key.startsWith('detail/')){
    const [,row,c]=key.split('/')
    const mask=detail[scan]?.[row]
    const col=Number(c)
    if(mask&&(parseInt(mask[col>>2],16)&(1<<(col&3))))return key+'.avif'
  }
  return key+'.webp'
}
