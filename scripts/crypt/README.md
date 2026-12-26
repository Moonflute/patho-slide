# 사람 대장샘을 돌려 보는 실습

[샘염](https://moonflute.github.io/patho-slide/#anatomy/crypt/cryptitis) · [샘농양](https://moonflute.github.io/patho-slide/#anatomy/crypt/abscess) · [그림별 출처](../../public/specimens/crypt.html)

## 원자료 확인

Satoshi Nojima 외, *A Novel Three-Dimensional Imaging System Based on Polysaccharide Staining for Accurate Histopathological Diagnosis of Inflammatory Bowel Diseases*. Cell Mol Gastroenterol Hepatol 14(4), 905–924, 2022. [DOI](https://doi.org/10.1016/j.jcmgh.2022.07.001) · [PMC9500441](https://pmc.ncbi.nlm.nih.gov/articles/PMC9500441/). © 2022 The Authors. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

[저자와 파일별 SHA-256](source.json)은 PMC9500441.1의 출판 PDF와 네 편의 보충 영상에 대응한다. 본문과 JATS의 이용 조건, 그림 설명, 보충 자료의 연결을 확인했다. 선택한 그림과 영상에서 별도의 제3자 권리 표기는 찾지 못했다. 재사용할 경우 원저자와 출처, 이용 조건, 가공 내용을 보존한다.

| 화면 | 원자료 | 읽을 때 유의할 점 |
|---|---|---|
| 곧은 샘 | 보충 영상 1, 그림 3B–D | 형광이 술잔세포에만 특이적이지 않다. 세포 위치와 MPO 대조를 확인한다. |
| 샘염 | 보충 영상 2, 그림 5A | 166·279 μm의 광학 단면. 하늘색은 저자가 PAFhy 양성 소견과 크기를 근거로 표시한 호중구로, 주변 세포도 포함했다. |
| 샘농양 | 보충 영상 3, 그림 5B·C | 244·282 μm의 단면. 보충 영상에서는 미세농양에 이어지는 호중구만 표시했다. 그림 5C는 별개의 샘 두 개다. |
| 샘 비틀림 | 보충 영상 4, 그림 8A·C | 표면의 색은 분리한 네 샘을 구분한다. 그림 8C에는 비교군별로 다른 대표 예가 나온다. |

부피 영상을 다시 분할하거나 임의의 절단 각도를 추론하지 않았다. 자료 내에 제시된 착색과 화살표를 보존한다. 그림 5의 유리 슬라이드는 **인접 조직**에서 제작했다. 광학 단면의 Z는 레이저가 지나간 특정 높이이며 H&E나 PAS 절편의 위치를 뜻하지 않는다. 두 염색을 함께 볼 때 같은 종류의 부분(저배율 또는 확대)을 선택해도 좌표는 정합되지 않는다. 호중구의 이동이나 염증의 경과를 촬영한 영상이 아니다.

## 재현

[공개 원본 폴더](https://pmc-oa-opendata.s3.amazonaws.com/?list-type=2&prefix=PMC9500441.1/)에서 `PMC9500441.1.pdf`, `mmc1.mp4`부터 `mmc4.mp4`까지를 별도 작업 폴더에 둔다. 일반 배포 빌드에서는 원자료나 외부 접속이 필요 없다. Python 3과 Pillow, FFmpeg, Poppler, Node 24와 sharp 0.35.6을 사용했다. 다음 명령은 저장소 루트에서 실행한다.

```sh
python3 scripts/crypt/extract.py ../originals ../sheets
npm install --prefix ../image-tools sharp@0.35.6
NODE_PATH=../image-tools/node_modules node scripts/crypt/images.mjs ../sheets ../generated
diff -qr ../generated public/specimens/crypt
node scripts/crypt/credits.mjs
node tests/crypt.test.mjs
npm run build
npm run test:crypt
```

1. 원본을 해시로 대조한다. 1,000프레임 안에서 반복되는 회전 중 첫 주기에서 96개 시점을 고른다. 원본 시점 번호는 0부터 센 `round(333 * i / 96)`이다. 부호화된 영상의 BT.709 색 변환을 적용해 RGB로 해독한다. 검은 여백을 잘라내고 음성 트랙은 추출하지 않는다.
2. 연속 8개를 4 × 2로 묶어 WebP 품질 90으로 저장한다. 48개 축소 시점은 8 × 6 한 장이다. 미리보기는 각 2시점 중 앞 시점을 표시하며 정밀 묶음이 준비되면 정확한 시점으로 바뀐다. 보간으로 중간 구조를 합성하지 않는다.
3. 출판 PDF를 300 dpi로 렌더링한다. [사진별 경계](fields.json)는 그림 번호, PDF 페이지(1부터), 왼쪽 x, 위 y, 오른쪽 x, 아래 y다. 오른쪽과 아래 경계는 포함하지 않는다. 확대 메뉴는 이 사진 속의 개별 패널을 가리킨다. 시점에 따라 새 사진을 생성하지 않는다.
4. 원본 녹색 신호, 회색 배경, 하늘색 호중구와 네 색의 표면이 보이는지 확인한다. 단면의 깊이와 색은 원 그림 범례와 대조한다. 모든 파일은 [검토한 미디어 목록](../rights/media-lock.json)의 `colon-3d` 그룹에 포함된다.

## 검증한 범위

`tests/crypt.test.mjs`는 384개 시점과 17개 그림, 조각 선택 및 주소 복원, 메모리 반환을 검사한다. `tests/crypt-browser.mjs`는 각 시점 묶음의 실제 해독, 4문항, 두 염색의 저배율·확대 전환, 창 확대, 자판 이동, 15가지 화면 크기, 선택한 사진만 재시도하는 동작을 검사한다. 검사 결과는 [화면 검토 기록](../../docs/resident-review.md)에 남긴다.
