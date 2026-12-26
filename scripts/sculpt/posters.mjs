// Render previews from the same mesh, camera and material table as the viewer.
import {localSite} from '../../tests/localSite.mjs'
import {writeFileSync} from 'node:fs'
import {specimens} from '../../src/sculptCatalog.ts'
const {page,url,close}=await localSite()
try{
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(kind,...args){
      return kind==='webgl2'?null:get.call(this,kind,...args)
    }
  })
  await page.goto(url+'#model/GU-01')
  await page.addStyleTag({content:'.micro-stage{width:800px!important;height:800px!important;position:fixed!important;inset:0!important}'})
  for(const id of Object.keys(specimens).sort()){
    if(process.argv.length>2&&!process.argv.slice(2).includes(id))continue
    if(id.startsWith('L-06')){
      if(!page.url().endsWith('volume/L-06'))await page.goto(url+'#volume/L-06')
      await page.locator('.micro-types button').nth(+id.at(-1)).evaluate(button=>button.click())
    }else {
      await page.goto(url+'#model/'+id.split('-change')[0])
      if(id.endsWith('-change'))await page.locator('.micro-types button').last().evaluate(button=>button.click())
    }
    const canvas=page.locator('.micro-stage canvas[data-quality=fine][data-id="'+id+'"]')
    await canvas.waitFor({timeout:45000})
    await page.waitForFunction(id=>{
      const c=document.querySelector('canvas[data-id="'+id+'"]')
      return c?.width===928&&c.height===928&&c.dataset.quality==='fine'
    },id)
    const data=await canvas.evaluate(el=>el.toDataURL('image/webp',.9))
    writeFileSync('public/specimens/'+id+'-sculpt.webp',Buffer.from(data.split(',')[1],'base64'))
    console.log(id,data.length)
  }
}finally{await close()}
