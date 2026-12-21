import {sync} from './triage.mjs'
const rows=await sync(process.argv[2],url=>fetch(url,{headers:process.env.GITHUB_TOKEN?{Authorization:'Bearer '+process.env.GITHUB_TOKEN}:{},redirect:'error'}))
console.log(JSON.stringify(rows.filter(x=>x.issue.state==='open').map(({issue,...analysis})=>({number:issue.number,title:issue.title,...analysis})),null,2))
