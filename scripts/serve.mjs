import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import {orbitAssets} from './orbit-assets.mjs'

const base = new URL('../dist/site/',import.meta.url)
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.woff2':'font/woff2','.svg':'image/svg+xml','.txt':'text/plain',
  '.jpg':'image/jpeg','.webp':'image/webp'}
const assets=['index.html','mark.svg','illustration.svg','app.js','app.js.LEGAL.txt','style.css',
  'dm-sans.woff2','lora.woff2','dm-sans-LICENSE.txt','lora-LICENSE.txt',...orbitAssets]
const paths = new Map(assets.map(name=>['/'+name,new URL(name,base)]))
paths.set('/',paths.get('/index.html'))
const port=Number(process.env.PORT || 5173)
const server=createServer(async (req,res)=>{
  const target=paths.get(req.url?.split('?')[0])
  if (!target || !['GET','HEAD'].includes(req.method)) return res.writeHead(404).end()
  try {
    const content=await readFile(target)
    res.writeHead(200,{'Content-Type':types[extname(target.pathname)] || 'application/octet-stream',
      'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
      'Permissions-Policy':'camera=(), microphone=(), geolocation=()','Cross-Origin-Resource-Policy':'same-origin',
      'Content-Security-Policy':"default-src 'self'; connect-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"})
    res.end(req.method==='HEAD' ? undefined : content)
  } catch { res.writeHead(404).end() }
})
server.listen(port,'127.0.0.1',()=>console.log('BriefReady at http://127.0.0.1:'+port+'/'))
