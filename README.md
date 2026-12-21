# Patho Slide

[**Patho Slide 실습실 열기**](https://moonflute.github.io/patho-slide/)

정상 대장 점막을 3D로 돌려 보고, 같은 샘이 절단 방향에 따라 어떻게 보이는지 확인하는 병리학 학습용 프로토타입입니다. [전체 기획](PLAN.md)의 GI-01 모형을 중심으로 5개 학습 시작점을 제공합니다.

## 첫 관찰

1. 왼쪽 모형에서 대장샘 입구를 누릅니다. 선택한 샘이 오른쪽 슬라이드의 가운데로 이동합니다.
2. 절단 위치를 50%에 두고 횡단면, 사선면, 종단면으로 바꿔 봅니다. 모형을 드래그해 시점을 돌려도 절편은 유지됩니다.
3. 슬라이드를 드래그하여 시야를 옮기고 100×에서 전체 윤곽을 확인합니다. 400×로 확대해 H&E와 PAS의 점액 표현을 비교합니다.
4. 구조 표시를 켜고 이름을 선택하면 설명과 근거 링크가 열립니다. 두 화면 사이의 연결 버튼으로 절편을 고정할 수 있습니다.
5. 관찰 저장으로 설정과 메모를 브라우저 저장소에 기록합니다. 다른 기기나 다른 사이트 주소와 동기화되지 않습니다.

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

## 모형의 범위

- `src/anatomy.ts`에서 샘의 축과 반경, 절단면을 정의합니다. `src/model.ts`는 Three.js로 모형의 표면을 그립니다. WebGL 2를 사용할 수 없으면 Canvas로 각 면을 투영합니다.
- `src/slide.ts`는 절단면상의 좌표에서 샘과 조직 성분을 계산합니다. 샘 단위로 위치가 대응하며, 3D 표면에 그려진 개별 세포와 2D 세포가 일대일로 대응하지 않습니다.
- 염색, 초점, 배율, 눈금과 미세 움직임은 교육용 근사 표현입니다. 실제 표본과 병리 전문가의 대조 검토가 필요하며, 임상 진단에 사용할 수 없습니다.
- 모형과 조직 그림은 코드로 생성합니다. 실제 표본, 논문, 외부 자료는 [학습 항목](src/lessons.ts)의 원문 링크로 제공합니다. [라이브러리 및 글꼴 이용 조건](public/THIRD-PARTY-NOTICES.txt)
