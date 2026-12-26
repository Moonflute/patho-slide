# 공개 병리 영상 가공

배포와 앱 실행에는 원자료가 필요 없다. 재현 시에는 저장소와 웹 서버 밖에 작업 디렉터리를 둔다. Python 3.12, Pillow(WebP), pydicom 3, NumPy, JPEG·JPEG 2000 디코더를 준비한다. 영상 사용 시 개별 [WSI 고지](../../public/wsi/library.html)와 [림프종 표지자 고지](../../public/specimens/markers.html)를 유지한다.

- [reference.json](reference.json)은 전장 목록 PS-043~045의 NCI IDC 객체, 해시, 픽셀 간격, 관찰점과 원저를 기록한다. GTEx 횡행결장 두 장과 CPTAC-LUAD의 폐 한 장이다. 전장 수준의 피라미드와 선택한 두 시야 주변의 원해상도 타일을 구분한다. 개별 타일의 2차 압축에는 손실이 있다.
- [panel.json](panel.json)은 CGCI-HTMCP-DLBCL 공개 연구 증례 하나의 H&E, IHC 9종, EBER ISH에서 같은 조직 블록 외곽을 참고해 고른 세 구역의 좌표 및 회전각을 기록한다. 원본 간 세포별 정합, 연속성, 절편 간격을 확정할 수 없다. 색 보정과 변형 없이 한 변 484.8 µm를 정수 좌표에서 잘랐다. 위치도와 섬네일만 축소한다.
- 지정한 28개 공개 DICOM 객체는 SHA-256, SM, VOLUME, TILED_FULL, BurnedInAnnotation=NO, 픽셀 간격 및 동일 시리즈 조건을 확인한다. 림프종의 11개 영상은 한 연구 증례인지 추가로 확인한다. 표본 라벨, DICOM 헤더, 임상 기록은 출력하지 않는다. 원자료를 바꿀 때는 재배포 권리, 개인정보와 실제 관찰점을 다시 검토해야 한다.

```sh
export data=/path/to/non-public-cache
python3 scripts/clinical/reference.py "$data" --download --out "$data/check/wsi"
python3 scripts/clinical/panel.py "$data" --download --out "$data/check/panel"
for scan in mucosa wall alveoli
do
    diff -qr "$data/check/wsi/$scan" "public/wsi/$scan"
done
for file in "$data"/check/panel/*.webp
do
    cmp "$file" "public/specimens/$(basename "$file")"
done
cmp "$data/check/panel/fields.ts" src/clinical/fields.ts
```

캐시가 있으면 `--download`를 생략한다. `--out`을 생략하면 작업 트리의 가공본을 갱신한다. Pillow와 libwebp 판본에 따라 재인코딩 결과가 달라질 수 있다. `python3 scripts/clinical/credits.py`는 비교 패널의 원저, 사용 범위와 시야 좌표를 갱신한다.
