import {test} from 'node:test'
import assert from 'node:assert/strict'
import {analyze,sync} from './triage.mjs'
const items=[1,2,3].map(number=>({number,id:number,title:'Login fails after refresh',pull_request:number===3?{}:undefined}))
test('only earlier reports, excluding PRs',()=>{
 const [latest,first,...rest]=analyze(items,['Bug'])
 assert.equal(rest.length,0)
 assert.equal(latest.related[0].number,1)
 assert.equal(first.related.length,0)
 assert.equal(first.label,'Bug')
 assert.equal(first.missing.length,3)
})
test('complete report and absent label',()=>{
 const [row]=analyze([{...items[0],body:'Open app on Linux. Expected login.'}],[])
 assert.deepEqual(row.missing,[])
 assert.equal(row.label,undefined)
})
test('invalid repository',()=>assert.rejects(sync('../..'),/Enter/))
test('quota errors',()=>assert.rejects(sync('a/b',async()=>({status:403})),/403/))
test('github import',async()=>{
 const rows=await sync('a/b',async url=>({ok:true,json:async()=>url.includes('/labels?')?[{name:'bug'}]:items}))
 assert.equal(rows[0].label,'bug')
})

import {learn,semantic} from './triage.mjs'
import {run} from './automation.mjs'
test('learn from prior labels only',()=>{
 const rows=analyze(items.map(x=>({...x,labels:[{name:'auth'}]})),[])
 assert.deepEqual(learn(rows),{hits:1,tested:1})
 assert.equal(rows[1].prediction,null)
 assert.deepEqual(rows[0].prediction.sources,[1])
})
test('semantic similarity only links earlier reports',()=>{
 const rows=analyze(items,[])
 semantic(rows,[[1,0],[1,0]])
 assert.equal(rows[0].semantic[0].number,1)
 assert.deepEqual(rows[1].semantic,[])
})
test('automation previews, applies one existing label and skips repeats',async()=>{
 const issue={...items[0],state:'open',labels:[]}
 const request=async(path,opt)=>{
   if(opt){
     assert.equal(path,'/issues/1/labels')
     assert.deepEqual(JSON.parse(opt.body),{labels:['bug']})
     issue.labels.push({name:'bug'})
   }
   return path.startsWith('/labels')?[{name:'bug'}]:issue
 }
 assert.equal(await run('a/b',1,request,false),'Preview: bug')
 assert.equal(await run('a/b',1,request,true),'Added bug')
 assert.equal(await run('a/b',1,request,true),'Skipped')
})

import {listener,openStore} from './app.mjs'
import {replay} from './replay.mjs'
import {createServer} from 'node:http'
import {createHmac} from 'node:crypto'
test('signed webhook snapshots and time-ordered evaluation',async t=>{
 process.env.DB_PATH=':memory:'
 const store=await openStore()
 const server=createServer(listener(store,'demo',new Set()))
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 t.after(()=>server.close())
 assert.equal((await fetch('http://127.0.0.1:'+server.address().port+'/healthz')).status,200)
 async function send(number,labels,at,secret='demo'){
   const body=JSON.stringify({repository:{full_name:'a/b',private:false},issue:{number,labels:labels.map(name=>({name})),updated_at:at,title:'Login fails after refresh'}})
   const sig=createHmac('sha256',secret).update(body).digest('hex')
   return (await fetch('http://127.0.0.1:'+server.address().port+'/webhook',{method:'POST',body,headers:{'x-github-event':'issues','x-hub-signature-256':'sha256='+sig}})).status
 }
 assert.equal(await send(1,[],'0','wrong'),401)
 assert.equal(await send(1,['bug'],'1'),204)
 await send(2,[],'2')
 await send(2,[],'2')
 await send(2,['bug'],'3')
 const events=await store.read('a/b')
 assert.equal(events.length,3)
 assert.deepEqual(replay(events),{observed:2,predictions:1,tested:1,hits:1})
 await store.purge('a/b')
 assert.equal((await store.read('a/b')).length,0)
})
