# 전장 슬라이드의 피라미드와 고배율 타일

[표본별 원자료](../../public/wsi/collections.html) · [저작권 대조](../rights/README.md) · [고배율 측정치](selection.json) · [피라미드 측정치](baseSelection.json) · [화면에서의 검토](../../docs/resident-review.md)

**범위**　기존 피라미드 45개와 두 관찰점 주변의 원해상도 영역을 구분한다. 고배율용 파일은 4,270개다. 이 중 배포 직전의 WebP를 동일한 바이트로 재현할 수 있었던 35개 표본의 원해상도 RGB 3,391개에서 후보를 만들었다. 별도로 피라미드의 타일 13,596개 중 35개 스캔의 최상세 단계 5,856개에서 24,000바이트 이상인 RGB 구역 1,675개를 대조했다. 더 작은 단계와 스캔 미리보기는 유지한다. 색상은 추출한 DICOM의 디코딩 결과를 기준으로 한다. 스캐너의 원래 색 정확도나 병리학적 판독 성능을 보장하지 않는다.

## 채택 기준

1. 크기, 좌표, 이전 배포본의 SHA-256을 확인한다. 24,000바이트 미만의 타일은 유지한다. 후보는 추출한 RGB에서 직접 인코딩한 AVIF 4:4:4다. 리사이즈, 추가 색 변환, 선명화나 원본 WebP의 재압축은 하지 않는다. 두 형식 모두 손실 압축이다.
2. 용량이 적어도 6% 작아야 한다. 두 형식을 각각 같은 RGB와 비교한다. RGB PSNR은 0.35 dB 이상, 각 색 채널과 어두운 영역 및 가장자리는 0.10 dB 이상, 휘도는 0.05 dB 이상 개선되어야 한다. 평균 채널 오차의 절댓값은 각 0.45 계조 이하여야 한다. 모든 채널의 절대 오차를 모은 99백분위수는 증가하지 않고, 겹치지 않는 8 × 8 창의 휘도 SSIM 평균은 떨어지지 않아야 한다.
3. 어두운 영역은 원본에서 R + G + B < 560을 만족한 픽셀이다. 가장자리는 왼쪽 및 위쪽 픽셀과의 녹색 채널 차이의 절댓값 합이 22 이상인 픽셀이다. 각 영역이 비어 있으면 해당 지표는 제외한다. 두 영역 모두 조직학적 분할을 의미하지 않는다.
4. 같은 검사를 sharp와 Chromium 양쪽에서 통과해야 한다. 브라우저에서는 HTML 이미지와 `createImageBitmap`의 모든 sRGB 캔버스 픽셀도 대조한다. 불일치하거나 치수가 다르면 채택하지 않는다.
5. [선정 기록](selection.json)은 채택한 타일의 표본별 용량·원자료·이전 및 현재 바이트에 대한 합산 해시와 두 디코더의 측정치를 담는다. 경로는 [고배율](../../src/detailFormats.ts)과 [피라미드](../../src/pyramidFormats.ts) 조회표에서 확인한다. 해시는 경로 순으로 각 타일을 `경로 공백 SHA-256 줄바꿈` 형태로 이어 붙인 UTF-8의 SHA-256이다. 경로에는 확장자와 `public/wsi/`를 넣지 않는다. 해당 릴리스의 이전 파일은 `reference` 커밋에 있다.

## 재현

일반 빌드는 변환을 실행하지 않는다. 네트워크가 필요 없는 비교에는 Node 24, sharp 0.35.6, Playwright 및 Chromium, 원자료 추출 후의 RGB와 이전 배포본을 사용한다. RGB는 8비트 3채널 행 우선이다. 저장소 외부 자료 폴더에서 `lab17/표본/detail/행-열-폭-높이.rgb`는 원래 WebP 품질 88·effort 2, `lab21/표본/detail/행-열-폭-높이.rgb`는 품질 84·effort 1로 인코딩한 두 묶음이다. AVIF 후보는 각각 품질 75, 70에 effort 4다. 입력이 바뀌면 이전 캐시를 섞지 않는다.

```sh
npm install --prefix ../imaging-tools sharp@0.35.6
NODE_PATH=../imaging-tools/node_modules node scripts/tiles/encode.mjs ../source ../reference/public/wsi ../tile-cache
node scripts/tiles/browser.mjs ../source ../reference/public/wsi ../tile-cache
node scripts/tiles/browser.mjs ../source ../reference/public/wsi ../tile-cache --benchmark
node scripts/tiles/promote.mjs ../source ../tile-cache
```

피라미드는 `lab17/표본/slide.rgb`와 `lab21/표본/slide.rgb`에 최상세 단계의 전체 RGB를, 같은 폴더의 `info.json`에 폭과 높이 `width`, `height`를 둔다. 512픽셀 단위로 자르고 모서리의 일부 타일은 채우지 않는다. 두 묶음의 이전 WebP 품질·effort는 각각 81·2와 78·1이다. AVIF는 effort 4로 품질 68 또는 66부터 시작한다. 통과하거나 용량이 큰 경우 1 낮춰 보고, 실패하되 용량이 10% 넘게 줄었으면 1 올려 본다. 모든 조건을 통과한 후보 중 더 작은 것을 브라우저에서 대조한다.

```sh
NODE_PATH=../imaging-tools/node_modules node scripts/tiles/baseEncode.mjs ../source ../reference/public/wsi ../pyramid-cache
node scripts/tiles/browser.mjs ../source ../reference/public/wsi ../pyramid-cache --base
node scripts/tiles/browser.mjs ../source ../reference/public/wsi ../pyramid-cache --base --benchmark
node scripts/tiles/promote.mjs ../source ../pyramid-cache --base
```

`browser.mjs`는 로컬 브라우저에서 메모리로 공급한 파일만 읽는다. `--benchmark`는 네트워크 시간을 제외한 6개 타일 묶음의 해독 시간을 잰다. `promote.mjs`는 기본으로 변경 없이 검사한다. 처음 교체할 때는 현재 작업 트리에도 이전 타일이 있어야 한다. 검토 후 `--write`를 붙이면 기존 파일을 외부 캐시에 백업하고 검사한 파일만 교체한 뒤 목록과 측정치를 갱신한다. `node scripts/tiles/index.mjs --generate`는 저장소의 파일만으로 조회표를 복원한다.

`npm run test:tiles`는 표본 전환 중 이전 좌표의 지연 저장, 이미지 해독 실패, 재요청과 메모리 반환을 확인한다. `npm run bench:tiles`는 12개 표본의 첫 번째와 두 번째 관찰점으로 이동해 화면 갱신 및 타일 준비 시간을 기록한다. 표본 선택과 확대 동작 중 프레임 빈도는 별도의 `bench:desktop`에서 측정한다.

## 보관한 WebP와 교대로 측정

```sh
TILE_REFERENCE=../tile-cache/previous NETWORK=65,2500000 WIDTH=1440 MODES=wbbwbwwb npm run bench:tiles
TILE_REFERENCE=../tile-cache/previous NETWORK=65,2500000 WIDTH=390 MODES=wbbwbwwb npm run bench:tiles
TILE_LEVEL=base TILE_REFERENCE=../pyramid-cache/previous NETWORK=65,2500000 WIDTH=1440 MODES=WbbWbWWb npm run bench:tiles
TILE_LEVEL=base TILE_REFERENCE=../pyramid-cache/previous NETWORK=65,2500000 WIDTH=390 MODES=WbbWbWWb npm run bench:tiles
```

`TILE_REFERENCE`는 `표본/detail/행/열.webp`를 담은 폴더다. `TILE_LEVEL=base`에서는 `표본/최상세 단계/행/열.webp`를 사용한다. 이전 버전의 `public/wsi`를 직접 지정해도 된다. 측정 서버는 해당 옵션을 사용하여 로컬에서만 교체한 타일의 원래 바이트와 형식을 돌려준다. `NETWORK`는 Chromium이 적용할 지연 시간(ms)과 초당 바이트다. `w`는 이전 파일과 HTML 이미지, `W`는 이전 파일과 비트맵, `i`는 현재 파일과 HTML 이미지, `b`는 현재 파일과 비트맵을 뜻한다. 각 문자가 12개 표본의 한 차례 방문이다. 두 차례씩 첫째와 둘째 관찰점을 번갈아 쓴다.
