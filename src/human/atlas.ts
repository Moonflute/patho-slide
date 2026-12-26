import type {ScanKey} from '../wsi.ts'
import type {Specimen} from '../sculptCatalog.ts'
import {anatomy} from './structure.ts'

type Row=[string,string,string,string,string,string,ScanKey|null,string,number?,number?,number?]
const directory:Row[]=[
  ['large-intestine','대장','Large intestine','소화기','GI-01','b97368','mucosa','맹장과 충수를 찾고 상행결장에서 두 만곡부를 지나 직장으로 이어지는 경로를 따라가세요.',-.2,.08],
  ['small-intestine','소장','Small intestine','소화기','GI-08','c18071','small','십이지장의 네 부분과 공장 및 회장이 차지하는 범위를 구분해 보세요.',.12,-.1],
  ['liver','간','Liver','소화기','HPB-01','8e4840','liver','간문을 기준으로 미상엽과 방형엽의 위치를 살피고 횡격막면과 장측면을 비교하세요.',-.2,-.12],
  ['pancreas','췌장','Pancreas','소화기','HPB-06','c89763','pancreas','머리에서 갈고리돌기의 위치를 확인하고 목과 몸통을 지나 꼬리로 이동하세요.',.11,.23],
  ['stomach','위와 십이지장','Stomach and duodenum','소화기','GI-05','be7662','stomach','분문과 위저부를 찾고 절단해 위주름을 살펴보세요. 외곽은 CT 분할에 따랐고, 위벽 두께와 주름은 학습용으로 재구성했습니다.',-.32,.13],
  ['gastric-vessels','위 혈관','Gastric vessels','소화기','GI-06','bf7a69','stomach','작은굽이를 따라 왼위동맥과 오른위동맥을 구분하세요. 위를 숨기면 그 뒤의 간문맥이 보입니다.',-.24,.25],
  ['esophagus','식도와 종격동','Esophagus and mediastinum','소화기','GI-04','a66555','esophagus','기관 뒤에 있는 식도가 왼쪽 주기관지와 대동맥활을 지나 가로막 아래 위로 이어지는 위치를 확인하세요.',1.23,.02],
  ['gallbladder','담낭과 담관','Gallbladder and bile ducts','소화기','HPB-04','90a061',null,'담낭에서 담낭관을 지나 간외 담도로 이어지는 경로를 따라가세요. 췌장을 숨기고 췌관과의 관계를 보세요.',.24,.04],
  ['upper-abdomen','상복부 장기','Upper abdominal viscera','소화기','HPB-02','a76754','liver','간과 위를 숨긴 뒤 췌장 뒤를 지나는 비장정맥을 따라가세요. 왼쪽 신장과 비장의 높이도 비교합니다.',-.13,.21],
  ['bowel','소화관의 위치','Gastrointestinal tract','소화기','GI-08','bc7e6c','small','소장과 대장을 번갈아 숨겨 복강 안의 배치를 비교하세요. 접한 장고리는 자동 분할에서 한 덩이로 보일 수 있습니다.',-.23,.06],
  ['omentum','그물막','Omentum','소화기','GI-12','e0b267',null,'얇고 넓게 늘어진 표면을 돌려 보세요. 대망을 구성하는 지방과 중피는 절편에서 확인하세요.'],
  ['mouth','구강·침샘','Oral cavity','두경부','ENT-01','b86b61',null,'혀와 구강저를 기준으로 세 쌍의 주요 침샘이 놓인 방향을 비교하세요.',.48,.14],
  ['palatine-tonsil','왼쪽 구개편도','Palatine tonsil','두경부','ENT-04','a35c68',null,'편도의 외형을 돌려 보고 조직 실습에서 상피와 림프소절의 관계를 확인하세요.'],
  ['nasal-cavity','코안 뼈구조','Nasal cavity','두경부','ENT-05','d8c9aa',null,'위턱뼈를 좌우로 숨기고 정중선의 보습뼈와 벌집뼈, 양쪽 아래코선반을 살펴봅니다.',-.48,-.25],
  ['larynx','후두연골','Larynx','두경부','ENT-06','d1bca2',null,'갑상연골 뒤쪽에서 피열연골을 찾고 아래쪽 윤상연골과의 관계를 살펴보세요.',.38,.16],
  ['eye','왼쪽 안구','Eye','두경부','EYE-03','d1b9a9',null,'처음에는 결막·각막·방수를 숨깁니다. 모두 표시한 뒤 시상면으로 잘라 수정체와 망막의 위치를 비교해 보세요.',.29,.057],
  ['thyroid','갑상샘과 기관','Thyroid gland','내분비','EN-01','a64e46','thyroid','양쪽 엽을 잇는 협부와 기관의 관계를 확인하세요. 목의 혈관 위치는 자동 분할에서 일부 생략될 수 있습니다.',.27,.13],
  ['pituitary','뇌하수체와 시신경교차','Pituitary gland','내분비','EN-03','c58268',null,'뇌하수체와 그 위쪽 시신경교차를 구분한 뒤, 안장 위로 자라는 종괴가 시야에 미칠 영향을 생각해 보세요.',-.65,-.17],
  ['adrenal','부신과 신장 혈관','Adrenals and renal vessels','내분비','EN-04','d39e48',null,'양쪽 부신을 찾고 뒤쪽에서 부신정맥을 비교하세요. 오른쪽은 하대정맥, 왼쪽은 왼쪽 신정맥으로 이어집니다.',.11,.15],
  ['trachea','기관','Trachea','흉부','TH-01','ba8d77',null,'뒤쪽에서 기관연골이 벌어지는 곳을 찾고 분기부의 기관용골을 살펴보세요.',.45,.05],
  ['main-bronchus','주기관지','Main bronchi','흉부','TH-01','bf9077',null,'좌우 주기관지의 방향과 길이, 연골의 분포를 비교하세요.',.1,.05],
  ['lung','폐와 기관지','Lungs','흉부','TH-03','ba737d','lung','엽기관지를 분리하고 구역기관지의 분지와 기관지폐구역의 관계를 확인하세요.',-.22,.02],
  ['lung-ct','폐엽과 종격동','Thorax · CT','흉부','TH-03','b97474','alveoli','폐엽을 하나씩 숨겨 기관지와 폐혈관을 보세요. 같은 증례의 폐선암과 참고 조직 절편을 별도로 관찰할 수 있습니다.',-.21,.08],
  ['aorta','대동맥과 주요 가지','Aorta','흉부','CV-01','b74136',null,'오름대동맥에서 활과 내림대동맥으로 이동한 뒤 복강동맥과 양쪽 신동맥의 분지를 확인하세요.',-.37,.09],
  ['heart','심장','Heart','흉부','CV-03','a04f46',null,'심실중격을 기준으로 양쪽 심실의 벽을 비교하세요. 판막과 유두근의 위치를 분리해 살펴보세요.',.32,.13],
  ['mammary-gland','왼쪽 유방 내부','Mammary gland','흉부','BR-01','dba276','breast','지방조직을 숨긴 뒤 유선엽과 유관계가 이어지는 방향을 확인하세요.',.48,.12],
  ['kidney','왼쪽 신장','Kidney','비뇨·남성','GU-01','a54f43','kidney','피막과 피질을 차례로 숨깁니다. 신추체 끝의 신유두가 신문 쪽을 향하는지 살펴보세요.',-.32,.13],
  ['renal-pelvis','왼쪽 신우','Renal pelvis','비뇨·남성','GU-04','d3a080',null,'신우의 방향과 형태를 확인하고 요관 모형에서 신배와 이어지는 위치를 살펴보세요.'],
  ['ureter','왼쪽 요관·신배','Ureter and calyces','비뇨·남성','GU-04','cd9879',null,'소신배에서 대신배와 신우를 지나 요관으로 이어지는 경로를 살펴보세요.'],
  ['urinary-bladder','방광','Urinary bladder','비뇨·남성','GU-05','bc776d','bladder','후면에서 두 요관구를 찾고 방광삼각과 방광목이 만나는 부분을 확인하세요.',.27,.22],
  ['testis','고환과 부고환','Testis and epididymis','비뇨·남성','AND-03','d6ae81',null,'뒤쪽에서 부고환의 머리와 몸통, 꼬리의 방향을 살펴보세요. 작은 관 자체는 조직 실습에서 보세요.',2.72,.25],
  ['spermatic-duct','정관과 정낭','Ductus deferens','비뇨·남성','AND-04','d6ae81',null,'부고환의 꼬리에서 정관을 따라가 정낭과 만나는 방향을 살펴보세요. 표시되는 것은 내부 구조의 외형입니다.',.45,.29],
  ['prostate','전립샘','Prostate','비뇨·남성','AND-01','c68b82','prostate','말초대와 이행대의 분포를 비교하세요. 이행대의 결절성 과형성과 말초대 호발 암종을 떠올려 보세요.',.1,.25],
  ['uterus','자궁','Uterus','여성·태반','GYN-02','b45f5d','uterus','자궁저부와 체부에서 하부, 내자궁구와 외자궁구로 이어지는 축을 확인하세요.',.17,.26],
  ['fallopian-tube','왼쪽 난관','Uterine tube','여성·태반','GYN-04','c37a6d',null,'좁은 협부와 넓은 팽대부, 복강으로 열린 깔때기와 난관채를 구분하세요.'],
  ['ovary','왼쪽 난소','Ovary','여성·태반','GYN-05','d3a888','ovary','난소의 외형을 회전한 뒤 절편 실습에서 피질과 난포를 찾아보세요.'],
  ['placenta-full-term','만삭 태반','Term placenta','여성·태반','GYN-07','984c56',null,'융모막판과 기저판을 구분하고 제대혈관과 태반혈관의 위치를 확인하세요.',.11,.07],
  ['lymph-node','장간막 림프절','Mesenteric lymph node','혈액·림프','HEM-01','bb817b',null,'피막을 숨기고 림프소절과 T세포 영역, 수질의 차이를 확인하세요. 수입림프관과 수출림프관의 위치를 비교합니다.',.18,.25],
  ['spleen','비장','Spleen','혈액·림프','HEM-04','824358','spleen','비장문을 찾고 위면, 신장면, 결장면과 횡격막면의 굴곡을 살펴보세요.',.2,.1],
  ['thymus','흉선','Thymus','혈액·림프','HEM-05','c79287',null,'좌우 흉선엽을 분리해 길이와 모양을 살펴보세요. 조직 단위에서 피질과 수질을 구분합니다.'],
  ['brain','뇌','Brain','신경계','CNS-01','d5b49c','cortex','뇌량과 제3뇌실을 먼저 찾고 시상, 꼬리핵, 해마의 위치를 서로 비교하세요.',-.6,.16],
  ['spine','경추와 상부 흉추','Cervicothoracic spine','신경계','CNS-03','d7c4a6',null,'가로면 절단 후 척추관과 척수의 위치를 확인하세요. 고리뼈와 중쇠뼈의 모양을 비교하세요.',.58,-.19],
  ['spinal-cord','척수','Spinal cord','신경계','CNS-03','d7baa0',null,'경수부터 천수까지 분절을 따라가며 굵기 변화를 살펴보세요. 분절명은 척추뼈 높이와 다릅니다.'],
  ['skin','손·손목 피부','Skin surface','피부·근골격','SK-01','ca9278','skin','손 부위에서 잘라낸 표면 형태입니다. 피부층의 구성은 조직 단위에서 살펴보세요.'],
  ['knee','왼쪽 무릎','Knee joint','피부·근골격','MSK-02','dec29e',null,'대퇴골과 경골이 만나는 곳으로 확대해 관절연골과 인대 부착부를 확인하세요.'],
  ['pelvis','골반뼈','Pelvis','피부·근골격','MSK-01','dfc09a',null,'치밀뼈를 숨기고 해면뼈가 차지하는 공간과 천골의 위치를 구분하세요.'],
  ['sternum','흉골','Sternum','피부·근골격','MSK-01','e0c69f',null,'흉골의 앞뒤 굽이와 가쪽 경계를 돌려가며 관찰하세요.'],
  ['manubrium','흉골병','Manubrium','피부·근골격','MSK-01','dec2a1',null,'위쪽의 목아래패임과 양옆에서 쇄골이 만나는 위치를 구분하세요.'],
]

const bone='d4c4aa',cartilage='b9c1ba'
const stains:Record<string,[RegExp,string][]>={
  'stomach':[[/gastric folds/,'d88f79'],[/duodenum/,'cb9a72'],[/esophagus/,'b55e5d'],[/pancreas/,'d9a457']],
  'gastric-vessels':[[/duodenum/,'c59576'],[/celiac/,'b2453a']],
  'esophagus':[[/trachea|bronch/,'cdbdaf'],[/diaphragm/,'88413f'],[/stomach/,'c48067']],
  'upper-abdomen':[[/spleen/,'7c3956'],[/gallbladder/,'799353'],[/pancreas|adrenal/,'ddad5e'],[/kidney/,'a34640'],[/stomach/,'bb7766'],[/duodenum/,'ca936a'],[/liver/,'793b36']],
  'thyroid':[[/trachea/,'c6b99c'],[/esoph/,'985e54']],
  'pituitary':[[/nerve|chiasm/,'dbc697'],[/hypothalamus/,'bd966d']],
  'adrenal':[[/kidney/,'a95343']],
  'spine':[[/cord/,'c18155']],
  'gallbladder':[[/duct/,'8b9b45'],[/pancreatic/,'eed29b'],[/pancreas/,'d0a063'],[/duodenum/,'bb8262']],
  'testis':[[/epididymis/,'ad6657']],
  'spermatic-duct':[[/epididymis/,'ad6657'],[/deferent/,'d5bd99'],[/seminal/,'ae775c']],
  'bowel':[[/duodenum/,'e1af81'],[/colon/,'b35c5e'],[/small intestine/,'d7957a']],
  'lung-ct':[[/lumen/,'5689ae'],[/heart/,'a04342'],[/trachea/,'c5bba9'],[/esoph/,'913f39'],[/middle lobe/,'d6907d'],[/upper lobe/,'ce8980'],[/lower lobe/,'ad6868']],
  'large-intestine':[[ /caecum/,'bb8278'],[/appendix/,'b65b54'],[/rectum/,'a65455'],[/valve/,'d39f83'],[/sigmoid/,'b56c65']],
  'small-intestine':[[/duoden/,'c89171'],[/ampulla/,'dfbb85'],[/ileum/,'be766e']],
  'kidney':[[/capsule/,'a65d4d'],[/pyramid/,'8b443d'],[/papilla/,'deb587'],[/hilum/,'d8986f'],[/column/,'bd6858']],
  'ureter':[[/calyx/,'bd6d60']],
  'heart':[[/valve/,'dac1a8'],[/papillary/,'c56c5a'],[/atrium/,'a25153']],
  'lung':[[/hilus/,'956069'],[/bronchus/,'d09b88'],[/cartilage/,cartilage]],
  'mammary-gland':[[/adipose/,'e7bc76'],[/duct|sinus/,'c57567'],[/ligament/,'e5c9a2']],
  'liver':[[/ligament/,'d8a671'],[/porta/,'b36a55'],[/quadrate|caudate/,'8e4a4b']],
  'eye':[[/vitreous|cornea|aqueous/,'8dabb4'],[/iris/,'795637'],[/pupil/,'141419'],[/sclera/,'dedad1'],[/conjunctiva/,'ce938c'],[/corneoscleral/,'a29c88'],[/ciliary/,'9f5953'],[/macula/,'ba7238'],[/retina|disc/,'af6155'],[/choroid/,'81413c'],[/lens/,'b9cdd2']],
  'placenta-full-term':[[/artery/,'ac3933'],[/vein/,'526b8a'],[/cord/,'dcc4a6'],[/amnion/,'dbab92']],
  'lymph-node':[[/vessel/,'bdb185'],[/follicle/,'ad6a7e'],[/medulla/,'de9b89'],[/domain/,'915678'],[/vasculature/,'7f525c']],
  'mouth':[[/teeth/,'eedfc0'],[/gland/,'c7936f'],[/tongue|papilla/,'9f5051']],
  'brain':[[/ventricle/,'8398ab'],[/white matter|callosum/,'e8d2b5'],[/putamen|nucle|caudate/,'bf8679'],[/hippocamp/,'c99585']],
  'prostate':[[/deferent|duct/,'dcb482'],[/seminal/,'c98d75'],[/peripheral/,'b27c73'],[/transition/,'c0967f'],[/stroma/,'c98d7b']],
  'uterus':[[/cervi/,'b0716a'],[/abdominal|cornua/,'d39b77']],
  'pelvis':[[/trabecular/,'bb9265']]
}
const vein=/vein|vena cava|coronary sinus/
const artery=/artery|aorta|pulmonary trunk|ventricular branch|celiac trunk/
export const isBloodVessel=({label}:{label:string})=>vein.test(label)||artery.test(label)||label==='placenta vessels'
export const isLymphVessel=({label}:{label:string})=>/lymphatic vessel|lymph vasculature/.test(label)
export const organs3d=directory.map(([id,name,english,section,topic,base,scan,task,yaw=0,pitch=.13,fill=1])=>{
  const data=anatomy[id]
  const parts=data.parts.map(([label,code,ko],i)=>{
    const main=/epiploic/.test(label)?'daae61':vein.test(label)?'556e88':
      artery.test(label)?'ab4138':label.includes('cartilage')?cartilage:label.includes('bone')&&id!=='pelvis'?bone:stains[id]?.find(([rx])=>rx.test(label))?.[1]??base
    const color=main.match(/../g)!.map((m,j)=>Math.min(255,Math.round(parseInt(m,16)*(1+.042*Math.sin((i+1)*5+j*.32)))).toString(16).padStart(2,'0')).join('')
    return {label,code,ko,color,index:i+1}
  })
  const spec:Specimen={title:name,latin:english,view:[yaw,pitch,fill],hint:task,parts:parts.map(p=>p.ko),materials:parts.map(p=>[p.color,p.index])}
  return {...data,id,name,english,section,topic,scan,task,parts,spec}
})
export type Anatomy=typeof organs3d[number]
export const gross=(id:string)=>organs3d.find(o=>o.id===id)??organs3d[0]
export const meshFile=(id:string)=>'./specimens/human-'+id+'.vol'
export const modelSource=(o:Anatomy)=>'./specimens/human.html#'+o.source
export const poster=(id:string)=>'./specimens/human-'+id+'.webp'
export const groups=[...new Set(organs3d.map(o=>o.section))]

export function origin(model:Anatomy){
  if(model.source.startsWith('bp-'))return 'BodyParts3D'
  if(model.source.startsWith('ct-'))return 'NCI IDC'
  return 'HuBMAP'
}
export function disclaimer(model:Anatomy){
  if(model.id==='large-intestine')return 'HRA 참조 모형 · 주름과 띠는 교육용 재구성입니다.'
  if(model.id==='stomach')return 'CT 자동 분할 · 위벽과 주름은 교육용으로 재구성했습니다.'
  if(model.id==='lung-ct')return 'CT 자동 분할 · H&E 절편은 같은 증례이며 위치는 독립적입니다.'
  if(model.source.startsWith('ct-'))return 'CT 자동 분할 · 경계가 부정확하거나 일부 누락될 수 있습니다.'
  return origin(model)+' 참조 모형 · 실제 조직 슬라이드와 별개의 자료입니다.'
}
export const associated:Record<string,string[]>={
  'stomach':['gastric-vessels','upper-abdomen','esophagus'],'esophagus':['stomach','trachea','larynx'],
  'upper-abdomen':['stomach','liver','pancreas','gallbladder','adrenal'],'gastric-vessels':['stomach','gallbladder'],
  'bowel':['large-intestine','small-intestine'],'large-intestine':['bowel','small-intestine'],'small-intestine':['bowel','stomach'],
  'thyroid':['trachea','larynx'],'trachea':['thyroid','lung-ct','larynx'],'larynx':['thyroid','trachea'],
  'lung-ct':['lung','main-bronchus','heart'],'lung':['lung-ct','trachea'],'heart':['aorta','lung-ct'],'aorta':['heart','adrenal'],
  'liver':['upper-abdomen','gallbladder'],'pancreas':['upper-abdomen','gallbladder'],'gallbladder':['pancreas','liver'],
  'brain':['pituitary','spinal-cord'],'pituitary':['brain','eye'],'spine':['spinal-cord'],'spinal-cord':['spine','brain'],
  'kidney':['adrenal','renal-pelvis','ureter'],'adrenal':['kidney','upper-abdomen'],'renal-pelvis':['kidney','ureter'],'ureter':['kidney','urinary-bladder'],
  'uterus':['ovary','fallopian-tube','placenta-full-term'],'ovary':['fallopian-tube','uterus'],'fallopian-tube':['ovary','uterus'],
  'testis':['spermatic-duct'],'spermatic-duct':['testis','prostate'],'prostate':['spermatic-duct'],'spleen':['upper-abdomen','lymph-node']
}
