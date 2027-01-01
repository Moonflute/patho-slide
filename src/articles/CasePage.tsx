import Resident,{type Props} from '../Resident'
import {materialPath} from '../materialPath'
import {findCase,comparisons} from '../cases/directory'
import {isInvestigation} from '../cases/investigations'
import CaseViewer from '../cases/CaseViewer'

const cases=comparisons.filter(c=>!isInvestigation(c.id))
const exams=comparisons.filter(c=>isInvestigation(c.id))
export default function CasePage(props:Props){
  const [,,key,...rest]=props.path.split('/')
  const course=findCase(key),exam=isInvestigation(key)
  const subject=materialPath('atlas/cases/'+key)??(course&&'start/topic/'+course.organ)
  const view=course&&rest.length===1&&rest[0].length<=60?rest[0]:''
  return <Resident {...props} name={exam?'검사 판독':'증례 비교'} list={exam?'pairs/lab':'pairs/cases'}
    items={exam?exams:cases} subject={subject} initialTail={view}>
    {(jump,tail,change)=>course&&<CaseViewer id={course.id} jump={jump} go={props.go} tail={tail} link={change}/>}
  </Resident>
}
