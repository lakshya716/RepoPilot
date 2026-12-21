import {readFileSync,writeFileSync} from 'node:fs'
const html=readFileSync('index.html','utf8')
const core=readFileSync('triage.mjs','utf8')
writeFileSync('index.html',html.slice(0,html.indexOf('export const rules'))+core+html.slice(html.indexOf('\nconst el=id')))
