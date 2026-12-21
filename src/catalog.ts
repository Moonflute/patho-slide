export type Topic = { id:string; part:string; group:string; name:string; english:string; structures:string; task:string }

export function parsePlan(markdown:string) {
  let part = '', group = ''
  const topics:Topic[] = []
  for(const line of markdown.split('\n')) {
    if (/^## [1-5]\. /.test(line)) part = line.slice(6)
    if (line.startsWith('### ')) group = line.slice(4)
    if(!/^\| [A-Z]+-\d+ \| [1-4]차 \|/.test(line)) continue
    const [,id,,title,structures,task] = line.split('|').map(s=>s.trim())
    const [name,...english] = title.split(' · ')
    topics.push({id,part,group,name,english:english.join(' · '),structures,task})
  }
  return topics
}
