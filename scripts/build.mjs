import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import {orbitAssets} from './orbit-assets.mjs'

const require = createRequire(import.meta.url)
const out = 'dist/site'
mkdirSync(out, {recursive:true})
// Use esbuild's CLI to resolve the native binary for this installation.
const cli = require.resolve('esbuild/bin/esbuild')
const windows = process.platform === 'win32'
const build = spawnSync(windows ? process.execPath : cli, [
  ...(windows ? [cli] : []),
  'src/ui/app.jsx','--bundle','--minify','--target=es2022','--outfile='+out+'/app.js',
  '--legal-comments=linked','--define:process.env.NODE_ENV="production"'
], {stdio:'inherit'})
if (build.error) throw build.error
if (build.status !== 0) process.exit(build.status ?? 1)
const styles=['style.css','clarify.css','trace.css','privacy.css'].map(file=>readFileSync('src/ui/'+file,'utf8'))
styles.push(readFileSync('src/components/ui/orbit-cards-hero.css','utf8'))
for(const name of orbitAssets) copyFileSync('src/ui/orbit/'+name,out+'/'+name)
writeFileSync(out+'/style.css',styles.join('\n'))
for (const file of ['index.html','mark.svg','illustration.svg']) {
  copyFileSync('src/ui/'+file, out+'/'+file)
}
for (const [name,style] of [['dm-sans','normal'],['lora','italic']]) {
  const dir='node_modules/@fontsource-variable/'+name+'/'
  copyFileSync(dir+'files/'+name+'-latin-wght-'+style+'.woff2',out+'/'+name+'.woff2')
  copyFileSync(dir+'LICENSE',out+'/'+name+'-LICENSE.txt')
}
