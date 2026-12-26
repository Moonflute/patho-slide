# 소아 백혈병 골수 흡인 도말

[Höfener 등, BoneMarrowWSI-PediatricLeukemia](https://doi.org/10.5281/zenodo.14933087) · [연구 방법 사전공개 논문](https://doi.org/10.48550/arXiv.2509.15895) · [IDC](https://portal.imaging.datacommons.cancer.gov/) · [원저자 목록과 변경 사항](../../public/specimens/marrow.html) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

발표된 연구 자료 중 20개 표본에서 선택한 23개 시야를 사용한다. 45개 JPEG는 원본 해상도 프레임을 다시 압축하지 않고 담았다. 관찰 상자를 포함한 화면 구성과 가공한 주석도 CC BY 4.0으로 제공한다. 환자 진단이나 전체 골수의 백분율을 추정하는 용도로 사용할 수 없다.

## 재생성

결과는 저장소에 포함되어 있다. 재현하려면 Python 3.12, numpy, pydicom 3, LittleCMS를 지원하는 Pillow가 필요하다. `manifest.json`에 고정된 원본과 바이트 구간만 외부 캐시에 보관한다. 캐시나 원본 헤더는 웹에 배포하지 않는다.

```sh
python3 scripts/marrow/publish.py /tmp/patho-idc --fetch
python3 scripts/marrow/publish.py /tmp/patho-idc
node --test tests/marrow.test.mjs
npm run build
npm run test:marrow
npm run bench:hematology
```

- 첫 명령은 없는 원본만 요청한다. 두 번째 명령은 네트워크 없이 검증을 반복한다. 파일별 SHA-256, 프레임 오프셋과 크기, 영상 평면, 색 공간, JPEG 메타데이터를 확인한다.
- SM의 전체 행렬을 기준으로 ANN의 수동 직사각형과 연구용 세포 번호를 대조한다. 인접한 타일 안에 완전히 포함된 1,375곳만 남긴다. 시야 간 중복, 세션과 합의본 간 좌표 차이, 누락된 분류가 있으면 변환을 중단한다.
- DICOM PixelSpacing의 행과 열을 구분한다. [시야 변환](../../src/marrow/optics.ts)은 두 축을 각각 보정하고 이동·회전·성숙 단계 비교에 같은 물리 좌표계를 쓴다. 여섯 성숙 계열은 서로 다른 표본과 세포의 비교다.
- 개별 세션 102개는 재검토를 포함한다. 서로 다른 판독이 있는 178곳과 합의가 없는 43곳을 따로 본다. 합의를 투표로 재계산하지 않는다. [연습](../../src/marrow/practice.ts)에는 판독과 합의가 일치하는 지정 범주의 511곳만 사용한다. 번호를 맞혀도 전체 질환의 판독 여부를 평가할 수 없다.
