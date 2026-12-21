# Patho Slide

[**Patho Slide 실습실 열기**](https://moonflute.github.io/patho-slide/)

대장 점막의 입체 구조와 모의 절편을 함께 살펴보는 병리학 학습용 웹 앱입니다. 기초 세포부터 장기별 병변까지 [기획서](PLAN.md)의 186개 주제를 탐색할 수 있습니다. 대장 모형을 활용하는 13개 주제는 실습 화면으로 연결되며, 나머지 173개는 관찰할 구조와 학습 과제를 제공합니다.

## 첫 관찰

1. 정상 점막의 대장샘 입구를 선택합니다. 3D 모형을 회전해도 절단면은 유지됩니다. 횡단면과 종단면을 번갈아 선택해 내강의 모양을 비교합니다.
2. 세포 모드로 전환하고 샘 상피를 누릅니다. 절편에서 청록색 테두리가 있는 세포와 가운데 3D 세포의 번호가 일치합니다. 이웃 세포를 선택해 술잔세포와 흡수상피세포의 차이를 관찰합니다.
3. 400×나 800×에서 H&E와 PAS를 번갈아 선택합니다. 초점을 앞뒤로 옮기며 핵과 점액의 선명도를 살펴봅니다. 구조 표시를 켜고 이름을 누르면 소견과 자료 패널이 열립니다.
4. **4종 비교**에서 정상 대장 점막, 과형성 용종, 무경성 톱니모양병변(SSL), 관상선종을 같은 위치·각도·배율·염색·초점으로 봅니다. 한 시야를 드래그하면 네 시야가 함께 움직입니다. 샘 기저부, 표면 부근, 핵 배열 버튼으로 관심 부위를 바꿉니다.
5. 관찰 저장으로 설정과 메모를 현재 브라우저에 기록합니다. 다른 기기나 다른 사이트 주소와 동기화되지 않습니다.

## 모형의 범위

- `src/anatomy.ts`는 샘, 절단면, 상피세포 주소와 병변별 형태를 정의합니다. `src/slide.ts`는 염색 농도와 깊이에 따른 흐림을 계산합니다. 초점 범위는 가상 4 µm 절편을 기준으로 합니다.
- 조직 모드는 샘 단위의 개요입니다. 세포 모드는 현재 모의 절편에 걸린 상피세포의 주소, 세포 유형과 핵 위치를 공유해 선택한 세포와 인근 세포를 펼쳐 보여줍니다. 세포 간 거리와 3D 내부 과립은 설명용 도식입니다. WebGL 2를 쓸 수 없으면 간소화된 도식을 표시합니다.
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

## GitHub Pages

`main` 브랜치에 변경 사항을 푸시하면 GitHub Actions에서 테스트와 빌드를 실행한 뒤 `dist/`를 배포합니다. Actions → Deploy Patho Slide to GitHub Pages → Run workflow에서도 배포할 수 있습니다. Vite는 정적 파일과 Web Worker를 상대 경로로 연결합니다.
