# Patho Slide

[**Patho Slide 실습실 열기**](https://moonflute.github.io/patho-slide/)

대장 점막의 입체 구조와 모의 절편을 함께 살펴보는 병리학 학습용 웹 앱입니다. 기초 세포부터 장기별 병변까지 [기획서](PLAN.md)의 186개 주제를 탐색할 수 있습니다. 대장 모형을 활용하는 13개 주제는 실습 화면으로 연결되며, 나머지 173개는 관찰할 구조와 학습 과제를 제공합니다.

## 슬라이드 탐색

- 상단 도구 모음에서 이동, 길이 측정, 사각형 면적 측정을 선택합니다. 슬라이드를 드래그하거나 방향키를 눌러 이동하고 마우스 휠로 커서 주변을 확대합니다. 터치 화면에서는 두 손가락으로 확대하거나 축소합니다. 오른쪽 위 전체 절편 지도를 누르거나 끌면 해당 위치로 이동합니다.
- 모형의 좌표 원점은 절편 왼쪽 위입니다. 마지막 측정 하나는 이동, 확대, 염색과 초점을 바꿔도 같은 위치에 남습니다. 절단면이나 표본을 바꾸면 지워집니다. 관찰 저장을 누르면 측정과 시야도 메모에 포함됩니다.
- 3D 모델의 연동 버튼으로 현재 절편을 고정하면 다른 절단면과 대조할 수 있습니다. 모델 전체 화면에서 입체 구조를 자세히 보거나 재생 버튼으로 미세 움직임을 켤 수 있습니다.
- 화면 배치와 탐색 방식은 [QuPath](https://qupath.readthedocs.io/en/stable/docs/starting/first_steps.html), [ASAP](https://computationalpathologygroup.github.io/ASAP/), [caMicroscope](https://github.com/caMicroscope/caMicroscope)의 공개 화면을 참고했습니다.

## 첫 관찰

1. 정상 점막의 대장샘 입구를 선택합니다. 3D 모형을 회전해도 절단면은 유지됩니다. 횡단면과 종단면을 번갈아 선택해 내강의 모양을 비교합니다.
2. 세포 모드로 전환하고 샘 상피를 누릅니다. 절편에서 청록색 테두리가 있는 세포와 가운데 3D 세포의 번호가 일치합니다. 이웃 세포를 선택해 술잔세포와 흡수상피세포의 차이를 관찰합니다.
3. 400×나 800×에서 H&E와 PAS를 번갈아 선택합니다. 초점을 앞뒤로 옮기며 핵과 점액의 선명도를 살펴봅니다. 구조 표시를 켜고 이름을 누르면 소견과 자료 패널이 열립니다.
4. **4종 비교**에서 정상 대장 점막, 과형성 용종, 무경성 톱니모양병변(SSL), 관상선종을 같은 위치·각도·배율·염색·초점으로 봅니다. 한 시야를 드래그하면 네 시야가 함께 움직입니다. 샘 기저부, 표면 부근, 핵 배열 버튼으로 관심 부위를 바꿉니다.
5. 관찰 저장으로 설정과 메모를 현재 브라우저에 기록합니다. 다른 기기나 다른 사이트 주소와 동기화되지 않습니다.

## 3D 조직과 절편의 변화

동일한 배율과 절단 위치에서 [이전 버전](https://github.com/Moonflute/patho-slide/commit/95c3158deae8b77a6ed38235e2eaa0fbea2e92f8)과 비교한 화면입니다.

![정상 대장 점막 모형 개선 전후. 위부터 3D 조직, 가로 절편과 세로 절편입니다.](docs/slide-comparison.webp)

## 실제 표본과 비교하기

구조 표시를 켜고 이름을 누르면 설명 패널의 **실제 표본과 비교**에서 해당 조직의 현미경 사진을 열 수 있습니다. 아래 사진을 보면서 샘의 윤곽, 핵의 분포, 점액의 모양과 염색 차이를 조정했습니다. 앱에 포함한 조직 이미지는 모두 자체 생성한 모의 절편입니다.

| 비교한 사진 | 확인할 특징 | 추천 설정 |
| --- | --- | --- |
| [정상 대장샘](https://commons.wikimedia.org/wiki/File:Micrograph_of_normal_large_intestinal_crypts.jpg) | 크기와 방향이 조금씩 다른 단면, 기저부의 핵, 술잔세포의 밝은 점액 | 횡단면 · 200× · H&E |
| [과형성 용종](https://commons.wikimedia.org/wiki/File:Hyperplastic_polyp_--_high_mag.jpg) | 표면 쪽에서 두드러지는 톱니 모양의 내강 | 횡단면 · 위치 78% |
| [무경성 톱니모양병변](https://commons.wikimedia.org/wiki/File:Sessile_serrated_adenoma_3_intermed_mag.jpg) | 깊은 쪽까지 이어지는 주름과 확장되고 옆으로 휘는 샘 바닥 | 종단면 · 샘 기저부 |
| [정상 점막과 관상선종, University of Utah WebPath](https://webpath.med.utah.edu/GIHTML/GI068.html) | 정상과 비교한 선종의 샘 밀집도, 핵의 길이와 높이 차이 | 종단면 · 400× |
| [정상 대장의 PAS 반응, IJMS 그림 1C](https://www.mdpi.com/1422-0067/20/18/4580) | 점액의 자홍색 반응과 기저막 | 같은 시야에서 H&E와 PAS 전환 |

## 모형의 범위

- `src/anatomy.ts`는 샘, 절단면, 상피세포 주소와 병변별 형태를 정의합니다. `src/slide.ts`는 염색 농도와 깊이에 따른 흐림을 계산합니다. 초점 범위는 가상 4 µm 절편을 기준으로 합니다.
- 조직 모드에서 3D 표면의 샘 입구, 조직 옆면 네 곳, 2D 절편은 같은 샘의 중심선과 단면을 사용합니다. 입체 조직의 색과 굴곡은 구조를 알아보기 쉽게 표현했습니다. 세포 모드는 현재 모의 절편에 걸린 상피세포의 주소, 세포 유형과 핵 위치를 공유해 선택한 세포와 인근 세포를 펼쳐 보여줍니다. 세포 간 거리와 3D 내부 과립은 설명용 도식입니다. WebGL 2를 쓸 수 없으면 간소화된 도식을 표시합니다.
- 병변은 대표적인 차이를 강조한 합성 예시입니다. 실제 표본의 다양성과 진단 기준 전체를 담지 않습니다. 수치, 염색, 미세 움직임 및 광학 효과는 교육용 근사치이며 전문가의 병리 검토 전입니다. 진단에 사용할 수 없습니다.
- 조직 그림과 모형은 코드로 생성합니다. 외부 원문과 표본은 새 탭으로 연결합니다. [Human Protein Atlas](https://www.proteinatlas.org/learn/dictionary/normal/colon), [Histology Guide](https://www.histologyguide.com/slideview/MH-123-colon/14-slide-1.html), [대장 점액 염색 비교 논문](https://www.mdpi.com/1422-0067/20/18/4580), [Serrated lesions](https://www.pathologyoutlines.com/topic/colonserratedlesions.html), [Adenoma overview](https://www.pathologyoutlines.com/topic/colontumoradenoma.html) · courtesy of PathologyOutlines.com. [글꼴과 라이브러리 이용 조건](public/THIRD-PARTY-NOTICES.txt)

## 실행과 검증

Node.js 24와 npm을 기준으로 합니다.

```sh
npm ci
npm run dev
npm test
npm run test:browser
```

브라우저 테스트는 실제 빌드를 임시 HTTP 서버의 `/patho-slide/` 경로에서 실행합니다. 시스템 Chromium이 없으면 `npx playwright install chromium`으로 설치하거나 `CHROMIUM_PATH`로 경로를 지정합니다. 별도 서버 없이 빌드만 하려면 `npm run build`를 사용합니다.

## 렌더링과 성능 확인

- 기본 위치의 H&E 횡단면, 사선면, 종단면은 미리 생성한 WebP로 먼저 볼 수 있습니다. 이동 중에는 기존 화면과 전체 절편 지도를 함께 사용합니다. Web Worker가 바뀐 영역을 계산하고 마지막 입력에 맞게 고해상도 화면을 갱신합니다. 염색과 초점은 절편의 같은 픽셀과 세포 주소를 재사용합니다.
- 최근 정밀 화면은 세포 번호와 함께 저장합니다. 단일 보기에서는 최대 320만 픽셀, 비교 보기에서는 표본마다 최대 71만 픽셀을 유지합니다. 시야를 다시 열 때 위치, 배율, 표본, 절단면, 염색, 초점과 픽셀 크기가 일치하는 것만 재사용합니다.
- 3D 조직 모델은 OffscreenCanvas와 WebGL 2를 지원할 때 별도 워커에서 그립니다. 지원하지 않는 환경에서는 직교 투영 모형을 사용합니다. 작은 3D 창에서는 화면에 그리는 삼각형 수를 줄이고, 시점이 유지되는 동안 최근 절단면을 최대 네 장까지 재사용합니다. 조직 표현을 변경하면 Chromium이 준비된 환경에서 `npm run specimens`로 `public/specimens`를 갱신합니다.
- `npm run build` 후 `npm run bench`로 기본 시야에서 각 동작을 6회 반복합니다. 입력부터 슬라이드 캔버스가 바뀐 뒤의 첫 애니메이션 프레임까지, 그리고 마지막 정밀 렌더링까지 걸린 시간의 중앙값을 밀리초로 출력합니다. 이전 빌드 폴더는 `npm run bench -- /path/to/previous/dist`로 측정합니다. 환경, 브라우저와 화면 크기에 따라 결과가 달라질 수 있습니다.

## GitHub Pages

`main` 브랜치에 변경 사항을 푸시하면 GitHub Actions에서 테스트와 빌드를 실행한 뒤 `dist/`를 배포합니다. Actions → Deploy Patho Slide to GitHub Pages → Run workflow에서도 배포할 수 있습니다. Vite는 정적 파일과 Web Worker를 상대 경로로 연결합니다.
