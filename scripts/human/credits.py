"""Machine-readable image references and human-readable licence notes."""
from pathlib import Path
import json,html

here=Path(__file__).resolve().parent
regions=json.loads((here/'regions.json').read_text())
ct=json.loads((here/'ct.json').read_text())
db='https://dbarchive.biosciencedbc.jp'
credit='BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International'
cc='<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>'
url=db+'/data/bodyparts3d/LATEST/isa_BP3D_4.0_obj_99.zip'
def record(name,item,terms):
    kind=item['kind']
    title=' · '.join(html.escape(k) for _,_,k in terms[:3])
    head=f'<article id="{kind}-{name}"><h2>{name} · {title}</h2>'
    if kind=='bp':
        ids=', '.join('FJ'+x for _,files,*_ in item['parts'] for x in files.split())
        return head+f'''<p lang="en">{credit}</p><p><a href="{db}/en/bodyparts3d/lic.html">사용 조건</a> · {cc} · <a href="{url}">OBJ v4.0 원본</a></p>
<p>공유 좌표에서 선택한 구조를 결합했습니다. 정점 병합과 세분화, 평활화, 메시 단순화, 색상 및 명칭을 적용했습니다. 췌장과 정낭의 표면 요철은 예시로 추가한 것입니다. 일부 혈관과 관은 표시 범위에서 끝납니다. FJ3079는 담낭관과의 합류부 아래로 이어져 간외 담도 줄기로 표시했습니다.</p>
<p class="source">{ids}</p></article>'''
    items=dict.fromkeys([item['data']]+[i[2] for i in item['parts'] if len(i)>2])
    rows=[]
    for key in items:
        r=ct[key]
        assert r['license']=='CC BY 4.0'
        rows.append(f'''<p>{r["collection"].upper()} · <a href="{r["url"]}">공개 DICOM SEG</a> ·
<a href="https://doi.org/{r["ctDOI"]}">NCI CPTAC 원 CT 컬렉션</a> · {cc}</p>''')
    es=''
    if name=='stomach':
        es=' CT 분할에서 얻은 것은 위의 외곽입니다. 내부 경계와 내강, 위벽과 주름의 두께 및 모양은 학습용 재구성입니다.'
    if name=='lung-ct':
        es=' 두 분할은 동일 CT를 참조합니다. 동일한 명칭의 기도 주석은 <a href="https://github.com/wasserth/TotalSegmentator/blob/v2.18.0/totalsegmentator/map_to_binary.py">2.18.0 분할 정의</a>에 따라 내강(1번)과 벽(2번)으로 구별했습니다. 흉부 영상에는 77장 중 내부 구조와 그 경계 부근만 포함했습니다. 표시 범위의 정수 CT 값은 무손실 보존했습니다. 좌표가 겹치는 곳은 기도·혈관이 폐엽보다 위에 오도록 한 가지 색으로 표시합니다. 3D 표면은 평활화하고 색과 명암을 적용했습니다. 같은 증례의 두 H&E 표본 위치는 CT에 대응시킬 수 없습니다.'
    return head+f'''<p lang="en">Sunderland K, Fedorov A. MOOSE and TotalSegmentator anatomy segmentations and radiomics features for CPTAC and CMB CT images in NCI Imaging Data Commons. 2026. <a href="https://doi.org/10.5281/zenodo.23825858">doi.org/10.5281/zenodo.23825858</a> · {cc}</p>
<p lang="en">National Cancer Institute Clinical Proteomic Tumor Analysis Consortium (CPTAC). Imaging Data Commons.</p>
{''.join(rows)}
<p>공개 연구 자료의 TotalSegmentator v2.18.0 자동 분할을 사용했습니다. 구조에 따라 표시 범위를 잘라낸 뒤 작은 분리 성분을 정리하고 표면을 재구성·평활화·경량화했습니다. 조명, 색상, 번역과 교육용 단면을 추가했습니다. 분할 누락과 오분류가 가능하며 정상 범위를 정하는 기준 자료로 사용할 수 없습니다.{es}</p></article>'''


srb=f'''<article id="srb"><h2>SRB 2026a · 기증 뇌 HiP-CT 평균 참조 영상</h2>
<p lang="en">Keenlyside A, Balbastre Y, Brunet J, Urban T, Chourrout M, Wanjau E, Purzycka J, Tafforeau P, Lee PD, Walsh CL. Synchrotron Reference Brain Template (SRB 2026a): A 50 µm Isotropic Template from a Cohort of Ten HiP-CT Scans. University College London. Dataset. 2026. <a href="https://doi.org/10.5522/04/34842685.v1">Dataset</a> · {cc}</p>
<p>기증 뇌 10례의 평균 영상으로, MNI ICBM152 2009b 비대칭 공간에 정합된 자료입니다. <a href="https://ndownloader.figshare.com/files/70822066">NIfTI 공개본</a> 중 1mm와 400µm 자료를 사용했습니다. 외부 0 영역 제거와 방향 변환, 좌표 보정, 무손실 차분 압축을 적용했습니다. MNI 좌표는 오른쪽·앞쪽·위쪽이 양의 방향입니다. 단면 간 영상 보간, 3D 밝기 기반 투영, 표면색과 관찰 지점은 학습용 표시입니다. 정밀 화면의 3D 렌더링은 0.8mm로 축소하고 단면은 0.4mm 자료를 사용합니다. 뇌 해부 모형 및 H&amp;E 영상과는 별도 자료입니다.</p>
<ul lang="en"><li>Walsh CL, Tafforeau P, Wagner WL, et al. <a href="https://doi.org/10.1038/s41592-021-01317-x">Imaging intact human organs with local resolution of cellular structures using hierarchical phase-contrast tomography</a>. Nature Methods 18 (2021) 1532–1541.</li>
<li>Fonov V, Evans AC, McKinstry RC, Almli CR, Collins DL. Unbiased nonlinear average age-appropriate brain templates from birth to adulthood. NeuroImage 47 (2009) S102.</li>
<li>Fonov V, Evans AC, Botteron K, Almli CR, McKinstry RC, Collins DL. Unbiased average age-appropriate atlases for pediatric studies. NeuroImage 54(1) (2011) 313–327.</li></ul></article>'''
