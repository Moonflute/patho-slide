// Render the attribution next to the reusable data. This does not access
// SPARC, PMC or any third-party server at build time or on navigation.
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {specimens,itemPath} from '../../src/plexus/directory.ts'
import {fields} from '../../src/plexus/fields.ts'
import {details} from '../../src/plexus/details.ts'
import {lessons} from '../../src/plexus/photos.ts'
const read=key=>JSON.parse(readFileSync(new URL(key+'.json',import.meta.url)))
const study=read('volumes'),articles=read('papers')
const plain=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const license='<a href="https://creativecommons.org/licenses/by/4.0/" rel="license">CC BY 4.0</a>'
const caption={
  layers:'그림 1 · 이행부 결장벽 H&E',
  wall:'그림 2A, B와 삽입 사진 B′, C · 근위부, 이행부와 무신경절 구역',
  markers:'그림 3A, B · 신경절의 DAPI, HuC/D, S100B, 합성',
  biopsy:'그림 1a–f · H&E와 칼레티닌 파라핀 절편, AChE 동결 절편',
  control:'그림 1A–C · 칼레티닌 양성 신경섬유와 내부 양성 대조'
}
function record({id,label,topic}){
  const info=study.fields.find(q=>q.id===id)
  const {pitch,windows,native,origin,dims}=fields[id]
  const zs=Object.keys(details).filter(q=>q.startsWith(id+'-')).map(q=>+q.split('-')[1]).sort((a,b)=>a-b)
  return `<article id="${id}">
    <h3><a href="../#${itemPath(id)}">${label}</a> · ${topic}</h3>
    <p>${id==='donor'?'별도 기증 대조군의 원위 결장':'한 히르슈스프룽병 절제 검체의 '+({margin:'근위 절제연',transition:'첫 이행부 구역',distal:'원위 결장'})[id]} · X, Y, Z 축 순서</p>
    <p>원자료 ${native.join(' × ')} px · 촬영 간격 ${pitch.map(p=>Number(p.toFixed(6))).join(' × ')} μm<br>
      시작점 (${origin.join(', ')}) · 발췌 ${info.extent.join(' × ')} px · 3D 격자 ${dims.join(' × ')}<br>
      원래 XY 간격을 복원하는 층은 화면의 ${zs.map(z=>z+1).join(', ')}번입니다.
      HuC/D, nNOS, ChAT의 표시 범위는 각각 ${windows.map(w=>w.join('–')).join(', ')}입니다.</p>
    <small>${info.package} · 파일 목록의 ${info.index}번 인덱스</small>
    <details><summary>원본 SHA-256과 배포 파일</summary>
      <code>${info.sha256}</code>
      <p>plexus/ · ${[id+'.vol',id+'.webp',id+'-thumb.webp',...zs.map(z=>id+'-'+z+'.vol')].map(k=>'<code>'+k+'</code>').join(', ')}</p>
    </details>
  </article>`
}
function citation(paper){
  const {pmcid,doi,title,authors,journal,year,images}=paper
  return `<article id="paper-${pmcid.split('.')[0]}">
    <h3><a href="https://doi.org/${doi}" lang="en">${plain(title)}</a></h3>
    <p>${plain(authors.join(', '))}<br><i>${plain(journal)}</i> · ${year} · <a href="https://pmc.ncbi.nlm.nih.gov/articles/${pmcid.split('.')[0]}/">${pmcid}</a> · DOI ${doi}</p>
    <p>${pmcid.includes('9343274')?'© The Author(s) 2022':'© '+year+' by the authors. Licensee MDPI, Basel, Switzerland.'} · ${license}</p>
    <ul>${images.map(img=>`<li>${caption[img.id]}<br>
      <a href="https://pmc-oa-opendata.s3.amazonaws.com/${pmcid}/${plain(img.file)}">PMC 원본</a> ·
      <a href="plexus/${img.id}.jpg">전체 그림 ${img.id}.jpg</a>
    </li>`).join('')}</ul>
  </article>`
}
const links=part=>lessons[part].map(m=>'<a href="../#anatomy/plexus/donor/'+m.key+'">'+m.title+'</a>').join(' · ')
export function credits(){
  return `<!doctype html>
<html lang="ko">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="../mark.svg">
<title>대장 신경총과 직장 생검 · 자료 출처 · Patho Slide</title>
<style>
*{box-sizing:border-box}body{max-width:860px;margin:0 auto 55px;padding:0 22px;color:#213142;background:#fff;font:15px/1.64 system-ui,sans-serif;word-break:keep-all;overflow-wrap:anywhere}
a{color:#114e86;text-underline-offset:3px}nav{display:flex;justify-content:space-between;gap:9px;font-size:14px;padding:12px 0;border-bottom:1px solid #bac6d0}
h1{font-size:23px;margin:23px 0 8px}h2{font-size:18px;border-top:2px solid #8495a6;padding-top:16px;margin:26px 0 5px}
h3{font-size:16px;line-height:1.47;margin:0}p{margin:7px 0}article{padding:15px 0;border-top:1px solid #ccd3db}article:target{border-top:2px solid #215fa0}
small,code,summary{font-size:13px;color:#465765}summary{cursor:pointer;text-decoration:underline}code{word-break:break-all}
ul{margin:10px 0 4px;padding-left:21px}li+li{margin-top:6px}[lang=en]{word-break:normal}
</style>
<nav><a href="../#anatomy/plexus/donor">신경총 3D와 조직 사진</a><a href="../sources.html">이미지 출처</a></nav>
<main>
<h1>대장 신경총과 직장 생검</h1>
<p><a href="#confocal">공초점 3D</a> · <a href="#wall">근육층 비교</a> · <a href="#biopsy">직장 생검</a> · <a href="#notes">판독 참고</a></p>
<p>결장벽 근육층 사이의 신경절과 직장 생검의 점막하 신경절은 위치가 다릅니다. 공개한 공초점 자료와 세 논문의 사진은 서로 다른 연구의 예입니다. 한 환자의 연속된 검사로 연결할 수 없습니다.</p>
<h2 id="confocal">소아 결장 · 공초점 3D</h2>
<h3><a href="${study.url}" lang="en">${plain(study.title)}</a></h3>
<p>${plain(study.authors.join(', '))}<br>SPARC Portal · 자료 423, v1 · 2025 · <a href="https://doi.org/${study.doi}">DOI ${study.doi}</a> · ${license}</p>
<p><a href="${study.bucket}manifest.json">공개 파일 목록</a> · <a href="https://api.datacite.org/dois/${study.doi}">DataCite 이용 조건</a> · <a href="../#anatomy/plexus/donor/compare">네 시야 비교</a></p>
<p>각 시야는 하나의 촬영 범위입니다. 기증 시야와 환자 절제연은 구분합니다. 절제 검체의 세 구역은 서로 떨어진 시야이며 일렬로 맞춘 연속 단면이 아닙니다. 각 검체의 위치는 자료의 <code>samples.xlsx</code>, 표지는 <code>resources.xlsx</code>와 CZI 채널 순서에 근거합니다.</p>
<p>Patho Slide가 세 채널을 잘라 XY 방향 2 × 2 평균을 반올림하고 압축했습니다. 3D에 쓰인 XY 간격은 약 1.574 μm입니다. 추천 위치에서는 11개 XY 단면의 촬영 픽셀을 별도 차분 자료로 복원합니다. Z는 건너뛰지 않았습니다. 좌표와 파일 번호는 0부터, 화면의 층 번호는 1부터 셉니다.</p>
<p>주황 HuC/D, 청록 nNOS, 연두 ChAT는 교육용 표시색입니다. 밝기 범위는 시야별로 설정했습니다. XY 잡음 완화를 끄면 평활화하지 않은 단면을 볼 수 있습니다. 입체 표면은 신호를 평활화한 후 밝기 기준으로 계산하고 음영을 더했습니다. 표면만으로 세포 경계, 신경의 연결이나 개수를 판단할 수 없습니다. 네 시야 비교와 썸네일은 각 채널 최대강도 투영을 합성한 WebP입니다.</p>
${specimens.map(record).join('\n')}
<h2 id="wall">결장벽 근육층 비교</h2>
<p>${links('wall')}</p>
<p>아래 논문 세 편의 그림은 PMC의 JPEG 파일 그대로 배포합니다. 학습창에서는 패널을 나누고 크기를 조절해 나란히 놓았습니다. 설명과 사용자가 켠 원형 표시는 Patho Slide가 덧붙였습니다. 각 논문의 배율과 범례를 확인하세요.</p>
${citation(articles[0])}
<h2 id="biopsy">직장 생검과 내부 대조</h2>
<p>${links('biopsy')}</p>
${articles.slice(1).map(citation).join('\n')}
<h2 id="notes">판독 참고</h2>
<p>아래 문헌은 배경 설명에 참고했습니다. 이들 문헌의 그림을 가져오지 않았습니다.</p>
<ul>
<li><a href="https://doi.org/10.1053/j.gastro.2024.02.045">Eisenberg 등 · 소아 장신경계 3D 연구</a> · 공초점 영상의 원자료에는 위 SPARC 기탁 자료의 이용 조건이 적용됩니다.</li>
<li><a href="https://doi.org/10.1002/jpn3.70442">ERNICA 개정 지침</a> · 직장 조직의 채취 위치와 점막하층, 진단의 전제</li>
<li><a href="https://doi.org/10.1136/wjps-2024-000882">Surgical pathology of Hirschsprung disease</a> · 직장 생검과 절제 검체의 해석</li>
</ul>
<p>전공의 학습용이며 전문의 검토 전입니다. 개별 검체의 진단과 치료 결정에는 사용할 수 없습니다. 원저자의 보증이나 검토를 뜻하지 않습니다.</p>
</main>
</html>\n`
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
  writeFileSync(new URL('../../public/specimens/plexus.html',import.meta.url),credits())
