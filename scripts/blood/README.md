# 말초혈액 도말과 세포 모형

[Andrea Acevedo, Mendeley Data v1 (2020)](https://doi.org/10.17632/snkd93bnjr.1) · [연구 논문](https://doi.org/10.1016/j.dib.2020.105474) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [선별 원본과 뷰어 링크](../../public/specimens/blood.html).

병원에서 익명화한 May–Grünwald–Giemsa 도말 사진 17,092장 중 8개 원본 분류에서 40장씩 선택했다. 웹에 올린 320장은 압축을 새로 하지 않은 원본 JPEG다. 대상은 사진 중심의 세포다. 군별 구성은 빈도나 질병 확률을 반영하지 않는다. 크기 보정 정보가 없어 픽셀 단위로 다룬다.

저장소에는 변환 결과가 포함되어 있다. 사진을 다시 선별하려면 위 v1 배포본에 포함된 `PBC_dataset_normal_DIB.zip`과 Python 3.11 이상의 Pillow 환경에서 프로젝트 루트에서 실행한다. 메인 배포 파일이 한 번 더 포장되어 있으면 내부 ZIP을 사용한다. 검증문을 생략하는 Python 최적화 옵션은 사용하지 않는다.

```sh
python3 scripts/blood/publish.py /path/to/PBC_dataset_normal_DIB.zip
node --test tests/blood.test.mjs
```

입력 ZIP, `samples.json`의 원본별 SHA-256, 파일 크기·형식과 출력 식별자의 유일성을 검증한다. 각 분류의 첫 사진을 바꾸면 [윤곽](../../src/blood/traces.ts), 관찰 지점과 입체 모형도 다시 검토해야 한다.

## 절단과 가속

각 군 첫 사진의 세포 외곽과 핵 윤곽을 따라 직접 배치한 제어점으로 표면을 만든다. 과립, 굴곡과 깊이는 학습용 가정이다. 앞에서 보이는 윤곽을 사진 위에 겹치거나 가려서 비교할 수 있다. 같은 입체 모형의 X·Y·Z 평면을 옮기며 절단 위치와 단면을 맞춘다. 뒷면과 내부를 측정한 부피 자료는 없다. 첫 사진에 맞춘 모형·표지 및 해당 미리보기는 CC BY 4.0으로 제공한다.

Zig 0.13.0, Node.js 24와 WebP 인코더가 있는 ImageMagick을 사용해 포함된 렌더러와 표지를 다시 만들 수 있다. 표지 생성은 현미경 사진을 수정하지 않는다.

```sh
ZIG=zig node scripts/blood/build.mjs
node scripts/blood/posters.mjs
npm run build
npm run test:blood
npm run bench:hematology
```
