# 증례 비교용 자료

[실습](https://moonflute.github.io/patho-slide/#atlas/cases/sampling) · [저자와 원그림](../../public/specimens/cases.html) · [출처 대조](../rights/README.md)

33편에 실린 그림 65개에서 현미경 사진과 검사 자료 197개를 선별했다. 여러 패널이 한 PDF 이미지에 묶인 경우도 있고, 한 그림이 여러 이미지로 나뉜 경우도 있다. 추출 기록 73개와 실습 과제 56개, 패널 수와 환자 수는 각각 다른 단위다. 전장 참고 시야 9개는 기존 NCI IDC 영상의 타일을 재사용한다.

## 원본과 저작권

- `papers.json`에 원문 식별자, 저자명, 논문명, DOI, 이용 조건, 고지 및 검토한 PMC XML의 SHA-256을 기록했다. PMC8418853에는 별도 저작권 문구가 없어 원문 서지정보를 함께 표기했다. 패널과 그 축소본은 원저작물별 CC BY 4.0(183개 원패널), 3.0(13개), 2.0(1개) 조건을 따른다.
- `sources.json`의 키는 원본 추출 단위다. 파일과 서명, 원본 그림 번호와 링크의 조각 식별자를 담는다. PDF는 페이지 번호와 해당 페이지에서의 이미지 인덱스, 추출 결과 서명을 고정한다. `rgb`가 참이면 Poppler의 색 변환 경로를 사용한다. 별도 벡터 화살표·문자·눈금 등이 있는 경우 `render`의 해상도(dpi), 왼쪽·위쪽 좌표, 너비·높이로 원페이지 일부를 렌더링한다.
- `panels.json`은 사진 키, 추출 단위, 원문 패널 문자와 잘라낸 영역으로 대응한다. 좌표 순서는 왼쪽, 위, 오른쪽, 아래다. 오른쪽과 아래 경계는 포함하지 않는다. `assets.json`은 공개된 WebP의 픽셀 크기, 바이트 수와 SHA-256이다. 원본 그대로 제공하는 WebP도 검사한다.
- `lossless.json`에 별도로 표시한 형광 신호 및 그래프 등 22개는 발췌한 RGB를 무손실 WebP로 저장하고 다시 해독한 모든 픽셀을 대조한다. 원래 저널의 압축 손실까지 되돌리지는 않는다. 다른 신규 사진은 잘라낸 원자료를 품질 89로 변환했다.
- `thumbnails.mjs`로 실습 목록의 축소본 55개를 따로 만든다. 같은 사진으로 시작하는 과제는 표지를 공유한다. 축소본은 확대와 판독에 쓰지 않는다.
- 원문과 그림별 이용 조건은 별도로 확인한다. 논문 전체의 조건이 다른 출처에서 재인용한 그림까지 포괄한다고 가정하지 않는다. PMC13814638의 그림 2는 사용하지 않았다. 그림 설명과 본문이 상충하는 사례, 원문 삽입 사진, 별도 판독 한계가 있는 사진은 출처 페이지에 명시했다.
- 자동 검사는 이미 확인한 원본, 메타데이터, 추출 결과, 연결 경로가 바뀌었는지 검사한다. 저작자 권리 관계와 의학적 적합성은 사람이 검토해야 한다.

## 재현

일반 사이트 빌드는 저장된 사진을 따른다. 다시 추출할 때에는 Node 24, Python 3.10 이상, Poppler의 `pdfimages`와 `pdftoppm`(26.05.0), sharp 0.35.6 및 curl을 사용했다. 원자료 캐시는 웹 루트와 저장소 밖에 둔다. 아래 명령은 저장소 루트에서 실행한다. `--fetch`는 없는 원문을 PMC Open Access의 해당 판본에서만 받는다.

```sh
npm install --prefix ../imaging-tools sharp@0.35.6
python3 scripts/cases/verify.py ../paper-cache --fetch
NODE_PATH=../imaging-tools/node_modules node scripts/cases/publish.mjs ../paper-cache --fetch
node tests/cases.test.mjs
node tests/workups.test.mjs
npm run build
npm run test:cases
npm run test:workups
npm run bench:cases
```

`verify.py --captions`로 원본 설명을 대조한다. 명령을 다시 실행할 때 두 `--fetch`를 생략하면 로컬 자료만 읽는다. 추출 도구가 바뀌면 렌더링이나 색 변환 결과가 달라질 수 있다. 파일 서명이 다르면 원본과 변환 결과를 재검토한다. 필요한 경우에만 `publish.mjs`에 `--record`를 추가해 사진과 `assets.json`을 다시 만든다. `node scripts/cases/catalog.mjs --generate`, `NODE_PATH=../imaging-tools/node_modules node scripts/cases/thumbnails.mjs --generate`, `node scripts/cases/credits.mjs --generate`, `node scripts/start-index.mjs --generate`로 사이트 메타데이터와 출처 페이지를 갱신한 뒤 통합 출처 대조를 진행한다.

## 분자병리 판독 순서

검사 과제 17개는 [원문 자료와 부위 관계](../../src/cases/readouts.ts), [질문 68개와 판독 한계](../../src/cases/workups.ts), [분자 3D 링크](../../src/cases/investigations.ts)를 분리한다. 원저의 같은 조직, 같은 사례, 다른 검체, 불명확한 대응 관계를 나눈다. 숫자로 보고된 FISH 비율 및 염기서열 결과는 논문에서 확인한 값이다. 화면에서 자동 계수하거나 재판독한 값으로 사용하지 않는다.

연습 기록에는 최근 문항 상태만 남는다. 양성·음성 판정 자체를 과제로 삼기 어려운 예에서는 대조군, 해석이 불가능한 이유, 다른 검사 결과와의 차이를 묻는다. 원 논문과 지침에 나온 수치나 절차는 명시한 검사, 장기와 판본에 한해 해석한다. 분자 모형에 연결할 때 다른 표본이나 연구에서 얻은 구조를 구분한다.

## 좌표와 검토

[관찰 설명](../../src/cases/observations.ts)에서 각 원의 중심은 회전 전 시야의 너비와 높이에 대한 백분율로 기록했다. 반지름은 더 짧은 변을 기준으로 한다. 원은 한 가지 예를 가리키며 병변의 경계 또는 정답 영역으로 쓰지 않는다. 판독 근거, 한계 및 근거 문헌은 [과제](../../src/cases/studies.ts)에 있다. 직접 작성한 검토 의견을 내려받을 때에는 직접 표시한 점과 단순히 보고 있던 중심을 구분한다. 회전 후의 화면 좌표를 원본에 역변환해 사진은 픽셀, 전장 표본은 해당 스캔의 원점으로부터 µm로 제공한다.

`test:cases`는 확대·회전·복원, 두 손가락 조작, 좁은 화면, 전장 좌표 이동, 가림 상태와 기록의 로컬 저장·내보내기를 확인한다. `bench:cases`는 두 창을 연동하고 관찰 예시를 켠 뒤 드래그와 휠 입력을 흉내 내며 실제 사진 변환이 달라진 프레임을 센다. 브라우저의 프레임 콜백 수와 저장 파일 수만으로 학습 정확도나 반응성을 판단하지 않는다.
