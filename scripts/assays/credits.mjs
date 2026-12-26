import {readFileSync,writeFileSync} from 'node:fs'
import {frames} from './frames.mjs'
import {credits} from '../../src/clinical/plates.ts'
import {studies} from '../../src/clinical/directory.ts'
const articles=JSON.parse(readFileSync(new URL('articles.json',import.meta.url)))
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const rows=[]
for(const [key,r] of Object.entries(articles)){
  const label=r.figure.replace(/Fig(ure|\.)? /,'그림 ')
  const source='https://pmc.ncbi.nlm.nih.gov/articles/'+r.pmc+'/#'+r.anchor
  const name=studies.find(s=>s.id===r.lesson).title
  const mask=Object.keys(frames[key])
  const extra=key==='spike'?'F 패널의 그림 표지와 본문 범례가 일치하지 않아 제외했습니다.':
    key==='fibrosis'?'원본 도판에서 위에서 아래로 Masson, H&E, 세망섬유 염색 순서이며 각 행은 왼쪽에서 오른쪽으로 0–3단계입니다. A–L은 이 사이트가 행 순서로 부여한 식별자입니다.':
    key==='mucin'?'원문 마지막 열의 면역표지자 설명이 일치하지 않아 점액염색 세 열만 사용했습니다.':''
  const panel=mask.map(letter=>'<a href="../#atlas/stain/'+r.lesson+'/'+key+'-'+letter+'">'+letter+'</a>').join(' · ')
  rows.push(`<article id="${key}"><h2><a href="../#atlas/stain/${r.lesson}">${escape(name)}</a> · ${label}</h2>
<p lang="en">${escape(r.authors.join(', '))}. <cite>${escape(r.title)}</cite>. ${escape(r.copyright)}</p>
<p><a href="https://doi.org/${r.doi}">${r.doi}</a> · <a href="${source}">원문 ${label}</a> · <a href="${r.license}">${credits[key]}</a></p>
<p>선별한 패널　${panel}</p>${extra?'<p>'+extra+'</p>':''}</article>`)
}
const papers=new Set(Object.values(articles).map(s=>s.doi)).size
const panels=Object.values(frames).reduce((n,f)=>n+Object.keys(f).length,0)
const html=`<!doctype html>
<html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>염색 비교 · 현미경 사진의 저작자와 가공 내역</title>
<style>
body{font:16px/1.62 system-ui,sans-serif;color:#192936;max-width:52rem;padding:16px;margin:auto;overflow-wrap:anywhere;word-break:keep-all}
a{color:#155a8b}h1{font-size:22px}h2{font-size:18px}article{padding:8px 0;border-top:1px solid #bbc5cd}p{margin:.5em 0}article:target{background:#f2f7fa}
</style>
<main><a href="../#atlas/stain/mmr">← 병리 사전 · 염색 비교</a>
<h1>현미경 사진 ${panels}개 · 출처와 선별 내역</h1>
<p>원문 ${papers}편의 그림 ${rows.length}개에서 현미경 사진을 선별했습니다. 출판사 그림 또는 공개 논문 PDF에 실린 사진을 원래 픽셀 크기로 나눠 WebP로 압축했습니다. 목록의 작은 미리보기만 별도로 축소했습니다. 원본 크기를 유지했지만 압축 과정에서 일부 색과 경계가 달라질 수 있습니다. 색 보정, 신호 추가, 인공지능 합성 및 임상 계측을 하지 않았습니다.</p>
<p>사진과 가공본은 각 그림에 적힌 저작자 표시 조건을 따릅니다. H-03의 식도 Alcian–PAS 사진과 미리보기는 Cabibi 외의 그림 1C를 공유합니다. 비교 순서와 한국어 해설, 연습 문항은 Patho Slide가 작성했으며 원저자와 출판사의 보증이나 검수를 받지 않았습니다. 전체 슬라이드와 검사 대조군을 모두 제공하지 않으며 진단에 사용할 수 없습니다.</p>
<p><a href="https://github.com/Moonflute/patho-slide/tree/main/scripts/assays">원본 식별자, 사진 경계 좌표와 변환 코드</a></p>
${rows.join('\n')}
</main></html>
`
writeFileSync(new URL('../../public/specimens/assays.html',import.meta.url),html)
