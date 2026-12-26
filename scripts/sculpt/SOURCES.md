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

## 추가 모형과 병리 사전

폐포와 갑상샘은 스캔의 관찰점을 참고해 직접 만든 모의 조직이다. 불규칙한 3차원 거리장으로 소포·중격과 내강 경계를 만들고, 등치면에서 추출한 삼각형을 단순화해 핵과 모세혈관 등을 추가했다. 콜로이드성 확장 모형은 같은 난수 계열로 소포 크기와 상피 두께를 조절한 예시다. 폐포중격 소실은 같은 공기 공간 사이의 벽을 일부 제거한 예시다. 해당 모형의 조직 색은 관찰용이다.

```sh
python -m pip install numpy==2.3.5 scipy==1.17.0 scikit-image==0.26.0 fast-simplification==0.2.0
python scripts/sculpt/fields.py /tmp/patho-fields
blender -b -t 3 --factory-startup --python-exit-code 1 --python scripts/sculpt/units.py -- /tmp/patho-fields
```

### 신호 경로 모식도

세포막·핵막과 핵공·DNA·RNA·프로테아솜 중심부는 직접 그린 3차원 모식도다. 주요 분자의 윤곽은 아래에서 설명하는 14건 중 12건과 [추가 좌표 7건](../molecular/components.json)을 가공한 것이다. p53 모식도는 2AC0의 DNA 결합 도메인 네 개를, 원자 화면은 1TUP에서 선택한 사슬 하나를 사용한다. 각 도메인의 상대 크기, 생략된 연결부, 포즈와 색 변화는 경로의 순서를 설명하기 위해 배치했다. 추가 자료의 저자 및 DOI는 [신호 경로 출처](../../public/specimens/sculpt.html#pathway)에서 확인할 수 있다.

단백질별 설명은 [UniProtKB](https://www.uniprot.org/)의 검토된 기능 기록을 대조하여 따로 작성했다. 화면에 표시하는 모식도의 조건과 각 단계의 참고 항목은 [stories](../../src/molecular/pathways.ts)에 있다. 사용한 공개 구조의 대체 위치·배향·사슬을 처리하는 방법은 [데이터 생성 코드](../molecular/motifs.py)에 표시한다. 모식도의 구는 원자 위치 측정에 사용할 수 없다.

### 분자 좌표와 관찰 지점

[wwPDB 아카이브 사용 정책](https://www.wwpdb.org/about/usage-policies)에 따른 CC0 1.0 자료다. [선택 범위·원저자·논문·해상도](../../public/specimens/sculpt.html#pdb)를 공개한다. 원본 14건의 SHA-256과 선택 사슬·저분자·이온은 [source.json](../molecular/source.json), 42개 관찰 지점의 PDB 원자 일련번호는 [landmarks.json](../molecular/landmarks.json)에 있다. 재생성 시 파일 지문이 달라지면 변경 내용을 먼저 대조해야 한다.

- 좌표는 수소와 중수소, 물, 점유율 0인 원자와 선택 범위 밖의 성분을 제외했다. 대체 좌표는 점유율이 높은 위치, 동률이면 기록 순으로 선택한다. 잔기마다 선택한 대체 위치가 일관적인지 점검한다.
- 리본은 Cα 또는 DNA C4′를 따라 만들고 사슬 단절을 건너뛰지 않는다. HELIX와 SHEET 레코드를 이용해 폭과 방향을 정한다. 고리 원판과 굵기는 도식이다. 전체 구조에서 관찰점은 두 원자 중간을 투영한 위치이므로 표면에 가려진 부위를 가리킬 수 있다.
- 원자 파일은 zlib으로 압축한 JSON이다. PDB의 0.001 Å 기록 단위를 정수로 유지한다. 표시는 0.01 Å 단위로 반올림한다. 표기 정밀도는 결정의 해상도나 좌표의 정확도를 보장하지 않는다. 좌표를 통해 결합 차수·세기·기능적 영향을 추정하지 않는다.
- 저분자는 CONECT, 고분자는 근사 공유 반경과 서열 연속성, 이황화 결합은 명시된 기록을 사용한다. 1N8Z의 C 사슬 Cys578–Cys601은 SSBOND 27에 2.90 Å로 실려 있다. 이온과의 접촉은 공유 결합으로 그리지 않는다. 주변 반경이 잔기 중간을 가를 때 바로 연결된 이웃을 한 번 더 표시한다.
- KRAS 두 표본은 공통 Cα 중 166번 이내에서 30–38과 59–76을 제외한 139곳을 최소제곱 강체 정렬했다. 해당 집합 RMSD는 0.4269 Å이다. 표시하는 두 상태는 독립적인 결정 구조다. Switch II의 거리는 GDP β 인산 및 GppNHp γ 인산을 각각 사용한다.
- ABL1은 이매티닙 결합 2HYY와 다사티닙 결합 2GQG의 A 사슬을 232개 공통 Cα로 정렬했다. 인산 결합 고리와 활성화 분절은 맞춤에서 제외했다. RMSD는 1.0542 Å이다. 2GQG PTR393의 산소 넷은 REMARK 470에서 누락으로 표시되어 복원하지 않았고 인 원자에 가상의 결합을 그리지 않는다.
- BCR::ABL1 모식도는 1K1F A–D 사슬과 2HYY A 사슬을 이용한다. 염색체의 상대적 길이와 전좌 위치, 단백질의 간격과 결합 방식, 신호의 시간은 설명을 위해 단순화했다. 두 억제제의 결합 구조는 각각 분리된 ABL1 키나아제 도메인이다.

```sh
python scripts/molecular/export.py /tmp/patho-pdb --download
python scripts/molecular/motifs.py /tmp/patho-pdb --download
# Zig 0.13.0이 필요한 선택적 단계. 저장소의 빌드 결과를 그대로 쓸 수 있다.
node scripts/molecular/build.mjs
blender -b -t 3 --factory-startup --python-exit-code 1 --python scripts/sculpt/proteins.py -- /tmp/patho-pdb
npm run build
npm run sculpt-posters
npm run build
node scripts/sculpt/cards.mjs
npm run build
npm run test:resident
npm run test:molecular
npm run test:pathways
npm run bench:molecular
```

`cards.mjs`는 기존 정밀 모형 표지와 일반 조직 모형 표지를 축소하고 세포·조직 실습은 각 3D 화면을 직접 렌더링한다. 한 개를 바꿀 때는 끝에 주제 ID를 지정할 수 있다. 임상 이미지 원본은 변경하지 않는다.
