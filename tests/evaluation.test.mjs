import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cases,challenges} from '../evaluation/cases.mjs'
import {checkChallenge} from '../evaluation/challenges.mjs'
import {evaluate,scoreCase,median} from '../evaluation/score.mjs'
import {draft} from '../dist/index.js'
import {clientView} from '../dist/client.js'

test('The paired dataset contains ten unique requests in six domains and twenty separate controls',()=>{
  assert.equal(new Set(cases.map(c=>c.category)).size,6)
  assert.equal(cases.length,10)
  assert.equal(challenges.length,20)
  for(const field of ['request','id'])assert.equal(new Set([...cases,...challenges].map(c=>c[field])).size,30)
})

for(const c of challenges)test('Boundary '+c.id+' / '+c.category,()=>checkChallenge(c))

test('Local extraction meets the development gates with zero unsupported commitments',()=>{
  const {goals,details,counts}=evaluate()
  assert.deepEqual(counts.recall.slice(1),[33])
  assert.equal(counts.missing[1],20)
  assert.equal(counts.exclusions[1],8)
  assert.equal(counts.unclear[1],9)
  for(const [metric,passed] of Object.entries(goals))assert.ok(passed,metric+' '+JSON.stringify(counts))
  for(const c of details){
    assert.ok(c.shortlist.length<=3)
    assert.equal(c.errors.unclear.length,0,c.id)
    assert.equal(c.errors.unsupported.length,0,c.id)
    assert.equal(c.errors.facts.length,0,c.id)
    assert.equal(c.errors.gaps.length,0,c.id)
  }
})

test('Scoring rejects missing or offset evidence, incorrect values, repeated facts and generic questions',()=>{
  const c=cases[0],rows=draft(c.request).rows
  const fact=rows.find(r=>r.kind==='deliverable')
  const missing=rows.find(r=>r.status==='Missing')
  const duplicate=scoreCase(c,[fact,fact])
  assert.deepEqual(duplicate.precision,[1,2])
  assert.deepEqual(duplicate.recall,[1,c.facts.length])
  const bad=scoreCase(c,[{...fact,evidence:[{...fact.evidence[0],start:7}]},
    {...fact,value:'No website'},{...fact,evidence:[]},{...missing,question:'Anything else?'}])
  assert.deepEqual(bad.precision,[0,3])
  assert.deepEqual(bad.evidence,[2,4])
  assert.deepEqual(bad.missing,[0,2])
  assert.equal(median([5,1,6,3]),4)
  assert.equal(median([1,7,2]),2)
})

test('Exclusion synonyms work with inline clauses and conflicts in unfamiliar domains',()=>{
  const a=draft('Prepare a site plan and omit parking.').rows
  assert.ok(a.some(r=>r.kind==='exclusion'&&r.value==='omit parking'))
  const b=draft('Create an entry form. Include a postcode. Leave out the postcode.').rows
  assert.ok(b.some(r=>r.status==='Unclear'&&r.evidence.length===2))
  assert.ok(!b.some(r=>r.status==='Confirmed'&&/postcode/.test(r.value)))
})

test('Common compound counts keep the noun in both the evidence and the approved checklist',()=>{
  assert.equal(draft('Prepare one audit for our board.').rows.find(r=>r.kind==='quantity').value,'one audit')
  for(const item of ['two maintenance manuals','three incident reports','four safety guides']){
    const p=draft('Write '+item+'. We will send our notes as PDF. No printing.')
    const q=p.rows.find(r=>r.kind==='quantity')
    assert.equal(q.value,item)
    assert.equal(q.evidence[0].quote,item)
    for(const r of p.rows)if(r.status==='Confirmed')p.approve(r.id,r.revision)
    assert.deepEqual(clientView(p.rows).checklist,['Write '+item])
  }
})

test('Input files, private details and exclusions do not settle the output format or access',()=>{
  const rows=draft('Write a report. We will send data as CSV. No PDF.').rows
  assert.equal(rows.find(r=>r.label==='Delivery format').question,'Which file format do you need for the report?')
  const separate=draft('Prepare a report in PDF. Write a guide.').rows
  assert.deepEqual(separate.filter(r=>r.label==='Delivery format').map(r=>r.question),
    ['Which file format do you need for the guide?'])
  assert.ok(draft('Create a dashboard. We will share an access token.').rows.some(r=>r.label==='Dashboard access'))
})

test('Output questions respect explicit decisions and are retired with their task',()=>{
  for(const text of ['Write a report in PDF.','Write a report. Deliver as PDF.',
    'Build a dashboard. Only managers can view it.','Create a public dashboard.','Design an A4 book cover.']){
    assert.ok(!draft(text).rows.some(r=>['Delivery format','Dimensions','Dashboard access'].includes(r.label)))
  }
  const p=draft('Create a dashboard. Write an incident report.')
  const x=p.rows.find(r=>r.label==='Dashboard access')
  const y=p.rows.find(r=>r.label==='Delivery format')
  assert.ok(x.parent&&y.parent&&x.parent!==y.parent)
  p.cancel(x.parent)
  assert.ok(!p.rows.some(r=>r.id===x.id))
  assert.ok(p.rows.some(r=>r.id===y.id))
})
