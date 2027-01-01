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
declare module '*?subjects-index' {
  const index:import('./start/terms').Term[]
  export default index
}
declare module '*?subjects-data' {
  const data:import('./start/subjects').Directory
  export default data
}
declare module '*?subjects-lookup' {
  const data:Record<string,string>
  export default data
}
declare module '*?subjects-outline' {
  const data:import('./start/outline').Outline
  export default data
}

declare module '*?digital-index' {
  const index:Pick<import('./digital/book/index').Entry,'id'|'index'|'name'|'lab'|'title'>[]
  export default index
}
declare module '*?subjects-data-cell' { export {default} from '*?subjects-data' }
declare module '*?subjects-data-tissue' { export {default} from '*?subjects-data' }
declare module '*?subjects-data-technique' { export {default} from '*?subjects-data' }
declare module '*?subjects-data-general' { export {default} from '*?subjects-data' }
declare module '*?subjects-data-systems' { export {default} from '*?subjects-data' }
declare module '*?subjects-data-blood' { export {default} from '*?subjects-data' }
declare module '*?subjects-data-viscera' { export {default} from '*?subjects-data' }
declare module '*?subjects-anatomy' {
  const data:ReturnType<typeof import('./human/catalog').buildShelf>
  export default data
}
declare module '*?subjects-systems' {
  const data:ReturnType<typeof import('./human/catalog').systems>
  export default data
}
declare module '*?subjects-materials' {
  const data:Record<string,string>
  export default data
}
