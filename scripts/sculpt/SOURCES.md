# 정밀 해부 모형 제작

기본 웹 빌드는 저장소의 압축 파일과 미리보기를 그대로 사용합니다. 모형을 다시 만들 때만 Blender 4.3과 원본 사구체가 필요합니다. 모든 명령은 저장소 루트에서 실행합니다.

## 자료와 사용 범위

- 신장 사구체는 Heidi Schlehlein, HuBMAP Human Reference Atlas, [3D Glomerulus Functional Tissue Unit (FTU) v1.0](https://doi.org/10.48539/HBM523.RDFD.869), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)의 3D 모형을 가공했습니다. 좌표 변환과 정점 병합 후 Blender에서 들세동맥, 날세동맥, 모세혈관과 족세포 15개를 각각 단순화하고 색상, 표면 질감, 조명, 음영을 적용했습니다. [배포용 크레딧](../../public/specimens/sculpt.html)은 뷰어 하단에서도 열립니다.
- 다른 여섯 모형은 자체 제작했습니다. 융모 상피와 유미관, 간세포판과 혈관, 푸르키네세포의 평면 가지돌기, 과립구의 핵엽과 입체 과립 분포를 코드로 구성합니다. 덮개를 열거나 구조를 강조한 교육용 모형입니다. 세포 개수와 상대 크기는 계측값이 아닙니다.
- 비교 사진은 앱에 포함된 [GTEx](../../public/wsi/source.html#gtex), [소뇌 스캔](../../public/wsi/library.html#cerebellum)과 [Makysm의 혈액도말](../../public/wsi/library.html#blood)입니다. 같은 환자나 같은 위치를 재구성했다는 의미는 없습니다.

## 재생성

```sh
mkdir -p /tmp/patho-renal
curl --fail --location https://cdn.humanatlas.io/digital-objects/3d-ftu/glomerulus/v1.0/assets/glomerulus.glb --output /tmp/patho-renal/glomerulus.glb
blender -b -t 3 --factory-startup --python-exit-code 1 --python scripts/sculpt/renal.py -- /tmp/patho-renal/glomerulus.glb /tmp/patho-renal
blender -b -t 3 --factory-startup --python-exit-code 1 --python scripts/sculpt/build.py -- /tmp/patho-renal
npm run build
npm run sculpt-posters
npm test
npm run build
npm run test:sculpt
```

개별 모형만 만들 때는 build.py 명령 끝과 미리보기 명령에 ID를 넘깁니다. 예를 들어 `npm run sculpt-posters -- L-06-0`은 호중구 한 장을 갱신합니다. 신장 이외의 모델만 재생성하면 GLB 다운로드와 renal.py를 생략할 수 있습니다.

## 파일 구조와 렌더링

`*-sculpt.vol`과 `*-sculpt-draft.vol`은 zlib으로 압축한 삼각형 메시입니다. 압축을 풀면 little-endian uint32 정점 수와 인덱스 수, 12바이트 정점 배열, uint32 삼각형 인덱스가 이어집니다. 각 정점에는 부호 있는 16비트 좌표 3개, 부호 있는 8비트 법선 3개와 재질 번호, 미리 계산한 주변광 차폐, 색 변화가 1바이트씩 있습니다. 모형의 상대 좌표계와 절편 연동 좌표계는 독립적입니다.

그래픽 가속을 쓸 수 있으면 WebGL 2가 렌더링합니다. 나머지 환경에서는 워커 두 개가 저해상도 조작과 정지 시 정밀 표시를 나눠 맡습니다. `SCULPT_GL=1 npm run test:sculpt`는 가속 없는 로컬 Chromium에서 WebGL 2 경로를 별도로 확인합니다.

`npm run bench:sculpt`는 1440×900 Chromium에서 사구체와 호중구를 방향키로 회전시킵니다. 준비 프레임 20개 이후 98회 입력하는 동안 캔버스에 제출한 프레임 수, 갱신 간격의 중앙값과 95백분위수, 정지 후 정밀 표시까지의 시간을 기록합니다. GPU가 디스플레이에 최종 출력한 프레임 수와는 다를 수 있습니다.
