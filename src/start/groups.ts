import type {Mode} from './index.ts'
import {rotationTitle} from '../crypt/directory.ts'
import {tissueTitle} from '../sections/directory.ts'

export const interpretation='검사 판독',structure='분자 3D',retry='다시 풀기'
export const lesions='병변 전체',starred='즐겨찾기'
export const reference='정상 참고'
export const imaging='실제 영상·단면',simulated='모의 절단',precision='정밀 모형'
export const organStudy='장기별 비교',singleStain='염색 원리',followUp='같은 증례의 검사'
export const marrowCase='골수 증례',marrowFeature='골수 소견'
export const readPair='정상과 병변',compare='증례 비교'

// A single primary group per row. On the slide page the star is an extra
// filter. Detailed classifications stay available inside larger groups.
export const groups:Record<Mode,string[]>={
  slides:[reference,lesions,starred],
  pairs:[readPair,compare,interpretation],
  models:['장기 해부',imaging,precision,simulated,'혈액도말','조직 도해'],
  stain:[organStudy,singleStain,followUp],
  hem:['말초혈액',marrowCase,marrowFeature],
  mol:[interpretation,structure,retry],
  practice:[]
}
export const routes:Partial<Record<Mode,Record<string,string>>>={
  models:{measured:imaging,gross:'장기 해부',virtual:simulated,fine:precision,diagrams:'조직 도해',blood:'혈액도말'},
  pairs:{read:readPair,cases:compare,lab:interpretation},
  stain:{compare:organStudy,principles:singleStain,specimen:followUp},
  hem:{peripheral:'말초혈액',cases:marrowCase,cells:marrowFeature},
  mol:{lab:interpretation,'3d':structure},
  slides:{normal:reference,lesion:lesions,stars:starred}
}
export function modelGroup(type:string){
  if(type===rotationTitle||type===tissueTitle||type==='연속 단면'||type==='세포 EM')return imaging
  if(type==='정밀 해부')return precision
  if(type==='대장 기초'||type==='장기·병변'||type==='세포·조직')return simulated
  return type
}
export const hints:Record<string,string>={
  [imaging]:'단면을 넘기거나 공개된 3D 영상을 돌려 보세요. 각 자료에 촬영법과 복원 범위가 표시됩니다.',
  [precision]:'장기와 세포의 미세 구조를 입체 모형에서 분리해 보세요.',
  [simulated]:'모형의 절단 방향과 깊이를 바꾸면서 모의 절편을 비교하세요.',
  '장기 해부':'장기를 돌리고 구조를 선택하거나 단면을 옮겨 보세요.',
  '조직 도해':'2D 도해에서 구조를 선택해 위치와 이름을 확인하세요.',
  '혈액도말':'도말 사진에서 관찰한 모양과 그 윤곽을 참고한 모형을 비교하세요.',
  [readPair]:'왼쪽은 정상 참고, 오른쪽은 병변입니다. 두 표본의 같은 폭을 비교하세요.',
  [compare]:'두 시야에서 근거를 직접 표시하고 관찰 예시와 대조하세요.',
  [interpretation]:'사진을 비교해 답을 고르면 해설과 다음 검사를 볼 수 있습니다.',
  [structure]:'분자를 회전하고 결합 부위와 기전을 확인하세요.',
  [retry]:'물음표가 표시된 단계를 다시 풀어 보세요.',
  '말초혈액':'세포별 사진 40장과 회전 모형을 비교하세요.',
  [marrowCase]:'증례의 여러 시야를 살펴보세요. 사진 한 장으로 진단을 정할 수 없습니다.',
  [marrowFeature]:'세포 형태, 성숙도, 인공물과 판독이 갈린 예시를 비교하세요.',
  [followUp]:'같은 코어 또는 같은 증례의 다른 절편을 비교하세요.'
}
