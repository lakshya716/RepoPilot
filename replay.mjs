import {openStore} from './app.mjs'
import {learn} from './triage.mjs'
export function replay(events){
  const prior=new Map(),predictions=new Map()
  for(const event of events){
    const issue=JSON.parse(event.snapshot)
    if(!prior.has(issue.number)&&!issue.labels.length){
      const row={issue}
      learn([row,...[...prior.values()].filter(i=>i.number<issue.number).sort((a,b)=>b.number-a.number).slice(0,300).map(issue=>({issue}))])
      if(row.prediction)predictions.set(issue.number,row.prediction.label)
    }
    prior.set(issue.number,issue)
  }
  let hits=0,tested=0
  for(const [number,label] of predictions){
    const labels=prior.get(number).labels
    if(labels.length){tested++;if(labels.some(l=>l.name===label))hits++}
  }
  return {observed:prior.size,predictions:predictions.size,tested,hits}
}
if(import.meta.main){
  const store=await openStore(process.env.DATABASE_URL)
  console.log(replay(await store.read(process.argv[2])))
  process.exit(0)
}
