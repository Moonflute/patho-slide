import {chapters,type Chapter} from './topics.ts'

import {investigationRows} from './investigations.ts'

const core=[
  ['gastritis','stomach','전정부와 체부의 염증','염증이 모인 층과 남은 위샘','H. pylori Helicobacter 위염 헬리코박터 자가면역 위축 autoimmune gastritis'],
  ['atrophy','stomach','위축과 가성유문샘 화생','체부의 위샘과 신경내분비세포','autoimmune pseudopyloric metaplasia MUC6 chromogranin A ECL CgA 자가면역 위염'],
  ['metaplasia','stomach','장상피화생','솔가장자리와 세포 사이 점액','완전형 불완전형 intestinal metaplasia goblet PAS Alcian blue HID 술잔세포'],
  ['pyloric','stomach','유문샘종','샘의 분지와 점액의 분포','PGA pyloric gland adenoma MUC6 MUC5AC 점막'],
  ['dysplasia','stomach','저등급과 고등급 이형성','핵의 극성과 샘의 복잡성','LGD HGD dysplasia 이형성증 위선종 위암'],
  ['amacr','stomach','이형성의 AMACR','강도와 분포만으로 등급을 정할 수 있을까','p504s adenocarcinoma dysplasia 암종 면역염색'],
  ['branching','stomach','점막 표면 아래의 샘','일반 관상형과 옆으로 뻗는 샘','crawling type CRA tubular adenocarcinoma gastric cancer 위암 관상선암'],
  ['cohesion','stomach','세포 응집성','샘과 반지세포 모양의 낱세포','poorly cohesive signet ring PCC 인환세포 미만형 위암 저응집암'],
  ['fgfr','stomach','저응집암의 FGFR2','형태, 단백질 발현과 유전자 증폭','FGFR2 IHC amplification PCC poorly cohesive carcinoma 위암'],
  ['interstitium','kidney','사구체와 간질','세뇨관 사이에 모인 세포','AIN acute interstitial nephritis 신염 호산구 신세관 세관사이질'],
  ['papillary','kidney','유두 구조의 범위','작은 결절과 유두상 신세포암','papillary adenoma RCC PRCC MET 선종 신장암'],
  ['met','kidney','유두상 병변과 유전 소견','같은 사례의 IHC, FISH와 MET','HPRCC trisomy 7 17 CEP7 AMACR CK7 유전성 생식세포 변이'],
  ['clear','kidney','투명세포형 신세포암','세포질과 CAIX의 막 염색','clear cell RCC CA9 VHL MET 투명세포암 신장암'],
  ['oncocytic','kidney','호산성 종양의 핵','종양세포종과 혐색소성 신세포암','oncocytoma chromophobe E-chRCC 과립 세포질 신장암'],
  ['ck7','kidney','호산성 종양의 CK7','드문 세포와 미만성 염색','oncocytoma chromophobe RCC KIT CD117 IHC'],
  ['lot','kidney','저등급 종양세포성 종양','CK7과 CD117을 함께 읽기','low-grade oncocytic tumor LOT chromophobe KIT 호산성 종양'],
  ['mastitis','breast','육아종성 유방염','육아종과 호중구의 위치','granulomatous mastitis inflammation histiocyte 염증 조직구'],
  ['columnar','breast','원주세포의 층','한 층의 상피와 내강 돌출','columnar cell change hyperplasia CCH CCC 과형성 원주세포변화'],
  ['flat-atypia','breast','편평상피 비정형','핵의 균일성과 상피의 다리','FEA ADH AIDEP flat epithelial atypia 비정형 관증식증'],
  ['ducts','breast','관 안의 증식','서로 다른 세포와 단조로운 세포','UDH ADH usual atypical ductal hyperplasia 통상형 비정형 유관 과형성'],
  ['extent','breast','ADH와 저등급 DCIS','비슷한 핵을 볼 때 필요한 범위 정보','atypical ductal hyperplasia low-grade in situ 상피내암 관내암'],
  ['sampling','breast','생검과 절제 표본 ①','국소 비정형에서 확인한 관내 병변','core biopsy excision focal ADH DCIS 관상피내암 생검 절제'],
  ['sampling-two','breast','생검과 절제 표본 ②','내강의 돌기와 체모양 배열','core biopsy excision ADH DCIS cribriform 유방암'],
  ['sampling-three','breast','생검과 절제 표본 ③','유관의 바깥쪽을 다시 보기','core biopsy excision focal ADH IDC invasive ductal carcinoma 침윤성 유방암'],
  ['thyroiditis','thyroid','하시모토 갑상샘염','소포와 림프소절의 구분','Hashimoto thyroiditis lymphoid germinal center Hürthle 림프구 허들세포'],
  ['reactive','thyroid','반응성 변화','그레이브스병과 육아종성 염증','Graves hyperplasia granulomatous thyroiditis giant cells 거대세포'],
  ['follicles','thyroid','둘러싸인 소포성 종양','소포샘종과 NIFTP','encapsulated follicular adenoma neoplasm 여포선종 피막 비침습'],
  ['papillae','thyroid','유두 구조가 보일 때','소포샘종의 돌출과 유두암','papillary carcinoma adenoma PTC papilla nuclear 갑상샘암'],
  ['capsule','thyroid','피막 침윤과 모방 소견','피막을 통과하나, 시술 흔적인가','FNA granulation capsular invasion mushrooming 세침흡인 육아조직'],
  ['vessels','thyroid','혈관 침윤의 근거','혈관 벽, 내피와 종양의 관계','angioinvasion CD31 CD61 thrombus 혈전 색전'],
  ['encapsulated','thyroid','소포형 유두암','피막의 경계와 종양의 핵','minimally invasive EFVPTC follicular variant 핵소견 PTC'],
  ['fibrosis','pancreas','만성 췌장염','샘꽈리 위축과 섬유화','chronic pancreatitis acini fibrosis 소엽'],
  ['panin','pancreas','관내 상피내종양','평탄한 상피와 작은 돌기','PanIN grade low papillary 상피내 신생물 전구 병변 췌장암'],
  ['panin-high','pancreas','고등급 PanIN','핵의 층화와 극성 소실','pancreatic intraepithelial neoplasia low high 이형성 전구 병변'],
  ['ipmn','pancreas','점액성 유두의 형태','위형과 장형의 유두 길이','IPMN intraductal papillary mucinous neoplasm 관내 유두상 점액종양 MUC5AC'],
  ['ipmn-grade','pancreas','복잡한 관내 유두','췌담도형과 점액 염색','IPMN high grade pancreatobiliary MUC1 MUC5AC 이형성'],
  ['mcn','pancreas','점액성 낭성 종양','상피 바로 아래의 기질','MCN mucinous cystic neoplasm ovarian stroma 난소형 기질 낭종'],
  ['invasion','pancreas','관내 증식과 침윤','기존 관의 안과 밖','IPMN PDAC pancreatic ductal adenocarcinoma 관선암 선암 췌장암'],
  ['egfr-control','lung','EGFR 염색 대조','음성·양성 대조와 판독 한계','E746 A750 exon 19 deletion EGFR lung cancer adenocarcinoma 폐암 대조군']
] as const satisfies ReadonlyArray<readonly [string,Chapter,string,string,string]>
const syllabus=[...core,...investigationRows]
export type Course=typeof syllabus[number][0]
export const comparisons=syllabus.map(([id,organ,name,sub,words])=>{
  const [title,scan,...aliases]=chapters[organ]
  return {id,organ,title:title+' · '+name,sub,tags:[words,scan,organ,...aliases].join(' ')}
})
export function findCase(id:string){return comparisons.find(row=>row.id===id)}
