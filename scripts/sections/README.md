# 사람 조직의 직교 단면과 입체 표시

[학습 화면](https://moonflute.github.io/patho-slide/#anatomy/tissue/lobule) · [표본별 원출처와 가공 방법](../../public/specimens/tissue.html) · [입력 명세](sources.json) · [절단 범위와 검사값](crops.json)

2026-12-26에 BioImage Archive의 세 연구에서 자료별 저자, 공개 상태와 CC BY 4.0 표기를 확인했다. 공개한 부피와 대표 영상, 관찰 영역, 세 염색 사진의 가공본도 CC BY 4.0이다. 원 자료는 파일마다 범위가 다르며, 전장 표본이나 육안 해부 모형과 좌표가 일치하지 않는다.

| 자료 | 원자료 | 표시 격자 X × Y × Z | 확인한 내용 |
|---|---|---|---|
| [유방 종말관소엽단위](https://doi.org/10.6019/S-BIAD1136) | Paavolainen 외. 광시트, KRT8, image_54.tif | 240 × 200 × 112 | 개별 파일 목록과 TIFF의 격자 간격을 대조했다. 16비트 원본에서 발췌한 56개 바이트 범위를 [검사값](ranges.sha256)으로 확인한다. |
| [신장 생검](https://doi.org/10.6019/S-BIAD4204) | Ronchi. SBF-SEM 개관 영상 | 288 × 236 × 76 | 원자료와 배포 영상의 해당 8비트 화소가 같다. 깊이 간격은 연구 설명과 TIFF 머리말이 서로 달라 XY에서만 측정한다. |
| [기증자 췌장](https://doi.org/10.6019/S-BIAD2917) | Hessel과 Salg. 미세 CT와 H&E, 인슐린, Ki-67 | 228 × 224 × 128 | P_6_10_2 코어. WEBKNOSSOS의 3036·4034번 전체 평면과 저장소의 TIFF를 각각 비교한다. 3036번의 발췌 영역도 대조한다. 세 절편은 다른 깊이의 실제 사진으로, 미세 CT와 자동 정합하지 않는다. |

## 변환과 검증

일반 빌드는 전처리한 파일을 읽는다. 아래 명령은 원자료부터 재현할 때 저장소 루트에서 실행한다. curl, Python 3.12.14, NumPy 2.5.5, SciPy 1.17.0, Pillow 13.0.0, Node 24 및 sharp 0.35.6을 사용했다. 저장 경로는 저장소 밖의 별도 디렉터리다.

```sh
python3 scripts/sections/obtain.py ../tissue-source --download
python3 scripts/sections/bake.py ../tissue-source
node scripts/sections/pictures.mjs ../tissue-source
node scripts/sections/credits.mjs
node --test tests/tissue.test.mjs tests/barrier.test.mjs tests/media-rights.test.mjs
npm run build
npm run test:tissue
npm run bench:tissue
```

- 다운로드 옵션을 생략하면 캐시가 비어 있을 때 접속하지 않는다. 발췌 구역의 SHA-256과 크기를 검증하는 단계는 `bake.py`다. 처음부터 입력을 교체해 검토할 때만 `--record`로 명세를 갱신한다. [다른 저작물의 확인 절차](../rights/README.md)도 따른다.
- 좌표는 0부터 시작한다. 입력 구간은 시작 포함, 끝 제외다. 배열은 X가 가장 빨리 변한다. 유방·췌장은 2 × 2 × 2 평균과 8비트 표시 변환을 거쳤다. 신장은 전체 발췌 영역을 원격자 간격으로 보존했다. 배포 파일에서는 인접한 격자 예측의 잔차와 선택 영역 비트열을 이어 붙여 DEFLATE로 압축한다. 원본 TIFF의 전체 비트 깊이를 제공하는 뷰어는 아니다.
- 금색 선은 화면에 제공한 영상값으로 찾은 관찰 예시다. 유방·신장은 밝기 기준에 맞고 지정한 지점과 연결된 신호를, 췌장은 근방의 명암 변화가 작은 영역을 표시한다. 세포·췌도·혈관의 전문의 분할로 취급하지 않는다. 각 기준과 좌표는 [출처 페이지](../../public/specimens/tissue.html)에 적었다.
- 3D 표시용 표면과 단면은 같은 격자를 쓴다. 입체 표면을 평활화한 뒤에도 절단면의 명암과 형광 투영에는 배포용 영상값을 사용한다. 형광 투영은 시선 방향에서 가장 많이 가로지르는 축의 각 평면에서 강도를 비교한다. 비스듬한 시점은 평면 안에서 보간한다. 회전 중에는 미리보기를 그리고 정지 후 모든 평면을 평가한다.
- 표면 렌더러의 소스는 [surface.cpp](../barrier/surface.cpp)다. Zig 0.13.0으로 `node scripts/barrier/build.mjs`를 실행하면 WebAssembly 모듈을 다시 만든다. `pictures.mjs`는 같은 모듈로 세 미리보기를 만든다. 원자료 경로를 생략하면 염색 사진을 변환하지 않는다.
- 복사한 링크는 방향, XYZ 지점과 표면·투영·관찰 영역·블록 선택을 보존한다. 환자 정보와 사용자 기록은 포함하지 않는다. 확대율과 임의 회전, 명암 설정은 각 화면에서 따로 조정한다.
