import {detail} from './detailFormats.ts'
import {pyramid} from './pyramidFormats.ts'

// Relative to the WSI root. Lower pyramid levels, including the preview,
// are always WebP. The codec masks also cover partial tiles at a slide edge.
export function tileFile(scan:string,key:string){
  const at=key.indexOf('/')
  const rows=key.startsWith('detail/')?detail[scan]:pyramid[scan+'/'+key.slice(0,at)]
  if(rows){
    const last=key.lastIndexOf('/')
    const mask=rows[key.slice(at+1,last)]
    const col=Number(key.slice(last+1))
    if(mask&&(parseInt(mask[col>>2],16)&(1<<(col&3))))return key+'.avif'
  }
  return key+'.webp'
}
