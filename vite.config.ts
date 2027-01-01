import {fileURLToPath} from 'node:url'
import {materialIndex} from './src/start/focus.ts'
import {buildTerms} from './src/start/terms.ts'
import {readFileSync} from 'node:fs'
import {defineConfig} from 'vite'
import {commonMasks} from './scripts/release-index.mjs'
import {parsePlan} from './src/catalog.ts'
import {isMode} from './src/start/index.ts'
import {menuModule} from './src/start/menuModule.ts'
import {buildMenus,menuFor} from './src/start/menu.ts'
import {contents} from './src/digital/book/index.ts'
import {buildShelf,systems} from './src/human/catalog.ts'
import {volumeFor} from './src/start/volume.ts'
import {buildSubjects} from './src/start/subjects.ts'

let lastPlan=''
let menus:ReturnType<typeof buildMenus>|undefined
let subjects:ReturnType<typeof buildSubjects>|undefined

// Keep assets and the rendering worker relative to the document on project Pages.
export default defineConfig({
  base: './',
  define: {__sharedRegionMasks:JSON.stringify(commonMasks)},
  plugins: [{
    // Let the main thread and the optional WebGL module worker use the same
    // hashed Three.js file. Vite's default independent worker build would
    // download and store a second copy when switching from cells to tissue.
    name:'shared-model-worker',
    enforce:'pre',
    apply:'build',
    resolveId(id,importer){
      if(id==='./modelWorker.ts?worker&url'&&importer?.endsWith('/src/modelEngine.ts'))return '\0model-worker-url'
    },
    load(id){
      if(id!=='\0model-worker-url')return
      const source=fileURLToPath(new URL('./src/modelWorker.ts',import.meta.url))
      const ref=this.emitFile({type:'chunk',id:source,name:'modelWorker'})
      return 'export default import.meta.ROLLUP_FILE_URL_'+ref
    }
  },{
    name: 'curriculum',
    enforce: 'pre',
    // Ship the index, excluding the surrounding planning and audit text.
    // Keep the markdown as the only source, including in the dev server.
    load(id){
      const [path,query]=id.split('?')
      if(!path.endsWith('/PLAN.md')||!query)return
      if(query==='digital-index')return 'export default '+JSON.stringify(contents.map(({id,index,name,lab,title})=>({id,index,name,lab,title})))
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
      if(query.startsWith('subjects-')){
        subjects??=buildSubjects(topics,menus.all)
        if(query==='subjects-materials')return 'export default '+JSON.stringify(materialIndex(subjects))
        if(query==='subjects-index')return 'export default '+JSON.stringify(buildTerms(subjects.outline,subjects.index,topics))
        if(query==='subjects-anatomy')return 'export default '+JSON.stringify(buildShelf(subjects.outline))
        if(query==='subjects-systems')return 'export default '+JSON.stringify(systems(subjects.outline))
        if(query.startsWith('subjects-data-'))
          return 'export default '+JSON.stringify(volumeFor(subjects,query.slice('subjects-data-'.length)))
        return 'export default '+JSON.stringify(subjects[query.slice(9) as keyof typeof subjects])
      }
      const name=query.slice('menu-'.length)
      if(name!=='all'&&!isMode(name))throw Error('Unknown directory '+name)
      return menuModule(menuFor(menus,name))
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
      const preload = `if(!location.hash||location.hash==='#start'||location.hash==='#atlas'||location.hash.startsWith('#atlas/index/')||location.hash.startsWith('#start/')||location.hash.startsWith('#cut/')){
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
        // These five shared icons all appear in the first directory view.
        // Keep the rest of the workstation icons with the tools that use them.
        { name: 'navigation', test: /node_modules\/lucide-react\/dist\/esm\/icons\/(?:arrow-right|chevron-right|external-link|layers|x)\.mjs$/ },
        // These tiny dependencies are shared by all catalogues. Keep one
        // request for controls, local favourites, search and thumbnails.
        { name: 'catalogue', test: /(?:node_modules\/lucide-react\/dist\/esm\/icons\/(?:columns-2|grid-2x2|library-big|star)\.mjs|src\/(?:useThumbnails|normalize|studio\/storage)\.ts)$/ },
        // Avoid a request per small icon when opening an image pair.
        { name: 'inspection', test: /node_modules\/lucide-react\/dist\/esm\/icons\/(?:arrow-up-right|dna|eye|eye-off|flask-conical)\.mjs$/ },
        { name: 'image-tools', test: /node_modules\/lucide-react\/dist\/esm\/icons\/(?:arrow-left-right|check|crosshair|link-horizontal|link-horizontal-off|locate-fixed|rotate-ccw|rotate-cw|settings-2|trash|maximize-2|plus|scan)\.mjs$/ },
        { name: 'engine', test: /node_modules\/three/ },
        { name: 'react', test: /node_modules\/(?:react|react-dom|scheduler)\// },
      ] } },
    },
  },
})
