import outline from '../../PLAN.md?subjects-outline'
import {loadView} from '../loadView'
import type {Directory} from './subjects'
import type {Props} from './SubjectView'
import {contents} from './volume'

const titles=contents(outline)
export const subjectFor=(key:string)=>titles.get(key)
function volume(load:()=>Promise<{default:Directory}>){
  return loadView<Props>(async()=>{
    const [{default:View},{default:data}]=await Promise.all([import('./SubjectView'),load()])
    return {default:props=><View {...props} data={data}/>}
  },<p role="status" className="sh-busy">주제 자료를 여는 중…</p>)
}
const pages={
  cell:volume(()=>import('../../PLAN.md?subjects-data-cell')),
  tissue:volume(()=>import('../../PLAN.md?subjects-data-tissue')),
  technique:volume(()=>import('../../PLAN.md?subjects-data-technique')),
  general:volume(()=>import('../../PLAN.md?subjects-data-general')),
  blood:volume(()=>import('../../PLAN.md?subjects-data-blood')),
  viscera:volume(()=>import('../../PLAN.md?subjects-data-viscera')),
  systems:volume(()=>import('../../PLAN.md?subjects-data-systems'))
}
export function pageFor(subject:ReturnType<typeof subjectFor>){
  return pages[subject?.volume as keyof typeof pages]??pages.systems
}
