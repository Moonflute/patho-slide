"""Build the attribution page from the frozen source image list."""
from pathlib import Path
from html import escape
import json
here=Path(__file__).resolve().parent
records=json.loads((here/'panel.json').read_text())
base='https://idc-open-data.s3.amazonaws.com/'
head="""<!doctype html>
<html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>림프종 염색 비교 · 출처와 제한</title>
<style>
body{max-width:800px;margin:5vh auto;padding:0 5vw;font:16px/1.7 system-ui;color:#273240}
h1{font-size:25px}h2{font-size:18px}a{color:#145ba3}article{border-top:1px solid #ccd1da;padding:4px 8px 0}article:target{background:#ecf4ff}small{display:block}
</style>
<main><a href="../#panel">염색 비교로</a>
<h1>림프종 염색 비교 · 출처와 제한</h1>
<p lang="en">Clifford W, Clunie D, Fedorov A. CGCI-HTMCP-DLBCL: DICOM converted whole slide images from the Cancer Genome Characterization Initiative (CGCI) HIV+ Tumor Molecular Characterization Project (HTMCP) – Diffuse Large B-Cell Lymphoma. 2026. National Cancer Institute Imaging Data Commons.
<a href="https://doi.org/10.5281/zenodo.17381412">Zenodo</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>
<p>혈액림프계 공개 연구 증례 한 건에서 서로 다른 표본 11장을 사용했습니다. 진단 표기 DLBCL, NOS는 자료 분류를 옮긴 것으로, 임상 기록의 재평가 결과가 아닙니다. 컬렉션 전체의 명칭으로 개별 임상 정보를 추정할 수 없습니다.</p>
<p>조직 영상(VOLUME)만 읽어 시야 세 곳을 각각 1,920 × 1,920픽셀로 잘라 WebP로 변환했습니다. 각 시야의 폭은 484.8 µm입니다. 전체 위치도와 미리보기는 해상도를 줄였습니다. WebP 인코딩에는 손실이 있습니다. 원본의 표시 방향을 바꿀 때 화면에서 회전하고, 염색 농도 보정이나 국소 변형은 적용하지 않았습니다.</p>
<p>조직의 외곽선으로 유사한 구역과 화면 회전각을 정했습니다. 서로 다른 절편이며 절편 간 거리, 동일 세포의 대응과 정확한 연속성은 확인할 수 없습니다. IHC와 ISH의 대조 표본, 분자유전학적 결과는 포함하지 않습니다. 증례별 양성률·유전자 상태·아형을 보고하는 도구로 사용할 수 없습니다.</p>
<h2>판독 도움말의 참고 문헌</h2>
<ul lang="en">
<li>Cho J. <a href="https://doi.org/10.5045/br.2022.2022037">Basic immunohistochemistry for lymphoma diagnosis</a>. Blood Res. 2022.</li>
<li>Hans CP et al. <a href="https://doi.org/10.1182/blood-2003-05-1545">Confirmation of the molecular classification of diffuse large B-cell lymphoma by immunohistochemistry using a tissue microarray</a>. Blood. 2004.</li>
<li>Kurz KS et al. <a href="https://doi.org/10.3390/cancers15082285">Large B-Cell Lymphomas in the 5th Edition of the WHO-Classification of Haematolymphoid Neoplasms</a>. Cancers. 2023.</li>
<li><a href="https://doi.org/10.1186/s12885-023-11513-x">Accurate interpretation of p53 immunohistochemical patterns is a surrogate biomarker for TP53 alterations in large B-cell lymphoma</a>. BMC Cancer. 2023.</li>
</ul><h2>영상별 변경 내역</h2>
<p>표본 원본의 왼쪽 위를 기준으로 한 시야 중심 픽셀과 화면 방향 보정각입니다. DICOM 링크는 원본 대용량 파일입니다.</p>
"""
items=[]
for key,it in records.items():
    centers=' · '.join(f'({x}, {y})' for x,y in it['centers'])
    items.append(f"""<article id="{key}"><h2>{escape(it['desc'])}</h2>
<p><a href="{base+it['native']}">원본 0.2525 µm/px</a> · <a href="{base+it['overview']}">위치도 원본 1.01 µm/px</a>
<small>{centers} · {it['angle']}°</small></p></article>""")
(here.parents[1]/'public/specimens/markers.html').write_text(head+'\n'.join(items)+'\n</main></html>\n')
