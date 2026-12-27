import {readFileSync} from 'node:fs'
import {defineConfig} from 'vite'
import {commonMasks} from './scripts/release-index.mjs'
import {parsePlan} from './src/catalog.ts'
import {isMode} from './src/start/index.ts'
import {buildMenus,menuFor} from './src/start/menu.ts'
import {buildSubjects} from './src/start/subjects.ts'

let lastPlan=''
let menus:ReturnType<typeof buildMenus>|undefined
let subjects:ReturnType<typeof buildSubjects>|undefined

// Keep assets and the rendering worker relative to the document on project Pages.
export default defineConfig({
  base: './',
  define: {__sharedRegionMasks:JSON.stringify(commonMasks)},
  plugins: [{
    name: 'curriculum',
    enforce: 'pre',
    // Ship the index, excluding the surrounding planning and audit text.
    // Keep the markdown as the only source, including in the dev server.
    load(id){
      const [path,query]=id.split('?')
      if(!path.endsWith('/PLAN.md')||!query)return
      if(query!=='topics'&&!query.startsWith('menu-')&&!query.startsWith('subjects-'))return
      this.addWatchFile(path)
      const text=readFileSync(path,'utf8')
      const topics=parsePlan(text)
      if(!topics.length)throw Error('No exercises in PLAN.md')
      if(query==='topics')return 'export default '+JSON.stringify(topics)
      if(!menus||lastPlan!==text){
        menus=buildMenus(topics)
        subjects=undefined
        lastPlan=text
      }
      if(query==='subjects-index'||query==='subjects-data'||query==='subjects-lookup'){
        subjects??=buildSubjects(topics,menus.all)
        return 'export default '+JSON.stringify(subjects[query.slice(9) as keyof typeof subjects])
      }
      const name=query.slice('menu-'.length)
      if(name!=='all'&&!isMode(name))throw Error('Unknown directory '+name)
      return 'export default '+JSON.stringify(menuFor(menus,name))
    },
  },{
    name: 'preload-start',
    apply: 'build',
    // Only a start route needs the task selector. Begin fetching its
    // module and styles while React loads. Keep all deep links independent.
    transformIndexHtml(_html, { bundle }) {
      const chunks=Object.values(bundle??{}).filter(chunk=>chunk.type==='chunk')
      function resources(ending:string,prior:string[]=[]){
        const entry=chunks.find(chunk=>chunk.facadeModuleId?.endsWith(ending))
        if(!entry)return []
        const paths=[entry.fileName,...entry.imports,...(entry.viteMetadata?.importedCss??[])]
        return paths.filter(path=>!_html.includes('./'+path)&&!prior.includes(path))
      }
      const start=resources('/start/Start.tsx')
      if(!start.length)return
      const browse=resources('/start/Browse.tsx',start)
      const lists=Object.fromEntries(chunks.flatMap(chunk=>{
        const name=chunk.facadeModuleId?.split('/PLAN.md?menu-')[1]
        return name&&isMode(name)?[[name,chunk.fileName]]:[]
      }))
      const cut=resources('/cut/Desk.tsx')
      const digital=resources('/start/Digital.tsx',start)
      const subject=resources('/start/SubjectView.tsx',start)
      const guide=resources('/tour/Tours.tsx',start)
      const review=resources('/recall/ReviewBoard.tsx',start)
      const preload = `if(!location.hash||location.hash==='#start'||location.hash.startsWith('#start/')||location.hash.startsWith('#cut/')){
  const isCut=location.hash.startsWith('#cut/')
  const key=isCut?'':location.hash.split('/')[1]
  const list=${JSON.stringify(lists)}[key]
  const paths=isCut?${JSON.stringify(cut)}:${JSON.stringify(start)}
  if(key==='digital')paths.push(...${JSON.stringify(digital)})
  if(key==='topic')paths.push(...${JSON.stringify(subject)})
  if(typeof list==='string')paths.push(list,...${JSON.stringify(browse)})
  if(key==='guide')paths.push(...${JSON.stringify(guide)})
  if(key==='review')paths.push(...${JSON.stringify(review)})
  for(const path of paths){
    const link=document.createElement('link')
    link.rel=path.endsWith('.js')?'modulepreload':'preload'
    link.as=path.endsWith('.js')?'script':'style'
    link.crossOrigin=''
    link.href='./'+path
    document.head.appendChild(link)
  }
}`
      return [{ tag: 'script', children: preload, injectTo: 'head' }]
    },
  }],
  build: {
    rolldownOptions: {
      output: { codeSplitting: { groups: [
        { name: 'icons', test: /node_modules\/lucide-react\// },
        { name: 'engine', test: /node_modules\/three/ },
        { name: 'react', test: /node_modules\/(?:react|react-dom|scheduler)\// },
      ] } },
    },
  },
})
