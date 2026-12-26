import {specimens} from '../plexus/directory'
import {crypts} from '../crypt/directory'
import {sets} from '../serial/library'
import {series} from './directory'

type Props={link:(path:string)=>void;model:string;path:string}
export function StudyNav({link,model,path}:Props){
  const [mode,k]=path.split('/')
  const active=['volume','tissue','series','crypt','plexus'].includes(mode)?mode+'/'+k:mode==='barrier'?mode:''
  return <select className="td-library" aria-label="단면 영상 선택" title="장기와 세포, 실제 조직 영상 선택"
    value={active} onChange={e=>link(e.target.value)}>
    <option disabled value="">단면 영상 선택</option>
    <optgroup label="모형과 도해" className="td-more">
      <option value={'list/'+model}>장기 해부</option>
      <option value={'units/'+model}>조직 도해</option>
      <option value="cell/33">세포 전자현미경</option>
    </optgroup>
    <optgroup label="인체 조직 3D">
      {series.map(s=><option key={s.id} value={'tissue/'+s.id}>{s.name}</option>)}
    </optgroup>
    <optgroup label="대장 신경총 · 인체 공초점">
      {specimens.map(s=><option key={s.id} value={'plexus/'+s.id}>신경총 · {s.label}</option>)}
    </optgroup>
    <optgroup label="대장샘 · 회전 영상">
      {crypts.map(c=><option key={c.id} value={'crypt/'+c.id}>{c.name}</option>)}
    </optgroup>
    <optgroup label="생쥐 조직 3D"><option value="barrier">사구체 여과장벽</option></optgroup>
    <optgroup label="실제 연속 절편">
      {sets.map(s=><option key={s.id} value={'series/'+s.id}>{s.title}</option>)}
    </optgroup>
    <optgroup label="전산화 단층촬영">
      <option value="volume/brain">뇌 HiP-CT</option><option value="volume/chest">흉부 CT</option>
    </optgroup>
  </select>
}
