"""Generate the per-field source records for the EM viewer."""
from pathlib import Path
import json,sys,html
root=Path(__file__).resolve().parents[2]
src=Path(sys.argv[1])
intro=(root/'public/specimens/human.html').read_text().split('<main>')[0]
intro=intro.replace('해부 모델 및 조직 단위','세포 미세구조')
s=intro+"""<main><a href="../">Patho Slide</a> · <a href="../#anatomy/cell/33">세포 미세구조</a>
<h1>세포 미세구조와 전자현미경 단면</h1>
<p>© Howard Hughes Medical Institute, Janelia Research Campus, CellMap (formerly COSEM).
<a href="https://www.janelia.org/project-team/cellmap">Janelia CellMap</a> ·
<a href="https://www.openorganelle.org/">OpenOrganelle</a> ·
<a href="https://registry.opendata.aws/janelia-cosem/">AWS Open Data</a> ·
<a href="https://creativecommons.org/licenses/by/4.0/">Creative Commons Attribution 4.0 International</a>.</p>
<p>배양 세포주의 제한된 구역입니다. 환자의 조직병리 영상과 독립된 자료입니다.
사람이 주석한 ground truth 구역의 FIB-SEM 명암과 주석을 동일한 물리 위치에서 잘랐습니다.
원자료의 8비트 영상(s0)과 그 위치에 해당하는 통합 주석(s1)은 픽셀값을 유지해 무손실 압축했습니다.
화면에서의 명암 조절, 주석 색상과 투명도, 보간 및 축소 미리보기는 표시를 위한 것입니다.
명암 기본값은 구역 내 0.12~99.88 백분위수입니다.</p>
<p>3D는 주석에 포함된 구조 중 일부를 묶어 한국어로 표시하고, 작은 조각 제거, 경계 평활화, 등가면 추출, 메시 단순화, 가상 색상과 조명을 적용한 교육용 재구성입니다.
표면과 원본 주석은 작은 구조와 경계에서 차이가 납니다. 단면의 범위 밖에서 구조의 연속성을 판단할 수 없습니다.
강조 영역은 수동 주석의 의미 분류이며 개별 물체 추적이나 기능 검사 결과를 뜻하지 않습니다.
제작 기관이 이 학습 도구의 설명을 검증하거나 보증하지 않습니다.</p>
<p>Heinrich L et al. <a href="https://doi.org/10.1038/s41586-021-03977-3">Whole-cell organelle segmentation in volume electron microscopy.</a> Nature 599, 141–146 (2021).<br>
Xu CS et al. <a href="https://doi.org/10.1038/s41586-021-03992-4">An open-access volume electron microscopy atlas of whole cells and tissues.</a> Nature 599, 147–151 (2021).</p>
<p>좌표와 간격은 Z, Y, X 순입니다. 좌표는 잘라낸 영역의 첫 픽셀 인덱스로 0부터 시작합니다.
<a href="https://janelia-cosem-datasets.s3.amazonaws.com/README.md">원자료 구조와 표기</a></p>
"""
for key,name in [(33,'미토콘드리아와 능선'),(37,'골지체와 리소좀'),(16,'핵공과 핵소체'),(14,'소포체와 출구 부위'),(4,'미세소관과 중심립 부속물'),(19,'지질방울')]:
 d=json.loads((src/f'em-{key}.json').read_text())
 ds=d['ds']
 folder=ds+'/'+ds+'.zarr/recon-1/'
 base='https://janelia-cosem-datasets.s3.amazonaws.com/'+folder
 s+=f"""<article id="em-{key}"><h2><a href="../#anatomy/cell/{key}">{name}</a> · {ds} · crop{key}</h2>
 <p>영상 범위 {d['axes']} voxels · 간격 {d['step']} nm<br>
 영상 s0 원점 {d['origin']} · 주석 s1 원점 {d['offset']}<br>
 표시 구조 {', '.join(d['units'])}</p>
 <p class="source">{folder}<br>
 <a href="{base}em/fibsem-uint8/.zattrs">em/fibsem-uint8/s0</a> ·
 <a href="{base}labels/groundtruth/crop{key}/all/.zattrs">labels/groundtruth/crop{key}/all/s1</a></p></article>"""
(root/'public/specimens/em.html').write_text(s+'</main>\n')
