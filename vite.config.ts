import { defineConfig } from 'vite'

// Keep assets and the rendering worker relative to the document on project Pages.
export default defineConfig({
  base: './',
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
