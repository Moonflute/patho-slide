// Render index thumbnails with the same camera and mesh as the live viewer.
import {localSite} from '../../tests/localSite.mjs'
import {writeFileSync} from 'node:fs'

const {page,url,close}=await localSite()
try{
  await page.setViewportSize({width:1180,height:760})
  await page.goto(url+'#anatomy/large-intestine')
  const select=page.getByLabel('장기 선택',{exact:true})
  await select.waitFor()
  const ids=await select.locator('option').evaluateAll(entries=>entries.map(el=>el.value))
  if(!ids.length)throw new Error('Missing anatomy list')
  for(const id of ids){
    if(process.argv.length>2&&!process.argv.slice(2).includes(id))continue
    await select.selectOption(id)
    const canvas=page.locator('.ha-viewport [data-model="'+id+'"] canvas[data-quality="fine"]').first()
    await canvas.waitFor({timeout:9000})
    const encoded=await canvas.evaluate(src=>{
      const out=document.createElement('canvas'),c=out.getContext('2d')
      const k=Math.min(370/src.width,330/src.height)
      out.width=Math.ceil(src.width*k)
      out.height=Math.ceil(src.height*k)
      c.imageSmoothingQuality='high'
      c.drawImage(src,0,0,out.width,out.height)
      const pixels=c.getImageData(0,0,out.width,out.height).data
      if(!pixels.some((v,i)=>i%4===3&&v>0))throw new Error('Poster was blank. Use the CPU renderer for index export.')
      return out.toDataURL('image/webp',.91).split(',')[1]
    })
    const data=Buffer.from(encoded,'base64')
    writeFileSync('public/specimens/human-'+id+'.webp',data)
    console.log(id,data.length)
  }
}finally{await close()}
