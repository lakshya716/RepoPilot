import {createServer} from 'node:http'
import {createHmac,timingSafeEqual,createSign} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {run} from './automation.mjs'
const env=process.env

export function verify(body,signature,secret){
  if(!secret||!/^sha256=[a-f0-9]{64}$/.test(signature||''))return false
  const expected=createHmac('sha256',secret).update(body).digest()
  return timingSafeEqual(expected,Buffer.from(signature.slice(7),'hex'))
}

export async function openStore(url){
  let query
  if(url){
    const {Pool}=await import('pg')
    const pool=new Pool({connectionString:url})
    query=async(sql,args)=> (await pool.query(sql,args)).rows
  }else{
    const {DatabaseSync}=await import('node:sqlite')
    const db=new DatabaseSync(env.DB_PATH||'memory.sqlite')
    query=(sql,args=[])=>db.prepare(sql.replace(/\$\d/g,'?')).all(...args)
  }
  await query('CREATE TABLE IF NOT EXISTS history (repo TEXT, issue INTEGER, stamp TEXT, snapshot TEXT, PRIMARY KEY(repo,issue,stamp))')
  return {
    save:(repo,i)=>query('INSERT INTO history VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING',[repo,i.number,i.updated_at,JSON.stringify({number:i.number,title:i.title,body:i.body,labels:i.labels.map(l=>({name:l.name})),state:i.state})]),
    read:repo=>query('SELECT * FROM history WHERE repo=$1 ORDER BY stamp,issue',[repo]),
    purge:repo=>query('DELETE FROM history WHERE repo=$1',[repo])
  }
}

async function github(path,token,options={}){
  const res=await fetch('https://api.github.com'+path,{...options,redirect:'error',signal:AbortSignal.timeout(6000),headers:{authorization:'Bearer '+token,'content-type':'application/json'}})
  if(!res.ok)throw Error('GitHub API status '+res.status)
  return res.json()
}
async function installationToken(event){
  const now=Math.floor(Date.now()/1000)
  const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64url')
  const base=encode({alg:'RS256',typ:'JWT'})+'.'+encode({iat:now-60,exp:now+480,iss:env.APP_ID})
  const sig=createSign('SHA256').update(base).sign(readFileSync(env.KEY_FILE),'base64url')
  return (await github('/app/installations/'+event.installation.id+'/access_tokens',base+'.'+sig,{method:'POST',body:JSON.stringify({repository_ids:[event.repository.id],permissions:{issues:'write'}})})).token
}

export function listener(store,secret,allow){
  return async(req,res)=>{
    function finish(status){res.writeHead(status);res.end()}
    if(req.method==='GET'&&req.url==='/healthz')return finish(200)
    if(req.method!=='POST'||req.url!=='/webhook')return finish(404)
    try{
      const parts=[]
      let size=0
      for await(const part of req){
        if((size+=part.length)>2000000)return finish(413)
        parts.push(part)
      }
      const data=Buffer.concat(parts)
      if(!verify(data,req.headers['x-hub-signature-256'],secret))return finish(401)
      const e=JSON.parse(data)
      if(e.action==='deleted'&&e.installation)for(const r of e.repositories||[])await store.purge(r.full_name)
      for(const r of e.repositories_removed||[])await store.purge(r.full_name)
      const repo=e.repository?.full_name
      if(!e.issue||e.issue.pull_request||!repo||e.repository.private!==false||req.headers['x-github-event']!=='issues')return finish(204)
      if(e.action==='deleted'||e.action==='transferred'){await store.purge(repo);return finish(204)}
      await store.save(repo,e.issue)
      if(e.action!=='opened'||!allow.has(repo))return finish(204)
      finish(202)
      const token=await installationToken(e)
      console.log(repo,e.issue.number,await run(repo,e.issue.number,(p,o)=>github('/repos/'+repo+p,token,o),true))
    }catch(error){
      console.error('Webhook processing failed',error.name)
      if(!res.headersSent)finish(500)
    }
  }
}
if(import.meta.main){
  if(!env.WEBHOOK_SECRET)throw Error('Set WEBHOOK_SECRET')
  const store=await openStore(env.DATABASE_URL)
  createServer(listener(store,env.WEBHOOK_SECRET,new Set((env.APPLY_REPOS||'').split(',')))).listen(Number(env.PORT||8787),env.BIND||'127.0.0.1')
}
