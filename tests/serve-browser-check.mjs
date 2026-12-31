// Local test fixture only. Never serve the project tree or accept project text.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import {orbitAssets} from '../scripts/orbit-assets.mjs'

const files = new Map([
  ['/',new URL('browser.html',import.meta.url)],
  ['/browser.mjs',new URL('browser.mjs',import.meta.url)],
  ['/browser-ui.mjs',new URL('browser-ui.mjs',import.meta.url)],
  ...['index.html','app.js','style.css','mark.svg','illustration.svg','dm-sans.woff2','lora.woff2',...orbitAssets].map(name =>
    ['/editor/'+name,new URL('../dist/site/'+name,import.meta.url)]),
  ...['index','relationships','coverage','checks','intent','operations','decisionQuestions','draft','model','review','privacy','screen','client','clauses','language','conflicts','references','trace','ai','reply'].map(name =>
    ['/dist/'+name+'.js',new URL('../dist/'+name+'.js',import.meta.url)])
])
const server=createServer(async(req,res)=>{
  const file=files.get(req.url)
  if(!file || req.method !=='GET') return res.writeHead(404).end()
  try {
    const body=await readFile(file)
    res.writeHead(200,{
      'Content-Type':({'.html':'text/html; charset=utf-8','.svg':'image/svg+xml','.woff2':'font/woff2',
        '.webp':'image/webp','.jpg':'image/jpeg','.txt':'text/plain','.css':'text/css'})[extname(file.pathname)]??'text/javascript; charset=utf-8',
      'Cache-Control':'no-store',
      'Permissions-Policy':'clipboard-read=(), clipboard-write=()',
      'Content-Security-Policy':"default-src 'self'; connect-src 'none'; base-uri 'none'; frame-ancestors 'self'"
    }).end(body)
  } catch {res.writeHead(500).end('Run npm run build first.')}
})
server.listen(4178,'127.0.0.1',()=>console.log('Browser checks at http://127.0.0.1:4178/'))
setTimeout(()=>server.close(),180000).unref()
