import {readFileSync} from 'node:fs'
import {analyze,rules} from './triage.mjs'

export function choose(issue,labels){
  if(!issue||issue.pull_request||issue.state!=='open'||issue.labels.length||issue.user?.type==='Bot')return
  const row=analyze([issue],labels)[0]
  if(row?.label&&rules.some(([kind,pattern])=>kind===row.kind&&pattern.test(issue.title)))return row.label
}
export async function run(repo,number,request,apply){
  if(!Number.isSafeInteger(number)||number<1)throw Error('Invalid issue')
  const path='/issues/'+number
  const [issue,labels]=await Promise.all([request(path),request('/labels?per_page=100')])
  const label=choose(issue,labels.map(l=>l.name))
  if(!label)return 'Skipped'
  if(!apply)return 'Preview: '+label
  await request(path+'/labels',{method:'POST',body:JSON.stringify({labels:[label]})})
  return 'Added '+label
}
if(import.meta.main){
  const {GITHUB_REPOSITORY:repo,GITHUB_TOKEN,GITHUB_EVENT_PATH,MODE}=process.env
  const event=JSON.parse(readFileSync(GITHUB_EVENT_PATH,'utf8'))
  const number=event.issue?.number||Number(event.inputs?.number)
  console.log(await run(repo,number,async(path,options={})=>{
    const response=await fetch('https://api.github.com/repos/'+repo+path,{...options,redirect:'error',headers:{authorization:'Bearer '+GITHUB_TOKEN,'content-type':'application/json'}})
    if(!response.ok)throw Error('GitHub '+response.status)
    return response.json()
  },MODE==='apply'))
}
