import test from 'node:test'
import assert from 'node:assert/strict'
import {draft} from '../dist/index.js'
import {cases} from '../evaluation/phase12-requests.mjs'

const mode={mode:'Public',device:'personal'}
for(const [name,request] of cases){
  test('Phase 12 exact evidence · '+name,()=>{
    const p=draft(request,mode)
    for(const row of p.rows){
      if(row.status==='Missing')assert.equal(row.evidence.length,0)
      for(const e of row.evidence)assert.equal(request.slice(e.start,e.start+e.quote.length),e.quote)
      if(row.status==='Confirmed')assert.ok(row.evidence.length)
    }
  })
}
test('Optional predicate stays with full subject and vague qualities never become new work',()=>{
  const p=draft(cases[0][1],mode)
  assert.ok(p.rows.some(r=>r.status==='Unclear'&&r.evidence.some(e=>e.quote.includes('A sponsor advert is optional'))))
  assert.ok(!p.rows.some(r=>r.status==='Confirmed'&&r.kind==='deliverable'&&/sponsor|narration/i.test(r.value)))
  assert.ok(p.rows.some(r=>r.kind==='quantity'&&/three audio-described theatre programmes/i.test(r.value)))
  const q=draft(cases[1][1],mode)
  assert.ok(!q.rows.some(r=>r.kind==='deliverable'&&/make the images clear/i.test(r.value)))
  assert.ok(q.rows.some(r=>r.kind==='quantity'&&/36 rare books/i.test(r.value)))
  const r=draft(cases[4][1],mode)
  assert.ok(r.rows.some(row=>row.kind==='quantity'&&/12 collection routes/i.test(row.value)))
})
