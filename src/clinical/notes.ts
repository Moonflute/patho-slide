import {markerImages,type Marker} from './fields.ts'

type Note={compartment:string;role:string;look:string;check:string;avoid:string;partner:Marker}
export const notes:Record<Marker,Note>={
  he:{compartment:'형태',role:'구조와 세포 크기',partner:'cd20',
    look:'저배율에서 전체 배열을 먼저 보세요. 고배율에서는 작은 림프구와 큰 비정형 세포의 핵 크기, 염색질과 핵소체를 비교합니다.',
    check:'혈관, 결합조직, 압착과 절편 틈을 찾아 평가 가능한 곳을 고릅니다. 면역표지자와 비교할 세포군을 먼저 정하세요.',
    avoid:'공개 메타데이터의 진단은 DLBCL, NOS입니다. 일부 시야만으로 아형을 정하지 않습니다.'},
  cd20:{compartment:'세포막',role:'B세포 계열',partner:'cd3',
    look:'갈색 선이 핵 바깥을 따라 이어지는지 확인하세요. 큰 세포와 작은 세포 중 어디에서 분포가 두드러지는지 비교합니다.',
    check:'남아 있는 성숙 B세포와 비림프구성 기질을 대조합니다. CD3 절편에서 작은 배경 림프구의 분포도 확인하세요.',
    avoid:'반응성 B세포도 염색됩니다. 단독으로 종양성이나 클론성을 판정할 수 없습니다.'},
  cd3:{compartment:'세포막·세포질',role:'T세포 계열',partner:'cd20',
    look:'큰 세포 사이로 흩어진 작은 갈색 세포를 찾으세요. 작은 세포가 무리 지은 곳과 드문 곳을 비교합니다.',
    check:'배경의 작은 T세포가 적절히 염색되는지 봅니다. CD20과 비교해 어느 세포가 관심 대상인지 짚어 보세요.',
    avoid:'배경 T세포의 양성이 곧 큰 비정형 세포의 T세포 분화를 뜻하지 않습니다.'},
  cd79a:{compartment:'세포막·세포질',role:'B세포 분화',partner:'cd20',
    look:'막을 따라 보이는 신호와 세포질까지 채운 신호를 구별하고 CD20에서 보인 큰 세포군의 분포와 견주어 보세요.',
    check:'주변의 작은 B세포나 형질세포가 있으면 함께 확인합니다. 갈색이 짙을 때 핵과 세포 경계가 가려지는지 봅니다.',
    avoid:'형질세포 및 일부 다른 혈액종양에서도 발현될 수 있어 여러 계열 표지자를 함께 봅니다.'},
  cd10:{compartment:'세포막',role:'배중심 표현형',partner:'bcl6',
    look:'큰 세포의 막에 신호가 있는지 보고 BCL6의 핵내 신호와 위치를 구별하세요.',
    check:'보존된 반응성 배중심이 있다면 대조합니다. 호중구의 신호를 종양세포에 포함하지 않도록 합니다.',
    avoid:'CD10은 여러 세포에서 발현됩니다. B세포 계열을 확인한 뒤 다른 표지자와 함께 해석합니다.'},
  bcl6:{compartment:'핵',role:'배중심 전사인자',partner:'mum1',
    look:'갈색 핵이 많은 구역과 옅거나 푸른 핵이 남아 있는 구역을 비교합니다. 세포막의 갈색을 세지 마세요.',
    check:'반응성 배중심 B세포가 있으면 핵내 신호를 확인합니다. 다른 세포의 산재한 양성과 큰 세포의 신호를 구분하세요.',
    avoid:'BCL6 단백질의 핵 발현으로 BCL6 유전자 재배열을 확정할 수 없습니다.'},
  mum1:{compartment:'핵',role:'IRF4 · 후기 B세포 분화',partner:'bcl6',
    look:'부분적으로 두드러지는 갈색 핵을 찾고 그 세포가 작은 배경 세포인지 큰 비정형 세포인지 살펴보세요.',
    check:'남아 있는 형질세포는 핵 양성 대조가 될 수 있습니다. 세포질의 옅은 갈색과 핵 신호를 구분합니다.',
    avoid:'MUM1은 활성화된 여러 세포에서도 나타납니다. 이 소견 하나로 세포기원이나 IRF4 재배열을 정하지 않습니다.'},
  bcl2:{compartment:'세포질',role:'세포사멸 조절 단백질',partner:'cd3',
    look:'옅은 갈색의 세포질과 작은 세포의 더 강한 신호를 비교하세요. 핵 안과 핵 주변을 분리해서 봅니다.',
    check:'작은 배경 T세포의 신호를 찾고, H&E와 CD3를 보며 큰 비정형 세포의 발현을 따로 평가합니다.',
    avoid:'단백질 발현과 유전자 재배열은 별개입니다. 이 패널에는 MYC가 없어 이중 발현 여부를 결정할 수 없습니다.'},
  ki67:{compartment:'핵',role:'증식 관련 항원',partner:'he',
    look:'갈색 핵과 푸른 핵의 상대적 분포를 봅니다. 세 구역에서 큰 세포의 양성 비율이 균일해 보이는지 비교하세요.',
    check:'증식 세포의 핵 신호가 있는지 확인하고 괴사, 압착, 작은 배경 세포와 비종양 세포를 평가 범위에서 구분합니다.',
    avoid:'가장 진하게 보이는 한 시야를 전체 증식지수로 보고하지 않습니다. 신호 강도와 양성 세포의 분율은 별개입니다.'},
  tp53:{compartment:'핵',role:'p53 단백질',partner:'ki67',
    look:'강한 핵, 약한 핵, 염색되지 않은 핵을 구별하세요. 양성 세포의 분포와 강도 차이를 관찰합니다.',
    check:'작은 배경 세포의 약한 핵 신호 또는 적절한 외부 대조를 확인합니다. 완전 소실처럼 보일 때 대조 신호가 중요합니다.',
    avoid:'면역염색은 p53 단백질의 패턴을 보여 줍니다. 확정적인 TP53 변이 정보는 분자검사에서 얻습니다.'},
  eber:{compartment:'핵 · RNA',role:'EBER 제자리부합법',partner:'he',
    look:'핵 안에 분명한 신호가 있는지 보고, 표면 침전이나 접힌 부위의 점상 물질을 구분하세요. 관심 세포의 크기를 H&E와 비교합니다.',
    check:'해석에는 양성 대조와 검체 내 RNA 보존 대조가 필요합니다. 여기에 두 대조 슬라이드는 포함되지 않았습니다.',
    avoid:'단백질 면역염색과 원리가 다릅니다. 일부 시야의 무신호만으로 음성을 확정하거나 증례를 분류할 수 없습니다.'}
}
export const markers=Object.keys(markerImages) as Marker[]
export const technique=(k:Marker)=>k==='he'?'일반염색':k==='eber'?'ISH':'IHC'
export const label=(k:Marker)=>markerImages[k].name
export const imageFile=(k:Marker,f:number|'map'|'thumb'|'preview1'|'preview2')=>'./specimens/lymph-'+k+'-'+f+'.webp'
export const marker=(s:string|undefined):Marker=>s&&Object.hasOwn(markerImages,s)?s as Marker:'cd20'
export const sets:[string,Marker[]][]=[
  ['계열 확인',['he','cd20','cd3','cd79a']],
  ['배중심 표지자',['he','cd10','bcl6','mum1']],
  ['증식과 세포사멸',['he','ki67','bcl2','tp53']],
  ['EBER 비교',['he','eber']]
]
export const review:[string,string[],number,string][]=[
  ['CD20과 CD3를 나란히 보는 주된 이유는 무엇인가요?',['두 신호의 갈색 농도 비교','큰 세포와 배경 림프구의 계열 구분','클론성 확정'],1,'세포 크기와 신호 분포를 함께 봅니다. 두 표지자의 분포는 계열 판별에 도움이 되며 클론성에는 별도의 근거가 필요합니다.'],
  ['CD10과 BCL6에서 각각 어떤 위치의 신호를 보나요?',['세포막과 핵','핵과 세포질','세포질과 세포막'],0,'CD10의 막 신호, BCL6와 MUM1의 핵 신호를 구분하세요. 면역표현형에 따른 세포기원 분류는 유전자 발현 분석과 다를 수 있습니다.'],
  ['BCL2 단백질 발현을 확인한 뒤 BCL2 재배열에 대해 무엇을 알 수 있나요?',['재배열이 있다','재배열이 없다','유전적 확인이 더 필요하다'],2,'단백질 발현과 구조 변이는 서로 다른 관찰값입니다. 유전자 재배열은 적절한 FISH 등 별도의 검사로 평가합니다.'],
  ['EBER 절편에서 뚜렷한 신호가 보이지 않을 때 우선 무엇을 확인하나요?',['검체 RNA 보존과 양성 대조','CD20 염색 강도','Ki-67 양성 분율'],0,'보존 상태와 대조를 확인해야 무신호를 해석할 수 있습니다. 이 자료는 교육용 부분 시야입니다.']
]
