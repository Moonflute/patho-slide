// Only use thumbnails of our rendered models. Avoid fetching full-size
// atlas textures or loading a GL context for each item in the catalogue.
import {localSite} from '../../tests/localSite.mjs'
import {writeFileSync,readFileSync} from 'node:fs'
import {modelList} from '../../src/atlasModels.ts'
import {parsePlan} from '../../src/catalog.ts'
const {page,url,close}=await localSite()
const names=new Set()
try{
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(kind,options){
      return get.call(this,kind,kind==='webgl2'?{...options,preserveDrawingBuffer:true}:options)
    }
  })
  await page.goto(url+'#volume/C-04')
  await page.addStyleTag({content:'.practice-volume{width:344px!important;height:222px!important;min-height:0!important}'})
  for(const m of modelList(parsePlan(readFileSync('PLAN.md','utf8')))){
    if(names.has(m.poster)||process.argv.length>2&&!process.argv.slice(2).includes(m.id))continue
    names.add(m.poster)
    const study=m.type==='세포·조직'&&!m.precise
    if(study){
      const old=page.locator('.practice-volume canvas')
      if(await old.count())await old.evaluate(el=>el.dataset.prev='true')
      if(page.url().endsWith('#'+m.path))await old.evaluate(el=>delete el.dataset.prev)
      else await page.goto(url+'#'+m.path)
      await page.locator('.practice-volume canvas[data-quality=fine]:not([data-prev])').waitFor()
    }
    const data=await page.evaluate(async({study,path})=>{
      const el=document.createElement('canvas')
      el.width=344;el.height=222
      const ctx=el.getContext('2d')
      let obj
      if(study){
        obj=document.querySelector('.practice-volume canvas')
      }else{
        obj=new Image()
        obj.src=path.replace('-card.webp','.webp')
        await obj.decode()
      }
      const f=Math.min(el.width/obj.width,el.height/obj.height)
      ctx.drawImage(obj,(el.width-obj.width*f)/2,(el.height-obj.height*f)/2,obj.width*f,obj.height*f)
      return el.toDataURL('image/webp',.8).split(',')[1]
    },{study,path:m.poster})
    writeFileSync('public/'+m.poster,Buffer.from(data,'base64'))
    console.log(m.id,data.length)
  }
}finally{await close()}
