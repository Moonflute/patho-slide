# 장기별 검사 사진 선별

공개 논문 12편의 그림 14개에서 현미경 시야 84개를 나눴다. [저자·DOI·그림 번호·패널과 이용 조건](../../public/specimens/assays.html)을 사진별로 연결한다. 가공본은 각 원그림의 [CC BY 2.5](https://creativecommons.org/licenses/by/2.5/) 또는 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)을 따른다. 각 원문의 라이선스와 그림에 별도 저작권 문구가 있는지 확인한 뒤 추가한다. 공개 열람만 허락된 사진은 넣지 않는다.

## 재현

일반 빌드는 저장된 정적 파일을 사용한다. 사진을 다시 만들 때만 Node 24, sharp 0.35.6, Poppler의 `pdfimages`, `curl`이 필요하다. 저장소 루트에서 실행한다.

```sh
cache="$(mktemp -d)"
npm install --prefix "$cache/tools" --no-save sharp@0.35.6
export NODE_PATH="$cache/tools/node_modules"
node scripts/assays/publish.mjs "$cache" --fetch
node scripts/assays/previews.mjs
node scripts/assays/credits.mjs
node tests/assays.test.mjs
npm run build
npm run test:assays
```

- `articles.json`은 PMC Open Access 보관본 URL, 판본, 저자, 라이선스, 파일과 추출 사진의 SHA-256을 기록한다. 저장소 외부에 원자료가 이미 있으면 `--fetch`를 생략한다. PDF는 해당 쪽의 첫 내장 그림을 추출한다. 파일과 그림이 모두 일치해야 계속한다.
- `frames.mjs`의 각 직사각형은 왼쪽·위 끝을 포함하고 오른쪽·아래 끝을 제외하는 원그림 픽셀 좌표다. 패널 크기를 유지한다. 미리보기 10장만 축소한다. 색 정규화, 선명화, 원자료의 신호 복원이나 합성은 하지 않는다.
- `publish.mjs`는 WebP 품질 89 또는 94로 내보낸다. 손실 압축으로 작은 신호나 색이 달라질 수 있다. `assets.json`에 가로·세로·바이트 수·파일 SHA-256을 기록하고 뷰어용 `src/clinical/plates.ts`를 쓴다. 코덱 버전이나 플랫폼을 바꿨다면 원자료 대조와 화면 검사를 다시 한다.
- `src/clinical/directory.ts`에서 검색어와 연결할 장기를, `studies.ts`에서 같은 증례인지와 관찰 구획·해석 주의점·출처 및 복습 문제를 정의한다. 도판별 서지정보는 해당 논문으로 연결한다. 별도 증례의 전장 표본은 조직 소견을 따로 볼 때만 연다.

## 선별과 판독 한계

식도 사진 `cle` A–C는 Cabibi 등의 그림 1(CC BY 2.5)이다. C는 H-03과 같은 파일을 읽는다. `muc`는 Lavery 등의 그림 4A와 B(CC BY 4.0)에서 저자의 패널 기호를 유지했다. 유문샘은 별도 비교 조직이다. 다른 모든 도판은 CC BY 4.0이다.

신장 도판 `spike`의 F는 그림 표지와 범례가 달라 제외했다. 폐 점액 도판 `mucin`의 마지막 열도 면역표지자 서술이 일치하지 않아 제외했다. 간 섬유화의 A–L은 원그림의 왼쪽 위에서 행 순서로 부여한 화면 식별자다. 유방 소엽암의 단백질과 유전자 결과는 저자의 설명을 따른다.

논문 그림에는 원래 축척, 화살표 또는 결과 표기가 남아 있을 수 있다. 해설 가리기는 화면에 덧붙인 설명만 가린다. 확대 연동은 각 사진을 화면에 맞춘 크기에 대한 상대 배율이다. 사진 사이의 같은 세포·동일 좌표 대응, 신호 수 계측, IHC 점수 산정이나 임상 판독에는 사용할 수 없다.
