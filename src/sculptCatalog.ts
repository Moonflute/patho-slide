export type Specimen={
  title:string
  latin:string
  hint:string
  view:[number,number,number] // yaw, elevation, fit
  parts:string[]
  materials:[string,number][] // pigment and 1-based structure
  scan?:'kidney'|'liver'|'small'|'cerebellum'|'lung'|'thyroid'|'goiter'
  smear?:string
}
export const bloodTypes=['호중구','호산구','호염기구']
function granulocyte(i:number,latin:string,hint:string,granule:string,secondary:string):Specimen{
  return {
    title:bloodTypes[i],latin,hint,view:[-.085,.052,1.015],
    parts:['세포막·세포질',['분엽핵','두 엽의 핵','굽은 핵'][i],'과립'],
    materials:[['d6aec3',1],['754594',2],[granule,3],[secondary,3],['ffe2dc',1]],
    smear:['neutrophil','eosinophil','basophil'][i]
  }
}
function tissueUnit(thyroid:boolean,variant:boolean):Specimen{
  return thyroid?{
    title:'갑상샘 소포',latin:'Thyroid follicles',scan:variant?'goiter':'thyroid',view:[-.36,.22,.923],
    hint:variant?'콜로이드가 차서 넓어진 소포와 납작해진 상피를 보세요. 이 변화만으로 결절의 성격을 정할 수 없습니다.':'소포 안쪽의 콜로이드와 이를 두른 한 층의 상피, 소포 사이 혈관의 위치를 비교하세요.',
    parts:['소포상피','콜로이드','모세혈관','상피핵'],
    materials:[['db8c8b',1],['efa669',2],['b73a59',3],['634172',4]]
  }:{
    title:'폐포와 중격',latin:'Alveolar septa',scan:variant?undefined:'lung',view:[.29,.205,.92],
    hint:variant?'중격이 소실된 공간이 서로 이어집니다. 동일한 위치의 기본형과 비교하세요.':'공기 공간을 가르는 얇은 중격에 모세혈관이 분포합니다. 폐포대식세포는 내강 쪽에 놓입니다.',
    parts:['폐포중격','모세혈관','중격의 핵','폐포대식세포'],
    materials:[['e4a49a',1],['cb4354',2],['824775',3],['d5af62',4]]
  }
}
export const specimens:Record<string,Specimen>={
  'EN-01':tissueUnit(true,false),'EN-01-change':tissueUnit(true,true),
  'TH-03':tissueUnit(false,false),'TH-03-change':tissueUnit(false,true),
  'L-06-0':granulocyte(0,'Neutrophil','얇은 핵사로 이어진 네 개의 핵엽과 옅은 과립을 관찰하세요.','e5abb8','a25888'),
  'L-06-1':granulocyte(1,'Eosinophil','굵고 붉은 주황색 과립 사이로 두 개의 핵엽이 보입니다.','ff754a','df483c'),
  'L-06-2':granulocyte(2,'Basophil','진한 자주색 과립이 굽은 핵의 윤곽을 가립니다. 핵만 분리해 살펴보세요.','693990','9e58ad'),
  'GU-01':{
    title:'신장 사구체',latin:'Renal glomerulus',scan:'kidney',view:[-.61,.25,.826],
    hint:'들세동맥에서 갈라진 모세혈관을 따라가며 족세포가 감싸는 모습을 확인하세요.',
    parts:['모세혈관','들세동맥','날세동맥','족세포'],
    materials:[['de5b61',1],['ff775e',2],['aa6cbc',3],['efba81',4]]
  },
  'GI-08':{
    title:'소장 융모',latin:'Intestinal villi',scan:'small',view:[.19,.182,.907],
    hint:'앞쪽 융모의 상피 일부를 열었습니다. 모세혈관 고리 안쪽에서 끝이 막힌 중심유미관을 찾으세요.',
    parts:['흡수상피','술잔세포','중심유미관','모세혈관망'],
    materials:[['e7907b',1],['9de2d6',2],['68dcb7',3],['f3494d',4],['776dbf',4],['974966',1],['ffbf84',1],['c67979',1]]
  },
  'HPB-01':{
    title:'간 소엽',latin:'Hepatic lobule',scan:'liver',view:[.15,.875,.91],
    hint:'문맥삼합체에서 굴모세혈관을 거쳐 중심정맥으로 향하는 길을 따라가세요. 녹색은 담관입니다.',
    parts:['중심정맥','간세포판','굴모세혈관','문맥삼합체'],
    materials:[['86a6d6',1],['d97e69',2],['b74764',3],['729ad1',4],['ff6353',4],['84c784',4],['edb398',4],['914864',2],['653f58',1],['ff6861',3],['453147',4]]
  },
  'CNS-02':{
    title:'소뇌 푸르키네세포',latin:'Purkinje cell',scan:'cerebellum',view:[.09,.047,.904],
    hint:'옆으로 돌리면 부채꼴 가지돌기가 얇은 평면에 펼쳐져 있고 축삭이 과립층 아래로 향합니다.',
    parts:['가지돌기','세포체','축삭','과립세포'],
    materials:[['ffb95c',1],['ee9550',2],['ffce7f',3],['9479c0',4],['ffdc8b',1],['a45856',2],['612c4f',2],['584484',4],['514c68',0]]
  },
}
