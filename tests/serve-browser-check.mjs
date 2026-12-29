// Local test fixture only. Never serve the project tree or accept project text.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'

const files = new Map([
  ['/',new URL('browser.html',import.meta.url)],
  ['/browser.mjs',new URL('browser.mjs',import.meta.url)],
  ...['index','draft','model','review','privacy','client'].map(name =>
    ['/dist/'+name+'.js',new URL('../dist/'+name+'.js',import.meta.url)])
])
const server=createServer(async(req,res)=>{
  const file=files.get(req.url)
  if(!file || req.method !=='GET') return res.writeHead(404).end()
  try {
    const body=await readFile(file)
    res.writeHead(200,{
      'Content-Type':req.url==='/'?'text/html; charset=utf-8':'text/javascript; charset=utf-8',
      'Cache-Control':'no-store',
      'Content-Security-Policy':"default-src 'none'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'"
    }).end(body)
  } catch {res.writeHead(500).end('Run npm run build first.')}
})
server.listen(4178,'127.0.0.1',()=>console.log('Phase 1 diagnostics at http://127.0.0.1:4178/'))
setTimeout(()=>server.close(),180000).unref()
