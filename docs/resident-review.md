# 병리 사전 검토 기록

2026-12-26 · 전공의 교육용 개발본 · 전문의 판독 검수 전

## 공개 표본 작업대 검토

| 재현 위치 | 발견 및 변경 | 남은 한계 |
|---|---|---|
| [시작 화면](workstation.jpg) | 실제 결장 점막을 첫 시야로 선택했다. 도구별로 색이 달랐던 버튼을 중립색과 선택색으로 통일했다. 표본 탭, 줌 눈금과 탐색도를 고정하고 가이드는 접을 수 있다. 데스크톱과 좁은 창에서 도구가 겹치던 구간을 수정했다. | 고배율 타일은 각 전장 영상의 두 관찰점 부근에 있다. 화면의 확대 배수만으로 원자료 해상도를 추정할 수 없다. |
| [염색 패널](panel.jpg) | H&E, IHC와 ISH 11장의 방향이 달랐다. 대략적인 방향과 위치를 맞춘 세 구역을 선택하고 원본 방향으로 돌아가는 기능을 두었다. | 세포 단위 대응과 절편 간격은 미확인이다. 염색 대조와 검사실 검증, 유전학적 결론은 이 자료로 대신할 수 없다. |
| [장기 해부](kidney.jpg) · [모델 및 도해 목록](models.jpg) | 경계의 틈, 얇은 층의 소실, 움직이는 절단면과 이름표의 불일치를 수정했다. 48개 장기와 648개 구조의 면 교차를 확인했다. | 원자료의 한쪽 면만 분할된 곳, 겹친 면과 열린 절단선이 있다. 일부 굴곡, 장기 재질과 절단면 색은 설명용이다. |
| [흉부 단면](mpr.jpg) | 한 복셀에 여러 라벨이 겹치는 구역을 보존했다. 폐 창·종격동 창·투영·3D 좌표와 mm 눈금을 확인했다. | 공개 자동 분할의 누락과 오류를 포함한다. 영역 밖은 신체 영상에서 제외했다. |
| [연속 절편](serial.jpg) · [세포 소기관](mitochondria.jpg) | 광학현미경 시야에서는 서로 대응하는 범위와 수동 윤곽을 표시한다. EM에서는 3D와 같은 격자의 원본 강도를 읽고 주석만 숨길 수 있다. | 광학 단면 간 깊이는 순서로만 표현한다. 세포주는 인체 조직의 동일 세포를 추적한 결과와 구별한다. |

### 최적화 검토

같은 1440 × 900 헤드리스 Chromium의 CPU 경로에서 키보드로 돌린 뒤 정밀 화면까지 7회 중앙값을 쟀다. 조작 종료 감지와 워커의 전송, 다음 애니메이션 프레임까지를 포함한다. 같은 기기에서 측정 시점에 따라 달라진다. 화면 갱신 수는 별도의 연속 입력 검사에서 캔버스에 제출한 횟수다.

| 대상 | 단일 JavaScript 경로 | WebAssembly 구현 후 | 별도 재측정 | 회전 중 초당 캔버스 갱신 |
|---|---:|---:|---:|---:|
| 뇌 | 434 ms | 183 ms | 190 ms | 55.7 |
| 심장 | 318 ms | 119 ms | 133 ms | 60.0 |
| 흉부 CT | 359 ms | 169 ms | 152 ms | 60.0 |
| 신장 | 233 ms | 134 ms | 149 ms | 60.0 |
| 안구 | 274 ms | 166 ms | 167 ms | 59.0 |

재측정에서 첫 정밀 표면이 준비되는 데에는 로컬에서도 1.06~1.74초가 걸렸다. 첫 진입에는 저장된 기본 시점을 사용하며 가장 먼저 완성된 경량 표면에서 회전할 수 있다. 실제 네트워크에서는 파일 전송 시간이 더해진다. 흉부 CT의 절단면 이동에서는 갱신 간격 95백분위가 66 ms인 경우가 있었다. 회전 갱신과 단면 갱신은 별도 수치다. 신장·뇌·심장·흉부의 연속 절단 검사에서 준비된 단면이 비거나 다른 자세의 단면을 겹친 경우는 0회였다.

재현은 프로덕션 빌드 후 `npm run test:human`, `npm run test:serial`, `npm run test:sections`, `npm run bench:settled`, `npm run bench:sections`, `npm run bench:sculpt -- anatomy/brain anatomy/heart anatomy/lung-ct anatomy/kidney anatomy/eye`를 각각 실행한다. 동일한 재질·픽셀·구조 선택 결과를 유지하는지 `node tests/raster.test.mjs`에서 검증한다. 모바일 크기와 소프트웨어 그래픽 가속 검사는 실제 스마트폰 및 임상용 모니터 측정을 대체할 수 없다.

## 이전 절단 실습과 병리 사전 검토

| 확인한 내용 | 이번 반영 | 남은 한계 |
|---|---|---|
| [기본 뷰어](resident-viewer.jpg)에서 모의 대장샘의 내강, 핵 간격과 테두리가 균일해 보임 | 같은 샘과 세포의 ID를 지키며 핵 모양, 점액 공포, 기저부 색과 기질의 국소 변화를 조정 | 상피의 규칙성, 염색 편차와 인공적인 조직 경계가 남는다. 실제 스캔과 함께 학습한다. |
| [3D 실습 목록](resident-catalogue.jpg)의 카드가 낮은 창에서 눌리고 원래 자료의 용량이 큼 | 표지 크기를 고정하고 344 × 222 미리보기를 지연 로드. 164개 실습이 152개 표지를 사용 | 같은 대장 모형을 이용하는 학습 목표가 여러 개다. 정밀 해부는 일곱 주제에 제공한다. |
| 소장 융모가 구슬처럼 분리되고 간세포 모양이 반복됨 | 융모의 연속 표면을 생성하고 전면 일부를 개방. 간세포판과 혈관에 같은 공간 변형을 적용 | 재구성한 모식 조직이다. 세포 크기와 개수에 계측 의미를 두지 않는다. |
| 정밀 모델의 평면 위치를 추정하기 어려움 | [단면 대조](resident-section.jpg)에서 X·Y·Z 축과 깊이를 바꾸면 같은 메시의 구조색 단면을 표시. 갑상샘과 폐의 비교 상태 전환 시 시점과 절단면을 유지 | 열린 표면은 선으로 표시된다. 앞뒤의 두께, 염색과 광학적 투영은 반영하지 않는다. |
| 정상 참고와 병변 23쌍의 800 µm 두 시야를 육안으로 대조 | 시야별 관찰 안내와 전형적인 소견을 분리. 시야의 물리적 폭은 스캔의 µm/px에서 계산. 고배율은 같은 중심의 200 µm | 신장 종양의 혈액과 간질, 유방의 지방, 방광의 근층 등 대표 구조를 찾기 어려운 시야가 있다. GTEx의 동반 소견과 암 코호트 명칭으로 타일별 진단을 확정할 수 없다. 자궁근종의 기준 스캔은 내막 중심이다. |
| [분자 구조](resident-protein.jpg)의 실제 좌표와 애니메이션 해석 | 결합된 구조에서 선택한 두 그룹에 접촉하는 원자가 있는지 확인. 사슬과 원저를 명시. 분리 슬라이더는 정지 및 수동 조작 지원 | 생체 내 작동 순서와 분자 동역학을 계산하지 않는다. 환자 검사와 독립적인 예시다. |

## 근거와 사용 조건

- [H&E 원자료](../public/wsi/source.html) · [추가 쌍과 검사 사진](../public/wsi/extra.html) · [전장 스캔과 혈액도말](../public/wsi/library.html) · [병변 사진](../public/wsi/lesions.html). 원본 파일, 사용 조건, 가공 내역을 표본별로 추적한다. 사전에서는 기존에 허용된 타일과 사진을 재사용한다.
- [정밀 모델 출처와 원저](../public/specimens/sculpt.html) · [제작 및 재생성](../scripts/sculpt/SOURCES.md). HuBMAP 사구체는 CC BY 4.0, wwPDB 좌표는 CC0 1.0이다. 각 조직 모델과 분자 리본을 구현한 범위는 구분한다.
- 학습 문안은 직접 작성했다. 정상 조직은 [Human Protein Atlas](https://www.proteinatlas.org/learn/dictionary/normal), 특수염색은 [Utah WebPath](https://webpath.med.utah.edu/HISTHTML/STAINS/STAINS.html), 유전자 기능은 [MedlinePlus Genetics](https://medlineplus.gov/genetics/gene/)를 참고한다. 자료 링크는 참고 범위에 맞춰 연결했으며 교과서 원문이나 권한이 불확실한 사진은 포함하지 않았다.
- 판독 해석의 주요 참조는 [CAP 유방 HER2](https://www.cap.org/protocols-and-guidelines/cap-guidelines/current-cap-guidelines/recommendations-for-human-epidermal-growth-factor-2-testing-in-breast-cancer), [CAP MMR·MSI](https://www.cap.org/protocols-and-guidelines/cap-guidelines/current-cap-guidelines/mismatch-repair-and-microsatellite-instability-testing-for-immune-checkpoint-inhibitor-therapy), [NCI 대장암 유전학](https://www.cancer.gov/types/colorectal/hp/colorectal-genetics-pdq), [NCI 비소세포폐암](https://www.cancer.gov/types/lung/hp/non-small-cell-lung-treatment-pdq), [NCI BRCA](https://www.cancer.gov/about-cancer/causes-prevention/genetics/brca-fact-sheet), [WHO 중추신경계 종양 분류 2021 요약](https://pmc.ncbi.nlm.nih.gov/articles/PMC8328013/)이다. 검사실 검증 및 최신 장기별 지침을 대체하지 않는다.

## 기존 절단 실습의 측정 기록

`npm test`는 원자료 경로, 두 시야와 두 범위의 타일, 염색 전후 구조 ID와 이동 후 캐시 일치, 분자 그룹과 단면 교선의 무결성을 검사한다. `npm run build` 후 `npm run test:resident`와 `npm run test:sculpt`로 실제 브라우저에서 검색, 회전, 분리, 단면, 표본 및 모바일 배치를 확인한다. `SCULPT_GL=1`로 WebGL 2 경로를 별도로 확인할 수 있다.

`node tests/sculpt-performance.mjs model/EN-01 model/TH-03 model/GI-08 model/HPB-01` 실행 결과. Chromium 1440 × 900, 별도 소프트웨어 렌더링 워커, 최초 로드 이후 단일 모델을 방향키로 연속 회전한 한 차례의 측정값이다.

| 모형 | 초당 캔버스 갱신 | 갱신 간격 중앙값 | 95백분위 | 정지 후 정밀 표시 |
|---|---:|---:|---:|---:|
| 갑상샘 | 49.3 | 19.4 ms | 25.0 ms | 528 ms |
| 폐포 | 41.1 | 23.3 ms | 35.4 ms | 556 ms |
| 소장 융모 | 46.4 | 19.5 ms | 38.2 ms | 560 ms |
| 간 소엽 | 48.4 | 19.8 ms | 27.6 ms | 437 ms |

초기 네트워크 전송, 단면 병렬 비교와 장치별 GPU 부하는 이 측정에 포함되지 않는다. 수치는 모니터에서의 최종 화면 표시율이나 모바일 장치의 성능을 보장하지 않는다.

## 다음 검토에 남길 내용

항목 코드, 스캔 ID, 시야 중심과 폭 또는 모델의 절단축과 깊이, 관찰 사실, 설명과의 차이, 참고 문헌, 수정 전후의 같은 시야, 확인자와 날짜를 기록한다. 교육용 표본 ID만 사용한다. 아직 외부 전문가의 타당성 검토나 실제 전공의 학습 효과 평가는 진행하지 않았다.
