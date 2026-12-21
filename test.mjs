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
