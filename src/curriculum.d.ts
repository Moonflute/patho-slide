declare module '*.md?topics' {
  const topics:import('./catalog').Topic[]
  export default topics
}

declare module '*?menu-all' {
  const data:import('./start/menu').Menu
  export default data
}
declare module '*?menu-slides' { export {default} from '*?menu-all' }
declare module '*?menu-pairs' { export {default} from '*?menu-all' }
declare module '*?menu-stain' { export {default} from '*?menu-all' }
declare module '*?menu-hem' { export {default} from '*?menu-all' }
declare module '*?menu-mol' { export {default} from '*?menu-all' }
declare module '*?menu-models' { export {default} from '*?menu-all' }
declare module '*?menu-practice' { export {default} from '*?menu-all' }
