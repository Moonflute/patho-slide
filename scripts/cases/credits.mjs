import {writeFileSync} from 'node:fs'
import {covers} from './thumbnails.mjs'
import {groups,plateDetails,panels,sources,assets} from './catalog.mjs'
import {cases,initialPair,pairPath} from '../../src/cases/studies.ts'
import {observations} from '../../src/cases/observations.ts'
import {chapters} from '../../src/cases/topics.ts'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const special={
  '6854277':'그림 2와 3은 같은 블록, 그림 4는 다른 블록입니다. 수치는 논문에 보고된 계수 결과를 따릅니다.',
  '8161831':'원그림의 해상도가 제한적입니다. 그림 1D는 증폭 평가에 사용한 핵 중 대표 예 하나입니다.',
  '7596543':'그림 2에서 Dako와 Leica의 사진 및 대응 FISH 영역을 발췌했습니다. 인쇄용 색상은 원문 PDF에서 RGB로 변환했습니다.',
  '7139976':'그림 1의 여러 예를 독립적인 염색 회차 대조로 사용하지 않습니다. 그림 2의 코어와 절편, 그림 4의 검사 결과는 별도 과제입니다.',
  '7069620':'그림 1의 IHC와 디지털 PCR 그래프입니다. 표본 번호와 두 표적별 결과를 구분합니다.',
  '7367153':'원문 PT2의 조직 사진만 발췌했습니다. 그림 2는 피부·뇌·난소, 그림 3은 난소·뇌·피부 순서입니다. 서열 뷰어 화면은 제외했습니다.',
  '7711910':'그림 1A의 조직 소견과 1B의 종양 및 혈액 검사 파형을 사용했습니다. 가계도와 내시경 사진은 제외했습니다.',
  '9307839':'그림 1C의 세 사진을 PDF에서 RGB로 변환했습니다. 환자와 가족의 다른 자료를 혼합하지 않습니다.',
  '9090705':'그림 2의 조직 사진과 그림 3의 일부 파형·복제수 그래프를 발췌했습니다. 원본의 인접 패널 문자 일부가 남아 있습니다.',
  '13158114':'그림 2는 직장, 그림 3은 상행결장과 림프절 전이 사진입니다. 각 패널의 확대 부분은 저자의 원그림입니다.',
  '13479129':'폐 절제와 후속 림프절 생검 사진입니다. 두 검체는 다른 시점의 다른 부위입니다.',
  '6251223':'원문 그림 1의 P15, P19, P32 세 표본을 열별로 구분했습니다. RNA 결과는 원문 표와 그림 설명에 따릅니다.',
  '12386785':'위염의 서로 다른 부위를 비교합니다. 그림 5의 염색명은 별도로 명시되지 않았습니다.',
  '11434461':'그림 1의 사진이 PDF에서 위아래 두 조각으로 분리되어 원래 순서로 이어 붙인 후 6개 패널로 나눴습니다.',
  '8606058':'한 증례에서 여러 결절에 시행한 검사입니다. 그림 1a는 피막에 대한 본문과 그림 설명이 달라 검토 주의 문구를 넣었습니다.',
  '13814638':'이 논문의 그림 2는 별도 이용 조건이 있어 포함하지 않았습니다. 그림 3–5의 저자와 이용 조건을 확인했습니다.',
  '3982269':'논문이 사용한 과거 PanIN 등급과 Baltimore 합의안의 2단계 체계를 병기했습니다. 그림 5d는 패널 표기가 일치하지 않아 제외했습니다.',
  '12876452':'그림 7의 오른쪽 아래는 원저자의 확대 삽입 사진입니다. 그림 3의 CD61은 혈소판 계열 표지로 설명합니다.',
  '12983402':'그림 4와 5는 그림 설명과 대체 텍스트의 화살표 해석에 차이가 있습니다. 노란 표시는 판독 대상으로 사용하지 않고 붉은 표시의 해석에도 제한을 둡니다.',
  '6599335':'그림 1과 2, 3과 4, 5와 6은 각각 한 사례의 생검과 절제 사진입니다. 같은 좌표의 경시 촬영을 뜻하지 않습니다.',
  '8418853':'EGFR E746–A750 결실에 관한 원문의 음성·양성 대조 사진입니다. 각 검체의 유전자 결과를 추정하지 않습니다.'
}
function path(k){
  const [id]=Object.entries(cases).find(([,r])=>r.fields.includes(k))
  const defaults=initialPair(id)
  const tail=pairPath(id,defaults.includes(k)?defaults:[k,defaults[0]])
  return '../#atlas/cases/'+id+(tail?'/'+tail:'')
}
function entry(k){
  const {letter,figure,anchor,paper}=plateDetails(k)
  const url='https://pmc.ncbi.nlm.nih.gov/articles/PMC'+paper+'/#'+anchor
  const [w,h]=assets[k]
  return `<li id="${k}"><a href="${url}">그림 ${figure}${letter}</a><a href="${path(k)}">${esc(observations[k].title)}</a><small>${esc(observations[k].stain)} · ${k}.webp · ${w} × ${h}</small></li>`
}
const terms=code=>'https://creativecommons.org/licenses/'+code+'/'
export function renderCredits(){
 const rows=groups.map(({id,title,authors,copyright,citation,items,license,doi})=>{
  const organ=chapters[observations[items[0]].chapter][0]
  return `<article id="paper-${id}"><h2>${organ} · ${esc(title)}</h2>
<p lang="en">${esc(authors.join(', '))}. ${esc(copyright||citation)}</p>
<p><a href="https://doi.org/${doi}">${doi}</a> · <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC${id}/">PMC${id}</a> · <a href="${terms(license)}">CC BY ${license.slice(3)}</a></p>
${special[id]?'<p>'+esc(special[id])+'</p>':''}
<ul>${items.map(entry).join('\n')}</ul></article>`
 })
 const amount=new Set(Object.values(sources).map(s=>s.paper+'-'+s.figure)).size
 return `<!doctype html>
<html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>증례 비교 · 원그림과 이용 조건</title>
<style>
body{font:15px/1.6 system-ui,sans-serif;color:#1b2b39;max-width:60rem;margin:auto;padding:16px;overflow-wrap:anywhere;word-break:keep-all}p{margin:6px 0}
h1{font-size:23px}h2{font-size:17px}a{color:#155a8b}article{padding:7px 0;border-top:1px solid #bbc5cd}article:target,article:has(li:target){background:#f1f6fa}
ul{padding:0;list-style:none}li{display:grid;grid-template-columns:5.5rem minmax(0,1fr) minmax(0,1fr);gap:6px;border-top:1px solid #d7dfe6;padding:6px}li:target{background:#dbeaf6;scroll-margin-top:12rem}small{color:#435765;align-self:center}
@media(max-width:690px){li{grid-template-columns:4.7rem 1fr}small{grid-column:2}}
</style>
<main><a href="../#atlas/cases">← 병리 사전 · 증례 비교</a>　<a href="../sources.html">모든 자료</a>
<h1>사진과 도표 ${Object.keys(panels).length}개 · 논문 ${rows.length}편의 그림 ${amount}개</h1>
<p>그림 번호를 누르면 논문의 해당 그림이 열리고 한국어 제목을 누르면 실습이 열립니다. 같은 환자와 같은 검체에서 얻은 사진이 포함되므로 사진 수를 환자 수로 해석하면 안 됩니다. 기존 전장 표본은 <a href="../wsi/collections.html">별도 원자료</a>를 사용합니다.</p>
<p>목록용 축소본 ${covers.size}개의 파일명에 붙은 case- 뒤의 이름은 아래 해당 패널과 같습니다. 형광 신호와 검사 도표는 원논문 그림을 디코딩한 뒤 RGB 픽셀을 무손실로 보존했습니다. 원그림 자체의 해상도와 압축 한계는 남습니다.</p>
<p>공개된 원그림과 PDF의 사진을 나누어 웹용으로 저장했습니다. PDF의 화살표와 눈금 문자 등이 별도 레이어인 일부 그림은 해당 영역을 렌더링했습니다. 색 공간 변환과 압축으로 픽셀이 달라질 수 있습니다. 원문에 표시된 눈금은 유지했으며 별도 계측, 염색 보정이나 인공지능 합성을 하지 않았습니다.</p>
<p>가공한 사진에도 아래 명시된 각 원본의 저작자 표시 조건을 적용합니다. 한국어 해설, 비교와 예시 위치는 Patho Slide에서 추가한 교육용 초안입니다. 원저자나 출판사의 보증, 병리 전문의의 검증을 받지 않았습니다. 진단이나 치료 결정에 사용할 수 없습니다.</p>
<p><a href="https://github.com/Moonflute/patho-slide/tree/main/scripts/cases">그림별 출처·파일 서명·발췌 좌표와 재현 절차</a></p>
${rows.join('\n')}
</main></html>
`
}
if(process.argv.includes('--generate'))writeFileSync(new URL('../../public/specimens/cases.html',import.meta.url),renderCredits())
