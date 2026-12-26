# 해부 모형과 영상 자료 다시 만들기

일반 빌드와 GitHub Pages는 저장된 가공본을 그대로 읽는다. 이 절차는 원자료를 확인하거나 모형을 다시 가공할 때 쓴다. 원자료 디렉터리는 웹 서버와 Git 작업 트리 밖에 둔다. 원본에는 소프트웨어와 다른 이용 조건이 적용된다. 재배포 시 [장기와 CT](../../public/specimens/human.html), [전자현미경](../../public/specimens/em.html), [출처 고지](../../public/THIRD-PARTY-NOTICES.txt)를 함께 유지한다.

## 입력 파일

- [HuBMAP HRA](https://humanatlas.io/)의 참조 장기 35개와 기능적 조직 단위 30개는 [sources.json](sources.json)에 개별 저자, 판본, DOI와 이용 조건을 기록했다. 혈관계와 복막주렁은 일부 장기의 부속 구조로 사용한다. 모델과 동명의 CSV는 해부학 명칭을 연결한다.
- DBCLS의 [BodyParts3D OBJ v4.0](https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/isa_BP3D_4.0_obj_99.zip)에서 [regions.json](regions.json)에 지정한 FJ 번호의 OBJ를 사용한다. BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.
- NCI IDC의 공개 분할 파일 5개는 [ct.json](ct.json)에 기록했다. 흉부에 한하여 같은 series의 절단 위치가 확인된 축상 영상 77장과 대조한다. [thorax.json](thorax.json)에는 공개 객체 번호와 잘라낸 HU 배열의 SHA-256만 기록했다.
- [UCL SRB 2026a](https://doi.org/10.5522/04/34842685.v1) [NIfTI 배포본](https://ndownloader.figshare.com/files/70822066)에서 `SRB2026a_Template_1mm.nii.gz`와 `SRB2026a_Template_400um.nii.gz` 두 파일만 사용한다. 압축 파일 전체는 크므로 별도로 보관한다.
- [Janelia CellMap](https://www.janelia.org/open-science/cellmap) FIB-SEM의 HeLa 및 Jurkat 세포주에서 선택한 영역과 가공 근거는 [em-source.json](em-source.json)에 있다. 원본 강도와 수동 주석은 개별 채널로 유지한다.

## 변환

저장소 루트에서 Node 24와 Python 3.12, C++17 컴파일러를 사용한다. 실험용 Python 환경에 numpy, scipy, scikit-image, fast-simplification, pydicom 3, Pillow, lxml, zstandard가 필요하다. 조직 도해 생성 시 Node의 `require('sharp')`가 가능해야 한다. 필요한 경우 패키지를 별도 폴더에 설치하고 NODE_PATH로 지정한다.

```sh
export data=/path/to/non-public-data
export HRA_VISIBILITY="$data/visibility.so"
mkdir -p "$data"
g++ -O3 -std=c++17 -fPIC -shared scripts/human/ambient.cpp -o "$HRA_VISIBILITY"

python3 scripts/human/inputs.py "$data" --download --bp /path/to/isa_BP3D_4.0_obj_99.zip --brain /path/to/SRB2026a.zip
python3 scripts/human/segments.py "$data"/segments/*.dcm
python3 scripts/human/thorax.py "$data" --download
python3 scripts/human/geometry.py "$data/hra"
python3 scripts/human/regional.py "$data/hra"
python3 scripts/human/index.py "$data/hra"
python3 scripts/human/units.py "$data/hra"
python3 scripts/human/unit_index.py "$data/hra"
python3 scripts/human/volumes.py "$data"

python3 scripts/human/em_source.py "$data/cell"
python3 scripts/human/organelles.py "$data/cell"
python3 scripts/human/em_preview.py "$data/cell"
python3 scripts/human/em_credits.py "$data/cell"
node scripts/human/motion.mjs

npm run build
node scripts/human/posters.mjs
FULL_SECTIONS=1 node tests/human.test.mjs
node tests/tomogram.test.mjs
node tests/organelles.test.mjs
node tests/human-browser.mjs
```

이미 준비한 입력을 변경 없이 확인하려면 `python3 scripts/human/inputs.py "$data"`와 `python3 scripts/human/thorax.py "$data"`를 사용한다. 재현 과정에서 원본 판본, 디코더, 평활화 설정을 변경했다면 코드를 검토하고 검증값을 다시 확인한다. 검증과 진단은 구별한다. 검사가 통과해도 임상적 판단의 정확성이 입증되는 것은 아니다.

## 좌표와 표시 범위

1. 장기 좌표의 +X는 대상자의 왼쪽, +Y는 위, +Z는 앞이다. 원자료 변환 후 정규화에 사용한 mm를 모형별로 저장한다. 표면의 공동 경계는 원본에서 짝이 확인된 변만 기록한다. 열려 있는 선은 임의로 닫아 채우지 않는다. 여러 구조로 이루어진 절단면 안쪽에는 단일 구조의 이름을 붙이지 않는다.
2. CT 자동 분할과 HRA, BodyParts3D는 서로 다른 자료다. 흉부의 분할 모형과 CT만 실제 같은 공간 좌표를 쓴다. 흉부 CT는 내부 마스크 밖의 픽셀을 제거하고 13개 중첩 가능 분할을 별도 비트로 유지한다. 기증 뇌 평균 영상은 표준 공간에 맞춘 상대 밝기 영상이다.
3. EM 표면은 세포 소기관 주석에서 평활화·축소했다. 원본 단면과의 차이는 표면 근사, 샘플 간격, 주석 범위를 반영한다. 숨김은 색 주석과 모형에 적용한다. 흑백 원본은 유지한다. 색과 표면 광택은 설명용이다.
4. 대장 주름·결장띠, 위의 내강과 주름, 일부 샘의 표면 굴곡과 재질은 시각 보조다. 장기 단면의 질감도 교육용이다. 실제 절편이나 해당 장기의 환자별 조직학으로 해석하지 않는다. 광학현미경 사진의 연속 절편은 [별도 절차](../serial/README.md)로 준비한다.

## 다평면 뇌 영상의 전송

1 mm와 0.4 mm 격자는 [predict.py](predict.py)에서 이미 기록한 주변 일곱 값으로 예측한 차이를 8비트 정수로 저장한다. 위치와 강도는 양자화하지 않는다. `-p2.vol`은 이전 차분 스트림과 캐시를 구분하는 파일명이다. [워커](../../src/human/tomogramWorker.ts)가 가져오는 청크마다 복원한다. 두 원본 격자의 압축 크기 합계가 21,693,281바이트에서 추가 압축 전 17,651,283바이트, `python3 scripts/pack-assets.py --apply` 실행 후 15,686,900바이트로 줄었다. `node --test tests/tomogram.test.mjs`에서 69,041,700개 복원 값의 SHA-256을 이전 가공본과 대조한다. 흉부 CT에는 이 변환을 사용하지 않는다.
