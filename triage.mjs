export const rules = [
  ['bug', /\b(crash(?:es|ed)?|fails?|failed|broken|error|regression|exception|freeze|doesn't work)\b/i],
  ['documentation', /\b(docs?|documentation|readme|typo)\b/i],
  ['enhancement', /\b(add|support|feature|request|proposal|improve)\b/i],
  ['question', /\b(how|where|why|question|help)\b|\?/i]
]
function words(issue) {
  const tokens = (issue.title+' '+(issue.body||'').slice(0,500)).toLowerCase().match(/[\p{L}\d_]{3,}/gu)||[]
  return new Set(tokens.filter(x=>!['the','and','for','when','with','this','that','from','steps','reproduce','expected','actual','behavior','version','environment','bug','report'].includes(x)))
}

export function analyze(items, labels) {
  const history=[]
  return items.filter(x=>!x.pull_request).sort((a,b)=>a.number-b.number).map(issue=>{
    const body=issue.body||''
    const [kind,pattern]=rules.find(([,r])=>r.test(issue.title))||
      rules.find(([,r])=>r.test(body))||['unclassified']
    const label=labels.find(l=>l.toLowerCase()===kind)
    const missing=[]
    if(kind==='bug'){
      if(!/\b(1[.)] |run |open |click |navigate |install )/i.test(body)) missing.push('steps to reproduce')
      if(!/\b(linux|windows|macos|android|ios|v?\d+\.\d+)\b/i.test(body)) missing.push('environment or version')
      if(!/\b(expected|should)\b/i.test(body)) missing.push('expected behavior')
    }
    const tokens=words(issue)
    const related=history.map(({tokens:old,issue:prior})=>{
      const shared=[...tokens].filter(t=>old.has(t))
      const score=shared.length/(old.size+tokens.size-shared.length||1)
      return {number:prior.number,title:prior.title,state:prior.state,shared,score}
    }).filter(x=>x.shared.length>=2&&x.score>=0.24).sort((a,b)=>b.score-a.score).slice(0,3)
    history.push({tokens,issue})
    return {issue,kind,label,signal:pattern?.exec(issue.title+' '+body)?.[0],missing,related}
  }).reverse()
}

export async function sync(repo,get=fetch){
  if(!/^[\w-]+\/[\w.-]+$/.test(repo)||repo.endsWith('/..')||repo.endsWith('/.')) throw Error('Enter owner/repository')
  async function pages(path){
    const rows=[]
    for(let page=1;page<=3;page++){
      const res=await get('https://api.github.com/repos/'+repo+'/'+path+'&per_page=100&page='+page)
      if(!res.ok) throw Error('GitHub '+res.status+' — check repository visibility and API quota.')
      const data=await res.json()
      rows.push(...data)
      if(data.length<100) break
    }
    return [...new Map(rows.map(x=>[x.id,x])).values()]
  }
  const [items,labels]=await Promise.all([pages('issues?state=all&sort=created&direction=desc'),pages('labels?sort=created')])
  return analyze(items,labels.map(x=>x.name))
}
