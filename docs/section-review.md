# 3D 조직 절단과 모의 현미경 영상 점검

[3D 절단 열기](https://moonflute.github.io/patho-slide/#cut/GI-01/guide) · [실제 표본과 사진 출처](https://moonflute.github.io/patho-slide/sources.html) · [실습 안내로 돌아가기](../README.md)

## 같은 위치에서 본 변경 전후

왼쪽은 [이전 버전](https://github.com/Moonflute/patho-slide/tree/c8b138be10ed7bf7379d25606a05125d1b1f1d38), 오른쪽은 이번 버전입니다. **양쪽 모두 프로그램에서 생성한 교육용 영상입니다.** 각 행은 같은 조직, 시야 중심, 확대율과 절단 각도에서 그렸습니다. 마지막 행은 호중구 외형과 Z축에서 12° 기울인 단면을 함께 보여 줍니다.

![대장, 신장, 폐, 유방, 간, 혈액도말, 호중구의 모의 영상 개선 전후](section-comparison.webp)

## 1차 · 전체 범위와 비교 방법

- 실습 186개는 장기·병변 90개, 대장 모형을 활용하는 기초 실습 11개, 비교 실습 85개입니다. 서로 다른 실습에서 같은 조직을 여는 경우가 있습니다.
- 조직 절단에서 고를 수 있는 89개 항목의 180가지 상태를 렌더링했습니다. 대장은 네 가지 상태를, 나머지 88개는 기본형과 변화형을 확인했습니다. 기초 비교 실습 85개에서는 도해 325개를 생성했습니다. 도해에는 구조를 설명하기 위해 형태나 색을 단순화한 그림도 포함됩니다.
- 아래 다섯 장기는 실제 전장 슬라이드에서 첫 관찰 지점 부근을 발췌해 기본 절편, 사선 절편 및 3D 표면과 나란히 보았습니다. 혈액세포 8종은 연결된 PBC 도말 사진과 외형, 절단면을 비교했습니다. 모형과 실제 표본은 각각 독립된 자료입니다.

## 2차 · 관찰한 차이와 수정

| 모의 절단 | 비교 자료 | 확인할 부분 |
| --- | --- | --- |
| [대장](https://moonflute.github.io/patho-slide/#cut/GI-01) | [횡행결장 점막](https://moonflute.github.io/patho-slide/#slide/mucosa) | 샘 바닥 쪽의 핵과 점액의 경계, 샘 사이 결합조직의 작은 혈관을 확인합니다. |
| [신장](https://moonflute.github.io/patho-slide/#cut/GU-01) | [신장 겉질](https://moonflute.github.io/patho-slide/#slide/kidney) | 사구체와 주변 세뇨관에서 핵의 크기와 간격이 어떻게 다른지 봅니다. |
| [폐](https://moonflute.github.io/patho-slide/#cut/TH-03) | [폐포](https://moonflute.github.io/patho-slide/#slide/alveoli) | 얇은 중격에 걸친 핵과 작은 혈관 안의 적혈구를 구별합니다. |
| [유방](https://moonflute.github.io/patho-slide/#cut/BR-01) | [유방](https://moonflute.github.io/patho-slide/#slide/breast) | 소엽 안의 샘꽈리와 불규칙한 내강, 바깥쪽 근상피와 주변 기질을 살펴봅니다. |
| [간](https://moonflute.github.io/patho-slide/#cut/HPB-01) | [간](https://moonflute.github.io/patho-slide/#slide/liver) | 중심정맥 주변에서 간세포판 사이로 굽고 서로 이어지는 굴모세혈관을 따라갑니다. |
| [혈액도말](https://moonflute.github.io/patho-slide/#cut/HEM-02) · [호중구](https://moonflute.github.io/patho-slide/#blood/neutrophil/section/z/5/12) | [과립구 자료](https://moonflute.github.io/patho-slide/#start/topic/L-06) | 적혈구 중심부의 옅은 색과 불규칙한 간격, 과립구 종류에 따른 과립과 핵의 대비를 봅니다. |

핵막 주변의 짙은 부분, 염색질 덩어리, 핵소체와 세포질의 농도 차이를 조직 안의 위치에 따라 계산합니다. 절편이 핵의 가장자리를 스칠 때에는 작게 보이고 중심을 통과하면 커집니다. 혈액세포의 두께와 과립 깊이는 도말 사진에서 알 수 없어 모의 값으로 표현합니다.

## 3차 · 절단면의 일관성

**직접 확인하기**　[간](https://moonflute.github.io/patho-slide/#cut/HPB-01)에서 잘린 면의 혈관 하나를 누르고 슬라이드 중심과 대조합니다. 모형을 돌려도 절단면을 바꾸기 전에는 같은 구조가 남습니다. 이제 절단 위치를 조금씩 옮겨 혈관의 단면과 주변 핵이 달라지는 과정을 봅니다. **정면**으로 돌아오면 두 시야를 대조하기 쉽습니다.

- `npm test`의 [교차 절편 검사](../tests/section-consistency.test.mjs)는 상태마다 19개 공간 좌표에서 기준 단면을 직각 단면 하나, 사선 단면 두 개와 비교합니다. 총 10,260회에 걸쳐 구조 번호, 분류, 염색 친화도와 광학 처리를 거치기 전의 색 값을 검사합니다. 초점이나 픽셀 간격이 달라지면 화면에서 보이는 색은 달라질 수 있습니다.
- 일곱 조직에서는 성긴 입체 격자로도 고해상도 절단면의 구조 번호가 조직 함수와 일치하는지 앞뒷면에서 검사합니다. 회전 중에는 간략한 미리보기를 쓰고 조작을 멈추면 정밀 영상을 그립니다.
- `npm run build`는 [중앙 절편과 선택 지도](../scripts/section-cache.mjs)를 함께 생성합니다. 대장 12개 방향별 미리보기와 다른 조직 176개 중앙 절편이 포함됩니다. `npm run test:cut:all`로 전체 상태의 연결을, `FULL_FIELDS=1 npm run test:fields`로 비교 실습과 배포용 파일을 확인할 수 있습니다.

이 검사는 모형 내부의 공간적 일관성과 표시 동작을 평가합니다. 실제 표본과의 비교는 대표 시야에 대한 육안 점검입니다. 환자별 조직을 복원하거나 실제 염색 강도, 세포 수, 진단 정확도를 검증한 자료로 사용할 수 없습니다.
