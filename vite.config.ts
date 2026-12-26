import { defineConfig } from 'vite'

// Keep assets and the rendering worker relative to the document on project Pages.
export default defineConfig({
  base: './',
  plugins: [{
    name: 'preload-start',
    apply: 'build',
    // Only a start route needs the task selector. Begin fetching its
    // module and styles while React loads. Keep all deep links independent.
    transformIndexHtml(_html, { bundle }) {
      const start = Object.values(bundle ?? {}).find(c =>
        c.type === 'chunk' && c.facadeModuleId?.endsWith('/start/Start.tsx'))
      if (!start || start.type !== 'chunk') return
      const js = [start.fileName, ...start.imports.filter(name => !_html.includes('./' + name))]
      const css = [...(start.viteMetadata?.importedCss ?? [])]
      const preload = `if(!location.hash||location.hash==='#start'||location.hash.startsWith('#start/')){
  for(const path of ${JSON.stringify([...js,...css])}){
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
