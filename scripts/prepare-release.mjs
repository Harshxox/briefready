import {lstatSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {siteAssets} from './site-assets.mjs'

// Never publish a working folder. Only validated browser files can enter a fresh release.
export function prepareRelease(source, destination) {
  const files = siteAssets.map(name => {
    const path = join(source, name)
    if (!lstatSync(path).isFile()) throw new Error('Expected a regular file for ' + name)
    const bytes = readFileSync(path)
    if (!bytes.length) throw new Error('Empty asset ' + name)
    const text = bytes.toString('latin1')
    if (/(?:AIza[\w-]{30,}|AQ\.[\w-]{30,}|gh[pousr]_[\w]{30,}|sk-[\w-]{35,}|-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----\s+[A-Za-z0-9+/]{24,})/.test(text)) {
      throw new Error('Possible credential in ' + name)
    }
    if (name === 'index.html' && (!text.includes("connect-src 'none'") || !text.includes('src="./app.js"') || text.includes('briefready-model'))) {
      throw new Error('Expected the browser-only entry page')
    }
    return [name, bytes]
  })
  mkdirSync(destination)
  for (const [name, bytes] of files) writeFileSync(join(destination,name), bytes, {flag:'wx'})
  return files.length
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const destination = resolve(process.argv[2] || 'dist/public-' + Date.now())
  const count = prepareRelease('dist/site',destination)
  console.log('Prepared ' + count + ' public assets in ' + destination)
}
