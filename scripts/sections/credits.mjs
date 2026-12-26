import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {series,tissuePath} from '../../src/sections/directory.ts'
import {humanGrids} from '../../src/sections/grids.ts'
import {sizes} from '../../src/sections/stainSizes.ts'
const sources=JSON.parse(readFileSync('scripts/sections/sources.json'))
const crops=JSON.parse(readFileSync('scripts/sections/crops.json'))
const escape=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const license='<a rel="license" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>'
const notes={
  lobule:`<p>KRT8 표지로 관강 상피를 보는 광시트 형광 영상입니다. 원자료의 <code>image_54.tif</code>에서 224개 층을 발췌하고 2 × 2 × 2 구역의 평균을 구했습니다. 표시 범위는 0–4095이며 이를 벗어난 값은 상한에서 잘립니다. 초록색은 형광의 상대적인 밝기를 구분하기 위한 표시색입니다. 최대강도 투영은 시선 방향에서 가장 밝은 신호를 표시합니다.</p>
    <p>전체 촬영 설명에는 0.387 µm와 0.4 µm가 적혀 있습니다. 이 파일은 개별 자료 목록과 TIFF 머리말이 가리키는 가로·세로 약 0.7905 µm, 깊이 0.8 µm를 기준으로 환산했습니다. 관찰 고리는 표준편차 1.2 격자의 가우시안 평활화 후 값이 152 이상인 위치 중 선택점 (108, 162, 56)에서 이어지는 영역입니다. 상피 경계를 확정하거나 세포 수를 세는 용도로 사용할 수 없습니다.</p>`,
  tubule:`<p>사람 신장 생검의 연속 블록면 주사전자현미경 개관 영상입니다. <code>Kidney_slice14/ov000-500.tif</code>의 일부를 원래 8비트 값으로 보존했습니다. 밝은 내강을 둘러싼 부분의 예시는 표준편차 1.45 격자로 평활화한 뒤 값이 137 이하인 격자 중 (107, 72, 27)과 연결된 부위입니다. 세뇨관 분절을 분류하거나 면역세포를 검출한 결과가 아닙니다.</p>
    <p><strong>깊이 보정에 유의하세요.</strong> 개관 영상 설명에는 세 축 모두 0.5 µm로 기록돼 있습니다. TIFF의 가로·세로 간격은 이와 일치하지만 ImageJ 머리말의 깊이 간격은 약 2.461632 µm입니다. 깊이 순서는 보존했으며 표시 비율은 개관 설명을 따릅니다. XY 평면에서만 두 점 사이의 거리를 잴 수 있습니다. XZ·YZ에서 가로 눈금은 각각 X와 Y에만 적용됩니다. 3D의 모양과 깊이 비율은 추정치입니다.</p>`,
  acinus:`<p>기증자 그룹의 췌장 코어 <code>P_6_10_2</code>를 촬영한 방사광 미세 CT입니다. BioImage Archive에 연결된 EMBL WEBKNOSSOS의 <code>xray</code> 1-1-1 단계에서 발췌하고 원본 TIFF 3036, 4034번과 해당 전체 단면의 16비트 화소가 일치함을 확인했습니다. 2 × 2 × 2 평균을 구한 후 0–65535를 8비트로 변환했습니다. 원영상의 격자 간격은 0.65 µm입니다. <a href="https://doi.org/${sources.acinus.paper}">관련 논문</a>의 푸리에 껍질 상관 분석에 따른 분해능 추정치는 이 코어에서 1.64 µm입니다.</p>
    <p>균질 영역은 표준편차 1.8 격자의 가우시안 가중치로 주변 밝기의 평균과 표준편차를 구해 표시했습니다. 평균이 68 초과 132 미만이고 국소 표준편차가 11 이하인 지점 중 5400격자보다 큰 연결 영역을 표시합니다. 경계는 교육용 추정치입니다. 연구자가 검증한 췌도 분할 결과에 해당하지 않습니다.</p>
    <p><a href="../#anatomy/tissue/acinus/stains">같은 코어의 H&amp;E·인슐린·Ki-67</a> 사진은 서로 다른 절편입니다. 전체 시야를 유지하고 긴 쪽을 2688픽셀로 축소해 WebP로 변환했습니다. 범위와 각도가 다르므로 같은 위치를 나타내는 표지로 사용하지 않습니다. 개별 화면의 배율은 화면 맞춤 대비 상대값입니다.</p>
    <ul>${sources.acinus.files.slice(2).map((f,i)=>'<li><code>'+escape(f.path)+'</code> → tissue-'+Object.keys(sizes)[i]+'.webp · '+Object.values(sizes)[i].slice(0,2).join(' × ')+'</li>').join('')}</ul>`
}

function card({id,name,method}){
  const s=sources[id],r=crops[id],grid=humanGrids[id]
  const xyz=a=>a.join(' × ')
  return `<article id="${id}">
    <h2><a href="../#${tissuePath(id)}">${name}</a> · ${method}</h2>
    <p lang="en">${escape(s.authors.join(', '))} (${s.release.slice(0,4)}). <cite>${escape(s.title)}</cite>.
    <a href="${s.study}">BioImage Archive · ${s.id}</a> · <a href="https://doi.org/${s.doi}">${s.doi}</a> · ${license}</p>
    <dl><dt>원자료 시작점</dt><dd>(${r.origin.join(', ')})</dd>
    <dt>발췌한 범위</dt><dd>${xyz(r.shape)} 격자</dd>
    <dt>화면에 쓰는 영상</dt><dd>${xyz(grid.dims)} 격자 · ${id==='tubule'?'XY 0.5 µm, Z 간격 미확정':xyz([grid.step,grid.step,grid.zStep].map(x=>x/1000))+' µm'}</dd>
    <dt>배포 파일</dt><dd>tissue-${id}.vol · tissue-${id}.webp</dd></dl>
    ${notes[id]}
  </article>`
}

export function credits(){
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>인체 조직 3D · 영상 출처와 이용 조건 · Patho Slide</title>
<style>
body{margin:4vh auto 9vh;padding:0 5%;max-width:830px;color:#283742;font:15px/1.72 system-ui;word-break:keep-all;overflow-wrap:anywhere}
a{color:#115692}h1{font-size:24px}h2{font-size:18px}article{margin-top:28px;border-top:1px solid #c7d0da;scroll-margin-top:20px}
dl{background:#f1f5f8;padding:11px 15px;display:grid;grid-template-columns:minmax(102px,25%) 1fr;font-size:14px;font-variant-numeric:tabular-nums}
dd{margin:0}dt{font-weight:600}
@media(prefers-color-scheme:dark){body{background:#202831;color:#deebf5}a{color:#9cd4ff}dl{background:#141c24}}
</style></head>
<body><main><a href="../sources.html">전체 자료 출처</a>
<h1>사람 조직 영상 세 세트</h1>
<p>공개된 연구용 자료를 발췌해 단면과 3D로 표시합니다. 원자료와 가공한 영상·표면·미리보기에 ${license}을 적용합니다. 원저자나 제공 기관이 이 사이트 또는 해설을 검증했다는 뜻은 아닙니다.</p>
<p>촬영 좌표는 X, Y, Z 순서로 0부터 셉니다. 화면에서 넘기는 장 번호는 1부터 시작합니다. 세 방향의 단면은 같은 배포용 영상을 읽습니다. 눈금은 해당 격자 간격을 기준으로 하며, 광학 분해능과는 차이가 있습니다. 화면의 명암 조절과 확대 보간은 저장된 픽셀을 변경하지 않습니다.</p>
<p>3D 표면은 부드럽게 만든 영상의 명암 기준으로 계산합니다. 선택 영역의 금색 선은 8비트 자료에서 아래 기준으로 계산한 예시입니다. 한 면을 공유하는 격자를 연결하고 입체 표시용 표면만 평활화합니다. 투영과 표시색은 관찰을 돕기 위한 것입니다. 해부 모형과 전장 표본은 별도 자료입니다.</p>
${series.map(card).join('\n')}
<p>2026-12-26에 자료별 이용 조건을 확인했습니다. <a href="https://github.com/Moonflute/patho-slide/tree/main/scripts/sections">파일 정보와 변환 코드</a></p>
</main></body></html>
`
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  writeFileSync('public/specimens/tissue.html',credits())
}
