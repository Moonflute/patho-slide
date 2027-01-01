import Resident,{type Props} from '../Resident'
import {bloodTerms} from '../marrow/dictionary'
import Hematology from '../marrow/Hematology'

export default function BloodPage(props:Props){
  const key=props.path.split('/')[2]
  const subject='start/topic/'+(key?.startsWith('pbc-')?key.slice(4):'HEM-03')
  return <Resident {...props} name="혈액·골수" list="hem" items={bloodTerms} subject={subject}>
    {jump=><Hematology id={key} go={props.go} jump={id=>jump('hem',id)}/>}
  </Resident>
}
