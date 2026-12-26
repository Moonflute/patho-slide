// Rebuild this page from the exact series metadata used by the viewer.
import {writeFile} from 'node:fs/promises'
import {sets,sequence,photo,isColon} from '../../src/serial/library.ts'

const top=`<!doctype html>
<html lang="ko"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>광학현미경 연속 절편 · 자료와 한계</title>
<style>
body{font:16px/1.7 system-ui;color:#223143;margin:32px auto;padding:0 5vw;max-width:850px;word-break:keep-all;overflow-wrap:anywhere}
h1{font-size:25px;margin:16px 0 6px}h2{font-size:19px;margin:4px 0}h3{font-size:16px;margin-bottom:0}
a{color:#175892;text-underline-offset:3px}p{margin:4px 0 10px}
section{padding:16px 12px;border-top:1px solid #b8c4cf;scroll-margin-top:10px}section:target{background:#edf5ff}
.rows{display:grid;grid-template-columns:repeat(auto-fit,minmax(82px,1fr));align-items:start;gap:8px}
.rows a{display:block;font-size:14px;white-space:nowrap;text-align:center}
.rows img{width:100%;height:auto;display:block}code{font-size:14px}
</style></head><body><main>
<a href="../#anatomy/series/colon">연속 절편 뷰어 열기</a>
<h1>광학현미경 연속 절편</h1>
<p lang="en">Roy, Bijoyeta, Gupta, Mousumi &amp; Goswami, Bidyut (2023).
<a href="https://doi.org/10.17632/fzskwpzs5j.1">Serial Section Histopathology Image Dataset</a>. Mendeley Data, V1.
DOI 10.17632/fzskwpzs5j.1 · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>
<p>대장과 췌장의 공개 현미경 사진 168장에서 원본 번호로 시야를 따라갈 수 있는 6개 구간을 골랐습니다. 10배 36장과 40배 18장입니다. 같은 RGB 배열을 가진 중복 사진은 두 번 쓰지 않았습니다. 번호가 건너뛰는 곳과 시야가 바뀌는 곳이 있습니다.</p>
<h2>무엇을 볼 수 있나요?</h2>
<p>10×와 40×는 자료 제공자가 기재한 촬영 배율입니다. 뷰어의 퍼센트는 화면 확대율입니다. 같은 번호에서 촬영한 고배율 시야가 확인된 경우에만 별도 사진을 겹쳐 보여 줍니다. 상자 안팎의 색과 초점, 경계가 조금 다를 수 있습니다.</p>
<p>절편을 넘기면서 조직의 윤곽이 어떻게 달라지는지 살펴보세요. 원자료 설명에는 절편 간격, 조직 두께, 픽셀 크기, 염색명, 개체 정보와 진단이 명시되어 있지 않습니다. 표시 깊이는 임의입니다. 거리·부피 측정, 질환이나 정상 여부 판정에 사용할 수 없습니다.</p>
<h2>표시와 재구성 방법</h2>
<p>각 TIFF를 RGB로 읽어 같은 크기인 1,280 × 960픽셀로 WebP 손실 압축했습니다. 재생과 탐색에는 축소본을 씁니다. 색을 표준화하거나 조직 모양을 변형하지 않았습니다. 저배율 사진 사이의 회전과 이동을 추정하고 같은 번호의 40× 사진은 축척과 위치를 별도로 추정했습니다. 서로 다른 절편의 같은 위치에 같은 세포가 있을 것이라고 단정할 수 없습니다.</p>
<p>대장샘 네 개의 바깥 경계를 절편 여덟 장에서 손으로 표시했습니다. 절단면에는 해당 사진을 씌웠습니다. 옆면은 절편 사이의 윤곽과 경계 안쪽의 색을 보간해 조명과 구분색을 더한 모형입니다. 샘 속 공간이나 세포를 개별 분할하지 않았습니다. 위치와 경계에는 오차가 있으며 병리 전문의의 검증을 거치지 않았습니다.</p>
<h2>사진별 원본 번호</h2>
<p>원본 파일은 대장 <code>번호_colon_10x.tif</code>, 췌장 <code>번호_Pancreas_10x.tif</code> 형식이며 고배율 파일은 <code>40x</code>로 끝납니다. 사진을 누르면 뷰어에서 그 번호를 엽니다.
<a href="https://github.com/Moonflute/patho-slide/tree/main/scripts/serial">파일 선택, 위치 변환, RGB 검증값</a></p>`
const groups=sets.map(({id,title})=>{
  const prefix='../#anatomy/series/'+id
  const cards=sequence(id).map(f=>
    `<a href="${prefix}/${f.n}"><img loading="lazy" alt="" width="128" height="96" src="${photo(id,f,'preview').split('/').pop()}">#${f.n} ${f.box?' · 40×':''}</a>`).join('\n')
  return `<section id="${id}"><h2><a href="${prefix}">${title}</a></h2>
  <p>${isColon(id)?'Colon':'Pancreas'} · 10× ${sequence(id).length}장</p>
  <div class="rows">${cards}</div></section>`
})
await writeFile(new URL('../../public/specimens/serial.html',import.meta.url),[top,...groups,'</main></body></html>',''].join('\n'))
