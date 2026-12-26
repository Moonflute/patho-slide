import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {crypts,cryptPath} from '../../src/crypt/directory.ts'
import {lessons} from '../../src/crypt/observations.ts'
import {turn} from '../../src/crypt/view.ts'

const read=file=>JSON.parse(readFileSync(new URL(file,import.meta.url)))
const paper=read('source.json')
const panels=read('fields.json')
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const url='https://pmc.ncbi.nlm.nih.gov/articles/PMC9500441/'
const license='<a rel="license" href="'+paper.license+'">CC BY 4.0</a>'

function entry({id,name,en}){
  const {supplement,crop}=paper.views.find(v=>v.id===id)
  const {fields,signal}=lessons[id]
  const article=fields.map(({key,figure,name:title,relation})=>{
    const path=id+'-'+key
    const [,page,x,y,x2,y2]=panels[path]
    return `<li id="${path}"><a href="../#${cryptPath(id)}/${key}-1">${esc(title)}</a> · <a href="${url}#fig${parseInt(figure)}">그림 ${figure}</a> · ${esc(relation)}
    <small><a href="crypt/${path}.webp">${path}.webp</a> · PDF ${page}쪽, 좌상단 (${x}, ${y})에서 ${x2-x} × ${y2-y} px</small></li>`
  }).join('\n')
  return `<article id="${id}">
    <h2><a href="../#${cryptPath(id)}"><img src="crypt/${id}-thumb.webp" alt="" width="54" height="58">${name} · ${en}</a></h2>
    <p>${esc(signal)}</p>
    <p><a href="${url}#mmc${supplement}">Supplementary Video ${supplement}</a> · <code>mmc${supplement}.mp4</code> · ${license}</p>
    <p>영상 좌상단 (${crop[0]}, ${crop[1]})에서 ${crop[2]} × ${crop[3]} px을 발췌했습니다. 회전 영상과 고정 사진은 각기 저자가 제시한 방향으로 표시합니다.</p>
    <small>crypt/${id}-0.webp – ${id}-11.webp · ${id}-preview.webp · ${id}-thumb.webp</small>
    <ul>${article}</ul>
  </article>`
}

export function credits(){
  return `<!doctype html>
<html lang="ko">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="../mark.svg">
<title>대장샘 회전 영상과 광학 단면 · Patho Slide</title>
<style>
*{box-sizing:border-box}body{max-width:860px;margin:0 auto 54px;padding:0 23px;font:15px/1.62 system-ui,sans-serif;color:#1e2b38;word-break:keep-all;overflow-wrap:anywhere}
a{color:#124e86;text-underline-offset:3px}nav{display:flex;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid #bac6d0;font-size:14px}
h1{font-size:23px;margin:22px 0 7px}h2{font-size:18px}h2 a{display:flex;align-items:center;gap:14px}p{margin:8px 0}
article{border-top:1px solid #b4c1ce;padding:14px 0;margin-top:20px}article:target,li:target{background:#eef6fc}
li{margin-bottom:9px}small{display:block;font-size:13px;color:#506173}ul{padding-left:20px}code{font-size:13px}
</style>
<nav><a href="../">Patho Slide</a><a href="../sources.html#colon-3d">이미지 출처와 이용 조건</a></nav>
<main>
<h1>사람 대장샘의 3D 회전 영상과 광학 단면</h1>
<p><a href="https://doi.org/${paper.doi}">${esc(paper.title)}</a>.</p>
<p>${paper.authors.join(', ')}. <i>${esc(paper.journal)}</i> ${paper.citation}.</p>
<p>${paper.copyright} · <a href="${url}">${paper.pmc}</a> · ${license}</p>
<p>원문 그림 3, 5, 8과 보충 영상 1–4에서 저자가 제시한 사람 대장 조직의 형광 재구성과 현미경 사진을 발췌했습니다. 발췌, 미리보기, 한글 설명과 문항은 Patho Slide에서 추가했습니다. 원저자가 이 실습을 검수하거나 추천했다는 뜻은 아닙니다.</p>
<p>각 영상의 첫 회전에서 ${turn}개 시점을 골랐습니다. 0부터 센 시점 번호에 333/${turn}을 곱해 가장 가까운 원본 프레임을 선택하고, 정확히 중간일 때는 짝수로 반올림했습니다. 검은 여백을 덜어낸 뒤 정지 화면 8개씩 묶어 WebP로 압축했습니다. 미리보기는 짝수 시점 48개를 가로·세로 절반으로 줄였고, 목록은 첫 시점을 축소했습니다. 음성·음악, 임의 각도 보간, 추가 3D 분할은 없습니다.</p>
<p>그림의 좌표는 출판 PDF를 300 dpi로 표시한 페이지의 왼쪽 위를 기준으로 합니다. 원문의 눈금, 화살표, 색 표시가 있는 부분을 그대로 포함해 WebP로 압축했습니다. 사진과 회전 영상의 확대 비율은 독립적입니다. 샘염과 샘농양의 H&amp;E, PAS는 인접 조직에서 얻었으므로 광학 단면의 같은 높이나 같은 샘에 대응시킬 수 없습니다.</p>
${crypts.map(entry).join('\n')}
</main>
</html>
`
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  writeFileSync('public/specimens/crypt.html',credits())
}
