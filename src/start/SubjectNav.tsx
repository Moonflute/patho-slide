import {ChevronRight,FolderOpen} from 'lucide-react'
import menu from '../../PLAN.md?menu-all'
import terms from '../../PLAN.md?subjects-index'
import {matchTerms} from './terms'
import Browse,{type Props} from './Browse'

// Share one lazy entry for both indexes. On a cold connection the large
// search payload now starts with the view instead of waiting behind its icons.
export default function SearchResults(props:Props){
  const matches=matchTerms(terms,props.query)
  return <>
    {matches.length>0&&<div className="su-matches"><strong><FolderOpen/>바로가기</strong>
      {matches.map(({path,label,exact})=><button key={path} data-exact={exact} onClick={()=>props.go(path)}>{label}<ChevronRight/></button>)}
    </div>}
    <Browse {...props} menu={menu} suggested={!!matches.length}/>
  </>
}
