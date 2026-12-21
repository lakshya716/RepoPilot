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

export function learn(rows, corrections=new Map()){
  const prior=[]
  let tested=0,hits=0
  for(const row of [...rows].reverse()){
    const i=row.issue, tokens=words(i)
    const neighbors=prior.map(p=>{
      const common=[...tokens].filter(w=>p.tokens.has(w))
      const weight=common.length/Math.sqrt(tokens.size*p.tokens.size||1)
      return {...p,weight,common}
    }).filter(p=>p.common.length>=2&&p.weight>=.22).sort((a,b)=>b.weight-a.weight).slice(0,5)
    const votes=new Map()
    for(const p of neighbors) for(const label of p.labels)
      votes.set(label,(votes.get(label)||0)+p.weight**2/p.labels.length)
    const [label]=[...votes].sort((a,b)=>b[1]-a[1])[0]||[]
    const actual=(i.labels||[]).map(l=>l.name)
    row.prediction=label?{label,sources:neighbors.filter(p=>p.labels.includes(label)).map(p=>p.number)}:null
    if(label&&actual.length){tested++;if(actual.includes(label)) hits++}
    const corrected=corrections.get(i.number)
    const labels=corrected?[corrected]:actual
    if(labels.length) prior.push({tokens,labels,number:i.number})
  }
  return {tested,hits}
}

export function semantic(rows,vectors){
  rows.forEach((row,i)=>{
    row.semantic=rows.slice(i+1).map((older,k)=>({
      number:older.issue.number,title:older.issue.title,
      score:vectors[i].reduce((s,x,j)=>s+x*vectors[i+1+k][j],0)
    })).filter(x=>x.score>=.65).sort((a,b)=>b.score-a.score).slice(0,3)
  })
}
