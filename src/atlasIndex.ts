import {tileFile} from './tileFile.ts'
import {scans,type ScanKey} from './wsi.ts'
import {isStudy} from './foundations.ts'
import {hasVolume} from './practical.ts'
import {isOrgan} from './atlasCatalog.ts'
import {specimens} from './sculptCatalog.ts'
import type {Topic} from './catalog.ts'

export function windowTiles(key:ScanKey,um:number,point:number) {
  const scan=scans[key]
  // Keep around 800 native pixels across a field. The colon scan has
  // a finer base level and needs no additional detail layer.
  const down=key==='colon'&&um===800?2:0
  const step=key!=='colon'&&um<=300?128:512*2**down
  const [cx,cy]=scan.points[point]
  const w=um/scan.mpp,h=w*.6,left=cx-w/2,top=cy-h/2
  const tiles=[]
  for(let row=Math.max(0,Math.floor(top/step));row*step<Math.min(scan.height,top+h);row++){
    for(let col=Math.max(0,Math.floor(left/step));col*step<Math.min(scan.width,left+w);col++){
      const src='./wsi/'+key+'/'+tileFile(key,(step===128?'detail':scan.maxLevel-down)+'/'+row+'/'+col)
      tiles.push({src,style:{left:(col*step-left)/w*100+'%',top:(row*step-top)/h*100+'%',
        width:Math.min(step,scan.width-col*step)/w*100+'%',height:Math.min(step,scan.height-row*step)/h*100+'%'}})
    }
  }
  return tiles
}
export function modelList(topics:Topic[]) {
  const list=[]
  for(const t of topics){
    const id=t.id,study=isStudy(id)
    if(study&&!hasVolume(id))continue
    const precise=!!specimens[id]||id==='L-06'
    const type=study?'세포·조직':isOrgan(id)||id==='GI-01'||id==='GI-02'?'장기·병변':'대장 기초'
    const path=study?'volume/'+id:precise?'model/'+id:id
    const poster=precise?(study?'L-06-0':id)+'-sculpt':study?id+'-practice':(isOrgan(id)?id:'colon-normal')+'-3d'
    list.push({...t,type,path,precise,poster:'./specimens/'+poster+'-card.webp'})
  }
  return list.sort((a,b)=>Number(b.precise)-Number(a.precise))
}

export const staining:Record<string,[string,string]>={
  alc:['산성 점액과 PAS 반응 물질','술잔세포의 산성 점액은 청색입니다. 두 반응이 겹치면 보라색이 됩니다. 표본의 채취 위치와 술잔세포 형태도 확인합니다.'],
  pas:['당질 · 점액과 기저막','기저막의 자홍색을 기준으로 봅니다. 글리코겐도 양성이므로 필요하면 디아스타아제 처리 전후 소실 여부를 대조합니다.'],
  '9':['콜라겐과 근육','문맥역의 콜라겐이 대조가 됩니다. 교량 형성 여부를 저배율로 확인하고 절편 가장자리의 압착을 구분합니다.'],
  ret:['세망섬유 골격','정상 간세포판을 감싸는 가는 검은 선과 비교합니다. 국소 소실만으로 간세포암을 진단할 수 없습니다.'],
  iron:['저장 철 · Perls','양성 대조의 푸른 과립을 확인합니다. 간세포와 쿠퍼세포 중 어디에 쌓이는지, 소엽 내 분포가 어떤지 기록합니다.'],
  pas2:['진균 세포벽','진균 양성 대조와 함께 자홍색 구조의 형태를 봅니다. PAS에 염색되는 점액·음식물과 구분하고 상피 침범을 살핍니다.'],
  ihc:['p16 · 핵과 세포질','연속적인 강한 신호와 산재된 신호를 구분합니다. 자궁내막 장액성 암종도 미만성 양성일 수 있어 HPV 감염으로 단정할 수 없습니다.'],
  her:['HER2 · 세포막','대조 표본의 강도와 침윤 성분의 완전한 막 신호, 비율을 평가합니다. 세포질 신호를 제외하고 장기별 판정 지침을 적용합니다.'],
  ck:['상피 중간섬유 · 세포질','인접 정상 상피가 대조입니다. 양성은 상피 분화를 지지하지만 일부 비상피성 종양도 발현할 수 있습니다.'],
  if:['면역 침착 · 표피진피 경계','선상과 과립상, 세포 사이와 기저막대를 구분합니다. 사용한 항체 종류와 대조를 모르면 색만으로 면역글로불린을 특정할 수 없습니다.'],
  fish:['ERBB2 유전자와 참조 탐침','겹치지 않는 침윤 종양의 핵을 고릅니다. 탐침 범례와 대조를 확인하고 핵 절단에 따른 신호 소실에 유의합니다. 한 시야의 점 개수로 판정하지 않습니다.'],
  sem:['표면 미세구조 · 전자현미경','표면의 섬모 길이와 방향을 봅니다. 일반 조직 염색과 영상 형성 원리가 다르며 단면 내부는 이 사진에서 보이지 않습니다.'],
  pap:['세포질 투명도와 핵 세부','보존이 좋은 요로상피세포에서 핵세포질비, 핵막과 염색질을 봅니다. 변성에 의한 핵 농축을 구별합니다.'],
  congo:['아밀로이드 침착','양성 대조와 함께 편광에서 특징적인 복굴절을 확인해야 합니다. 일반광의 붉은 색조만으로 물질의 종류를 확정하지 않습니다.'],
}
