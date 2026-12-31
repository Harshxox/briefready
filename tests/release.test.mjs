import test from 'node:test'
import assert from 'node:assert/strict'
import {cpSync,existsSync,mkdtempSync,readdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {prepareRelease} from '../scripts/prepare-release.mjs'
import {siteAssets} from '../scripts/site-assets.mjs'

test('Lockfile has complete pinned packages and the Linux build binary',()=>{
  const {packages} = JSON.parse(readFileSync('package-lock.json','utf8'))
  for (const [name,entry] of Object.entries(packages)) {
    assert.ok(entry.version, name)
    if (name) assert.ok(entry.integrity, name)
  }
  assert.equal(packages['node_modules/@esbuild/linux-x64'].version,packages['node_modules/esbuild'].version)
})

test('Static export keeps private and stale files out and refuses to overwrite a release',t=>{
  const folder=mkdtempSync(join(tmpdir(),'briefready-export-'))
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  const site=join(folder,'site'),out=join(folder,'out')
  cpSync('dist/site',site,{recursive:true})
  writeFileSync(join(site,'.env'),'synthetic')
  writeFileSync(join(site,'unrelated.txt'),'synthetic')
  assert.equal(prepareRelease(site,out),siteAssets.length)
  assert.deepEqual(readdirSync(out).sort(),[...siteAssets].sort())
  assert.throws(()=>prepareRelease(site,out),{code:'EEXIST'})
  const other=join(folder,'other')
  writeFileSync(join(site,'app.js'),'AIza'+'Z'.repeat(34))
  assert.throws(()=>prepareRelease(site,other),/Possible credential/)
  assert.equal(existsSync(other),false)
  writeFileSync(join(site,'app.js'),'placeholder')
  writeFileSync(join(site,'index.html'),'<meta name="briefready-model">')
  assert.throws(()=>prepareRelease(site,other),/browser-only/)
  assert.equal(existsSync(other),false)
})
