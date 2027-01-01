// Public hash URLs also work on static GitHub Pages and when opened in a new
// tab. The old index links lead to a catalogue, never to a random first case.
const indices:Record<string,string>={
  read:'pairs/read',cases:'pairs/cases',hem:'hem',stain:'stain',mol:'mol',models:'models'
}
const landing:Record<string,string>={
  slide:'start/slides',wsi:'start/slides',cut:'start/cuts',lab:'start/cuts',model:'start/models',
  cases:'start/pairs',stain:'start/stain',digital:'start/digital','anatomy/unit':'anatomy/units','anatomy/cell':'anatomy/cells'
}
export function homePath(hash:string){
  const path=hash.replace(/^#/,'').replace(/\/+$/,'')||'start'
  return Object.hasOwn(landing,path)?landing[path]:path
}
// Reject malformed routes before fetching the model renderer. The viewer
// checks actual material IDs against its own data after this shape check.
export const labAddress=(path:string)=>/^(?:[A-Z]+-\d{2}$|(?:diagram|wsi|model|lab|stain|volume|cases)\/)/.test(path)
export const anatomyShelf=(path:string)=>/^anatomy(?:$|\/(?:list|units)(?:\/|$)|\/cells$)/.test(path)
export function collection(path:string):string|undefined{
  if(path==='start'||path.startsWith('start/'))return path.slice(6)
  if(path==='lessons'||path==='atlas'||path==='atlas/index')return 'dictionary'
  if(path.startsWith('atlas/index/'))return 'dictionary/'+path.slice(12)
  if(path.startsWith('atlas/models/'))return 'models/'+path.slice(13)
  if(path.startsWith('atlas/')){
    const section=path.slice(6)
    if(Object.hasOwn(indices,section))return indices[section]
  }
}
export const primary=[
  ['start','홈'],['atlas','병리 사전'],['start/slides','슬라이드'],
  ['anatomy/list','해부 아틀라스'],['start/digital','디지털병리·AI']
] as const
export function sectionForPath(path:string){
  const section=collection(path)
  if(section===''||section?.startsWith('explore/')||section==='search'||section==='help')return 'start'
  if(section==='saved'||section==='review')return 'start/saved'
  if(section==='digital'||section?.startsWith('digital/'))return 'start/digital'
  if(section==='slides'||section?.startsWith('slides/')||path.startsWith('slide/')||path.startsWith('wsi/'))return 'start/slides'
  if(path==='anatomy'||path.startsWith('anatomy/')||section==='models'||section?.startsWith('models/')||section==='cuts'||path.startsWith('cut/'))return 'anatomy/list'
  return 'atlas'
}
export function parentPage(path:string){
  const [area,kind]=path.split('/')
  if(area==='anatomy')return kind==='list'?'start':kind==='unit'?'anatomy/units':kind==='cell'?'anatomy/cells':'anatomy/list'
  if(area==='atlas')return Object.hasOwn(indices,kind)?'start/'+indices[kind]:'atlas'
  if(area==='marrow'||area==='blood')return 'start/hem'
  if(area==='panel')return 'start/stain'
  if(area==='slide'||area==='wsi')return 'start/slides'
  if(area==='cut')return 'start/cuts'
  return 'start'
}
export function destinationName(path:string){
  if(path.startsWith('start/topic/'))return '주제 자료'
  if(path.startsWith('start/digital'))return '디지털병리'
  if(path.startsWith('anatomy/list'))return '장기 목록'
  if(path==='anatomy/cells')return '세포 EM 목록'
  if(path.startsWith('anatomy/units'))return '도해 목록'
  if(path.startsWith('anatomy/'))return '해부 아틀라스'
  if(path==='atlas'||path.startsWith('atlas/index/'))return '전체 목차'
  if(path.startsWith('start/stain'))return '염색·검사'
  if(path.startsWith('start/mol'))return '분자병리'
  if(path.startsWith('start/hem'))return '혈액·골수'
  if(path.startsWith('start/models')||path.startsWith('atlas/models'))return '모델 목록'
  if(path.startsWith('start/pairs'))return '비교 목록'
  if(path.startsWith('start/slides'))return '표본 목록'
  if(path==='start/cuts')return '절단 목록'
  if(path.startsWith('start/saved'))return '내 자료'
  if(path.startsWith('slide/'))return '슬라이드'
  if(path.startsWith('wsi/'))return '모형 대조'
  if(path.startsWith('atlas/read/'))return '정상과 병변'
  if(path.startsWith('atlas/cases/'))return '증례 비교'
  if(path.startsWith('atlas/stain/'))return '염색·검사'
  if(path.startsWith('atlas/hem/'))return '혈액·골수'
  if(path.startsWith('atlas/mol/'))return '분자병리'
  if(path.startsWith('cut/'))return '조직 절단'
  if(path==='start'||path.startsWith('start/explore/'))return '홈'
  return '이전 화면'
}
