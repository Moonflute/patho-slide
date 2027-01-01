import {ArrowDown,ChevronRight,ExternalLink} from 'lucide-react'
import {PixelExample,ScoreExample} from './DigitalExamples'
import {FocusLab,TileLab,FilterLab,PoolLab,ValidationLab} from './Mechanisms'
import {Diagram} from './DigitalFigures'

const groups=[
  ['유리 슬라이드가 화면에 보이기까지',[
    ['스캔','스캐너가 여러 시야를 촬영해 전장 슬라이드 이미지(WSI)를 만듭니다. 먼저 초점이 흐리거나 빠진 조직이 있는지 확인합니다.'],
    ['해상도 피라미드','같은 표본을 여러 해상도로 저장합니다. 저배율에서는 축소본을, 확대하면 세부가 남은 큰 이미지를 씁니다.'],
    ['타일과 시야','큰 이미지를 작은 사각형인 타일로 나눕니다. 뷰어는 현재 배율과 화면 위치에 필요한 타일부터 읽어 옵니다.']
  ]],
  ['AI는 조직 이미지를 어떻게 읽을까?',[
    ['패치 추출','조직이 있는 곳을 골라 일정한 크기로 자릅니다. AI가 입력으로 받는 패치는 뷰어가 읽는 타일과 크기나 위치가 다를 수 있습니다.'],
    ['특징 학습','모델은 핵의 배열이나 샘 모양 같은 특징을 숫자로 표현합니다. 학습할 때는 예측과 정답의 차이가 줄도록 가중치를 조정합니다.'],
    ['점수와 히트맵','패치별 점수를 원래 위치에 색으로 표시하면 히트맵이 됩니다. 슬라이드 전체를 판정할 때는 여러 패치의 정보를 종합합니다.']
  ]]
] as const

const notes=[
  [
    ['표본에서 화면까지 · 스캔과 저장','바코드와 의뢰 정보를 대조하고 저배율 개요 영상에서 조직 범위를 잡습니다. 선을 따라 연속으로 읽거나 여러 시야를 찍은 뒤 겹치는 구조를 정렬해 이어 붙입니다. 조직 검출에서 작은 생검 조각을 놓치면 고해상도 영상에도 남지 않습니다.','WSI는 검체·염색·이미지의 관계와 픽셀 간격, 좌표를 함께 관리해야 합니다. DICOM WSI는 큰 픽셀 행렬을 프레임으로 나누고 각 타일을 원래 위치에 놓는 방법을 규정합니다. 실제 파일은 제조사별 형식과 압축 방식을 쓰기도 합니다.'],
    ['광학 해상도 · MPP · Z 스택','MPP는 조직 위에서 픽셀 하나가 차지하는 길이입니다. 분해능은 빛의 파장과 대물렌즈의 개구수(NA) 등에도 영향을 받습니다. 표시 배율을 높여도 광학계가 구분하지 못한 두 점이 분리되지는 않습니다.','초점 지도는 위치별로 한 높이를 선택할 수 있게 합니다. Z 스택은 같은 위치에서 여러 높이를 촬영합니다. 겹친 세포를 초점별로 볼 수 있지만 같은 해상도와 압축 조건이라면 촬영 시간과 저장량이 늘어납니다.'],
    ['색이 달라 보이는 이유 · 검사실 QC','절편 두께와 염색 시간, 조명, 센서, 압축, 모니터가 색과 핵 경계에 영향을 줍니다. ICC 프로파일은 장치 사이 색 변환을 돕습니다. 염색 정규화는 알고리즘의 입력 분포를 맞추는 전처리이며 별도의 검증이 필요합니다.','스캔을 마친 뒤 조직 면적과 절편 개수, 초점, 타일 이음선, 접힘, 기포, 과다 압축을 확인합니다. 표본 식별 오류나 조직 누락이 의심되면 해석에 앞서 원본과 대응 관계를 다시 확인합니다.']
  ],[
    ['학습과 추론 · 무엇이 바뀌는가','훈련 단계에서는 예측과 정답의 차이를 손실 함수로 계산합니다. 예를 들어 양성 정답의 이진 교차 엔트로피는 −ln(p)입니다. 모델이 양성에 0.9를 부여하면 손실은 약 0.11, 0.1을 부여하면 약 2.30입니다.','역전파는 각 가중치가 손실에 미친 영향을 미분으로 구합니다. 최적화 알고리즘이 가중치를 갱신하고 이 과정을 반복합니다. 추론에서는 학습한 가중치를 고정하고 새 입력을 계산합니다. 판정 기준을 옮겨도 가중치는 바뀌지 않습니다.'],
    ['분류 · 검출 · 분할 · 히트맵','분류는 패치나 슬라이드에 범주 또는 점수를 부여합니다. 검출은 개별 세포처럼 위치가 필요한 대상을 점이나 상자로 찾고, 분할은 각 픽셀에 조직 종류를 지정해 경계를 만듭니다.','패치 분류 점수를 좌표에 되돌린 히트맵의 해상도는 패치 크기와 이동 간격에 좌우됩니다. 어텐션 지도는 집계 시의 상대적 가중치를 나타냅니다. 두 지도 모두 세포 경계나 인과적인 판단 근거로 단정하면 안 됩니다.'],
    ['검증 설계 · 데이터 누출과 외부 검증','같은 환자의 연속 절편과 패치를 한 집합에 묶어 훈련·검증·시험 환자가 겹치지 않게 나눕니다. 검증 집합에서 임곗값을 선택한 후 시험 집합은 최종 평가에 사용합니다. 패치 성능과 환자 단위 성능을 구분합니다.','양성 표본에만 특정 펜 표시나 스캐너 특성이 있으면 모델이 엉뚱한 단서를 학습할 수 있습니다. 다른 기관과 기종에서 성능을 재확인하고, 질환 아형·표본 품질별 위음성과 위양성을 원본에서 검토합니다.'],
    ['ROC · 정밀도와 재현율 · 보정','임곗값에 따라 민감도와 위양성률이 어떻게 변하는지 그리면 ROC 곡선입니다. AUROC는 순위 판별력을 요약하지만 운영할 임곗값을 지정해 주지는 않습니다. 양성이 드물 때는 정밀도(PPV)와 재현율(민감도)도 함께 봅니다.','확률 보정은 예측값이 실제 빈도와 맞는지를 봅니다. 예측 확률이 0.7인 환자군에서 실제 양성 비율도 약 70%인지 확인하는 방식입니다. 기관이나 유병률이 바뀌면 다시 평가해야 합니다.']
  ]
]
const experiments=[
  ['스캔·초점','#dm-focus'],['시야 비교','.dp-levels [aria-pressed=true]'],['타일 요청','#dm-tiles'],
  ['합성곱','#dm-filter'],['슬라이드 집계','#dm-pool'],['AI 판정 실습','#dp-cutoff'],['환자 단위 검증','#dm-validation']
]
export default function DigitalBasics(){
  function jump(selector:string){
    const control=document.querySelector<HTMLElement>(selector)
    const pane=control?.closest<HTMLElement>('.sh-scroll')
    const demo=control?.closest('.dp-demo,.dm-lab')
    if(!control||!pane||!demo)return
    // Only move the content pane. Centering every ancestor can displace the fixed header.
    control.focus({preventScroll:true})
    const rect=demo.getBoundingClientRect()
    pane.scrollTop+=rect.top-pane.getBoundingClientRect().top-Math.max(0,(pane.clientHeight-rect.height)/2)
  }
  return <>
    <p>조직을 스캔하고, 화면에 표시하고, 모델이 판정하는 과정을 아래 예시에서 조절해 볼 수 있습니다.</p>
    <div className="dm-jumps" role="navigation" aria-label="작동 원리 실습">
      {experiments.map(([title,selector])=><button key={title} onClick={()=>jump(selector)}>{title}<ArrowDown/></button>)}
    </div>
    {groups.map(([heading,items],i)=><section key={heading}>
      <h2><span>0{i+1}</span>{heading}</h2>
      <ol>{items.map(([name,text],j)=><li key={name}>
        <Diagram i={i*3+j}/><h3>{name}</h3><p>{text}</p>{j<2&&<ChevronRight aria-hidden="true"/>}
      </li>)}</ol>
      {i===0?<><FocusLab/><PixelExample/><TileLab/></>:<><FilterLab/><PoolLab/><ScoreExample/><ValidationLab/></>}
      <div className="dm-notes">
        {notes[i].map(([title,a,b])=><details key={title}>
          <summary>{title}</summary><p>{a}</p><p>{b}</p>
        </details>)}
      </div>
    </section>)}
    <div className="dp-note">
      <p><b>민감도</b>는 병변이 있는 패치 중 양성으로 판정한 비율이고, <b>특이도</b>는 병변이 없는 패치 중 음성으로 판정한 비율입니다.</p>
      <p><b>히트맵을 읽을 때</b> 높은 점수를 보인 곳은 원본에서 조직 접힘이나 염색 상태를 확인하세요. 이 모식도의 가상 점수 0.70은 환자의 질병 확률 70%를 뜻하지 않습니다.</p>
      <p><b>성능을 검증할 때</b> 같은 환자의 패치가 학습용과 평가용에 섞이지 않게 나눕니다. 염색이나 스캐너가 다른 병원에서도 성능이 유지되는지 확인합니다.</p>
    </div>
    <div className="dp-source">더 읽기
      <a href="https://dicom.nema.org/medical/dicom/current/output/chtml/part03/sect_A.32.8.html" target="_blank" rel="noreferrer">DICOM · WSI<ExternalLink/></a>
      <a href="https://pubmed.ncbi.nlm.nih.gov/34003251/" target="_blank" rel="noreferrer">CAP · WSI 검증 지침<ExternalLink/></a>
      <a href="https://cs231n.github.io/convolutional-networks/" target="_blank" rel="noreferrer">Stanford · 합성곱<ExternalLink/></a>
      <a href="https://proceedings.mlr.press/v80/ilse18a.html" target="_blank" rel="noreferrer">Ilse 등 · 어텐션 기반 MIL<ExternalLink/></a>
      <a href="https://openslide.org/api/python/#openslide.PROPERTY_NAME_MPP_X" target="_blank" rel="noreferrer">OpenSlide · 픽셀 크기<ExternalLink/></a>
      <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC7418463/" target="_blank" rel="noreferrer">Campanella 등 · 슬라이드 단위 학습<ExternalLink/></a>
      <a href="https://developers.google.com/machine-learning/crash-course/classification/thresholding?hl=ko" target="_blank" rel="noreferrer">Google · 임곗값과 혼동 행렬<ExternalLink/></a>
    </div>
  </>
}
