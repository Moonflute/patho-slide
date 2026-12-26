// Source diagnoses stay at the case level. The notes below are general study
// points, never inferred laboratory findings for the selected specimen.
export type Note={abbr:string;ko:string;observe:string;genetics:string;compare:number}
export const cases:Note[]=[
  {
    abbr:'CML · CP',ko:'만성골수성백혈병 · 만성기',
    observe:'한 시야에서 골수구부터 분절호중구까지 서로 다른 성숙 단계를 찾아봅니다. 호산구·호염기구 계열과 작은 거핵세포도 비교합니다.',
    genetics:'원자료는 BCR::ABL1 양성입니다. 전형적인 t(9;22)에서 생기는 융합 단백질의 ABL1 티로신 인산화효소가 지속적으로 활성화됩니다.',
    compare:10
  },{
    abbr:'CML · BP',ko:'만성골수성백혈병 · 모세포기',
    observe:'만성기 시야와 비교해 고운 염색질과 높은 핵·세포질 비율을 가진 세포를 찾습니다. 한 시야로 병기를 판정하거나 모구 비율을 구할 수 없습니다.',
    genetics:'원자료는 BCR::ABL1 양성입니다. 병이 진행하면서 추가 유전 변화가 동반될 수 있습니다. 모구의 골수계·림프계 구분에는 면역표현형이 필요합니다.',
    compare:0
  },{
    abbr:'B-ALL',ko:'B림프모구백혈병',
    observe:'모구 사이의 크기 차이와 핵소체를 살핍니다. 정상 B계열 전구세포나 T림프모구도 유사하게 보일 수 있습니다.',
    genetics:'B계열 표지자 조합과 함께 유전 아형을 검토합니다. 고이배수성, ETV6::RUNX1, BCR::ABL1 등이 예시이며 이 자료에는 해당 아형이 명시되지 않았습니다.',
    compare:14
  },{
    abbr:'T-ALL',ko:'T림프모구백혈병',
    observe:'비슷한 B-ALL 시야와 대조합니다. 핵 함입이나 크기만으로 계통을 정할 수 없습니다. 세포질·표면 CD3 등 계통 특이적 면역표현형을 봅니다.',
    genetics:'NOTCH1 신호의 활성화가 T-ALL에서 흔한 기전 중 하나입니다. 해당 표본의 변이 여부는 이 도말로 알 수 없습니다.',
    compare:11
  },{
    abbr:'MPAL',ko:'혼합표현형급성백혈병 · B/골수계',
    observe:'서로 다른 모양의 모구가 보이는지 살펴봅니다. B계열 표지자 조합과 MPO 또는 단핵구 분화 증거 등 계통 기준이 중요합니다.',
    genetics:'BCR::ABL1 융합, KMT2A 재배열과 같이 유전적으로 정의되는 범주가 있습니다. 원자료의 B/골수계 표지만으로 재배열 유무는 알 수 없습니다.',
    compare:13
  },{
    abbr:'AML · 성숙',ko:'성숙을 동반한 급성골수성백혈병',
    observe:'모구와 성숙 중인 과립구의 염색질, 핵소체, 과립을 차례로 비교합니다. 원자료의 진단명을 유지했습니다.',
    genetics:'유전 이상으로 정의되는 AML 범주가 있는지 먼저 검토합니다. 예를 들어 RUNX1::RUNX1T1은 형태만으로 확정할 수 없습니다.',
    compare:18
  },{
    abbr:'AMML',ko:'급성골수단핵구백혈병',
    observe:'핵이 접히고 세포질이 넓은 단핵구계 세포와 과립구계의 성숙 단계를 비교합니다. 세포 한 개에 두 형태가 모두 보여야 하는 것은 아닙니다.',
    genetics:'비정상 호산구를 동반한 골수단핵구 분화에서는 CBFB::MYH11을 감별합니다. 이 표본에서 확인된 유전 소견으로 해석하지 않습니다.',
    compare:21
  },{
    abbr:'AMoL',ko:'급성단핵구백혈병',
    observe:'단핵모구의 핵소체와 전단핵구의 접힌 핵을 대조합니다. 성숙 단핵구와의 구분은 모구 계수에 영향을 줍니다.',
    genetics:'단핵구 분화는 KMT2A 재배열 등 여러 유전 배경에서 보일 수 있습니다. 형태와 함께 면역표현형과 유전학 결과를 통합합니다.',
    compare:18
  },{
    abbr:'APL',ko:'급성전골수구백혈병',
    observe:'원자료의 질환명과 개별 세포의 형태 표지를 구별합니다. 모든 세포가 전골수구로 표시되지는 않습니다. 비정상 전골수구의 과립과 핵 모양에는 변이가 있습니다.',
    genetics:'원자료는 t(15;17) · PML::RARA를 명시합니다. 융합 단백질이 레티노산 관련 전사 조절을 바꾸어 과립구 분화를 억제합니다.',
    compare:17
  }
]
export const references=[
  ['WHO-HAEM5 · 골수계','10.1038/s41375-022-01613-1'],
  ['WHO-HAEM5 · 림프계','10.1038/s41375-022-01620-2'],
  ['ICC · 급성백혈병','10.1182/blood.2022015850'],
  ['ICSH · 골수 표본과 보고','10.1111/j.1751-553X.2008.01100.x'],
  ['표본과 판독 방법 · 연구 사전공개본','10.48550/arXiv.2509.15895']
]
