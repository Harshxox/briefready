import {test} from 'node:test'
import assert from 'node:assert/strict'
import {draft, samples} from '../dist/index.js'
import {compareAssumption} from '../dist/compare.js'
import {scenarioFor, suggestedFocus, saveQuestion, priorityName} from '../dist/clarify.js'
import {preferenceQuestion,askForExamples} from '../dist/references.js'
import {clientView,topQuestions} from '../dist/client.js'
import {editForm,saveForm,selectEvidence} from '../dist/workflow.js'

const field=(p,label)=>p.rows.find(r=>r.label===label)
const card={source:'https://example.invalid/PRIVATE-SAMPLE',element:'Calendar layout',preference:'Avoid',reason:'INTERNAL RATIONALE'}
const report=()=>draft(samples['Weekly report'])
const booking=()=>draft('Build a booking website. No payments.')
function approved(p){
  const view=p.preparePreview()
  p.approvePreview(view.id,true)
  return view
}

test('The weekly report opens with a concrete access scenario and no selected interpretation',()=>{
  const p=report()
  const before=p.rows
  const [{plan,row}]=suggestedFocus(before)
  assert.equal(row.label,'Access rules')
  assert.match(plan.question,/staff member.*manager/)
  assert.notEqual(plan.first,plan.second)
  assert.match(plan.impact,/second version/)
  assert.deepEqual(p.rows,before)
  assert.doesNotMatch(JSON.stringify(approved(p)),/limited view/)
})

test('One reviewer action can update the question without settling an access conflict',()=>{
  const p=report(),r=field(p,'Access rules')
  const plan=scenarioFor(r)
  const old=approved(p)
  const change={question:plan.question,priority:100}
  assert.equal(saveQuestion(p,change,r).shortlisted,true)
  const current=field(p,'Access rules')
  assert.equal(current.status,'Unclear')
  assert.deepEqual(current.evidence,r.evidence)
  assert.equal(approved(p).client.questions[0],plan.question)
  assert.throws(()=>saveQuestion(p,change,r),/STALE_REVIEW/)
  assert.throws(()=>p.copyText(old.id,'questions'),/STALE_PREVIEW/)
  assert.throws(()=>p.approve(current.id,current.revision),/UNRESOLVED/)
})

test('A possible booking collision creates a linked question and leaves the approved work intact',()=>{
  const p=booking()
  const [{row,plan}]=suggestedFocus(p.rows)
  assert.equal(plan.label,'Competing requests')
  p.approve(row.id,row.revision)
  const previous=approved(p)
  const {id,shortlisted}=saveQuestion(p,{question:plan.question,priority:plan.score},row)
  assert.equal(shortlisted,true)
  assert.throws(()=>p.copyText(previous.id,'checklist'),/STALE_PREVIEW/)
  const q=p.rows.find(r=>r.id===id)
  assert.equal(q.parent,row.id)
  assert.equal(q.status,'Missing')
  assert.deepEqual(q.evidence,[])
  assert.equal(q.value,'')
  assert.equal(scenarioFor(q).label,plan.label)
  assert.deepEqual(clientView(p.rows).checklist,previous.client.checklist)
  assert.throws(()=>p.approve(q.id,q.revision),/UNRESOLVED/)
  assert.equal(topQuestions(p.rows)[0].id,id)
  p.cancel(row.id)
  assert.ok(!p.rows.some(r=>r.id===id))
  assert.ok(!clientView(p.rows).questions.includes(plan.question))
})

test('Ranking uses only the top three distinct open questions and respects a reviewer change',()=>{
  const p=booking()
  const q=saveQuestion(p,{question:askForExamples,priority:1})
  assert.equal(q.shortlisted,false)
  const r=p.rows.find(item=>item.id===q.id)
  saveQuestion(p,{question:r.question,priority:100},r)
  const view=approved(p)
  assert.equal(view.client.questions.length,3)
  assert.equal(view.client.questions[0],askForExamples)
  assert.deepEqual(view.client.questions,topQuestions(p.rows).map(r=>r.question))
  assert.throws(()=>saveQuestion(p,{question:askForExamples.toUpperCase().replace('?','!').replace(' ','   '),priority:78}),/DUPLICATE_QUESTION/)
  assert.deepEqual([99,80,52,22].map(priorityName),['Critical','High','Medium','Low'])
})

test('Invalid suggestions and cancelled decisions cannot change the preview',()=>{
  const p=booking()
  const task=field(p,'Deliverable')
  const before=approved(p)
  for(const question of ['', '  ','a'.repeat(1001),null]){
    assert.throws(()=>saveQuestion(p,{question,priority:2}),/INVALID_FIELD/)
  }
  for(const priority of [-1,NaN,101,1.2]){
    assert.throws(()=>saveQuestion(p,{question:'What time?',priority}),/INVALID_FIELD/)
  }
  assert.ok(p.copyText(before.id,'questions'))
  p.cancel(task.id)
  assert.throws(()=>saveQuestion(p,{question:'Who signs off?',priority:72},task),/STALE_REVIEW/)
})

for(const [input,topic] of [
  ['Design a poster.','Revision limit'],
  ['Build a checkout page.','Payment failure'],
  ['Build a contact form.','Repeat submissions'],
  ['Write a weekly report.','Incomplete inputs'],
  ['Create a training guide.','Acceptance rule']
]){
  test('Suggests an open business rule for '+topic,()=>{
    const p=draft(input)
    const plan=scenarioFor(field(p,'Deliverable'))
    assert.equal(plan.label,topic)
    assert.ok(plan.first&&plan.second&&plan.situation&&plan.impact&&plan.question.endsWith('?'))
    assert.ok(!clientView(p.rows).questions.includes(plan.question))
  })
}

test('Exclusions and conditions are never interpreted as requested functionality',()=>{
  const p=draft('Create a website. No payments. Add booking if approved.')
  assert.equal(scenarioFor(field(p,'Exclusion')).label,'Scope boundary')
  assert.equal(scenarioFor(field(p,'Conditional request')).label,'Approval condition')
  assert.deepEqual(clientView(p.rows).checklist,[])
})

for(const [label,guess,expected] of [
  ['Exclusion','Include charts','mismatch'],
  ['Exclusion','No charts.','match'],
  ['Delivery date','Next Friday','unverified'],
  ['Access rules','All staff may read the full report.','mismatch'],
  ['Client responsibility','The final report is due by 10 May 2027','mismatch'],
  ['Client responsibility','Send the data by Tuesday','mismatch'],
  ['Deliverable','A weekly report in German.','unverified']
]){
  test('Private comparison handles '+label+' / '+guess,()=>{
    const p=report(),r=field(p,label)
    assert.equal(compareAssumption(r,guess).status,expected)
    assert.equal(compareAssumption(r,'  '),null)
    assert.ok(!p.rows.some(r=>r.ready))
  })
}

test('A different count, deadline or audience gets flagged for review',()=>{
  const p=draft('Design two posters by Friday. Only managers may read it.')
  assert.equal(compareAssumption(field(p,'Quantity'),'3 posters').status,'mismatch')
  assert.equal(compareAssumption(field(p,'Delivery date'),'Monday').status,'mismatch')
  assert.equal(compareAssumption(p.rows.find(r=>r.value.includes('managers')),'Everyone may read it').status,'mismatch')
})

test('A private comparison checks the original evidence even when draft wording has changed',()=>{
  const p=draft('Design two posters by Friday. We will send photos by Monday.')
  const q=field(p,'Quantity')
  p.edit(q.id,{value:'six posters'})
  assert.equal(compareAssumption(field(p,'Quantity'),'six posters').status,'mismatch')
  const d=field(p,'Delivery date')
  p.edit(d.id,{value:'by Wednesday'})
  assert.equal(compareAssumption(field(p,'Delivery date'),'Wednesday').status,'mismatch')
  const owner=field(p,'Client responsibility')
  assert.equal(compareAssumption(owner,'The agency will supply the photos.').status,'mismatch')
})

test('An approval owner prompts a sign-off question rather than a material handoff',()=>{
  const p=draft('Make a brochure. We will approve the layout.')
  assert.equal(scenarioFor(field(p,'Client responsibility')).label,'Sign-off authority')
})

test('Private comparisons neither influence outgoing questions nor appear in any copied section',()=>{
  const p=booking(),r=field(p,'Deliverable')
  p.approve(r.id,r.revision)
  const original=approved(p)
  p.setAssumption(r.id,'PRIVATE-CANARY hold for a paid customer only')
  assert.throws(()=>p.copyText(original.id,'questions'),/STALE_PREVIEW/)
  assert.deepEqual(approved(p).client,original.client)
  const plan=scenarioFor(r)
  saveQuestion(p,{question:plan.question,priority:98},r)
  const fresh=approved(p)
  for(const k of ['brief','questions','checklist'])assert.doesNotMatch(p.copyText(fresh.id,k),/PRIVATE-CANARY|paid customer/)
  assert.doesNotMatch(JSON.stringify(p.rows),/PRIVATE-CANARY/)
  p.cancel(r.id)
  assert.throws(()=>p.assumption(r.id),/INVALID_FIELD/)
})

test('A reference cannot stand in for a client reply or reverse a confirmed exclusion',()=>{
  const p=draft('Design a poster. No charts.')
  const exclusion=field(p,'Exclusion')
  p.approve(exclusion.id,exclusion.revision)
  const before=approved(p)
  const id=p.saveReference({...card,element:'Charts',preference:'Include'})
  assert.throws(()=>p.copyText(before.id,'brief'),/STALE_PREVIEW/)
  assert.deepEqual(approved(p).client,before.client)
  assert.equal(p.sources.length,1)
  assert.throws(()=>p.add({label:'Chart',kind:'deliverable',value:'Add charts',links:[{id,start:0,quote:'Charts'}]}),/INVALID_EVIDENCE/)
  const q=saveQuestion(p,{question:preferenceQuestion('Charts'),priority:95})
  assert.ok(p.rows.some(r=>r.id===q.id&&r.status==='Missing'&&!r.evidence.length))
  assert.match(approved(p).client.questions[0],/Charts/)
  assert.ok(field(p,'Exclusion').ready)
  assert.deepEqual(clientView(p.rows).checklist,[])
})

test('An inline reference or part of an example needs independent evidence before confirmation',()=>{
  for(const input of ['Build a website. Reference: Include a map.','Examples:\n- Include a map.']){
    const p=draft(input),r=field(p,'Reference to review')
    const edit={...editForm(p,r),kind:'feature',label:'Map',status:'Confirmed',value:'Include a map'}
    assert.throws(()=>saveForm(p,edit,r),/REFERENCE_ONLY/)
    const start=input.indexOf('map')
    assert.throws(()=>saveForm(p,{...edit,links:[selectEvidence(p.sources[0],start,start+3)]},r),/REFERENCE_ONLY/)
    const id=p.addReply('Yes, include a map.')
    saveForm(p,{...edit,links:[{id,start:5,quote:'include a map'}]},r)
    assert.equal(field(p,'Map').status,'Confirmed')
    assert.ok(!field(p,'Map').ready)
  }
})

test('Private card creation, update and removal invalidate preview without modifying the client view',()=>{
  const p=report(),before=approved(p)
  const id=p.saveReference(card)
  assert.equal(p.references[0].reason,card.reason)
  assert.throws(()=>{p.references[0].preference='Include'},TypeError)
  for(const pref of ['Include','Clarify','Avoid']){
    const v=approved(p)
    p.saveReference({...card,preference:pref},id)
    assert.equal(p.references.length,1)
    assert.equal(p.references[0].preference,pref)
    assert.throws(()=>p.approvePreview(v.id),/STALE_PREVIEW/)
    assert.deepEqual(clientView(p.rows),before.client)
  }
  const v=approved(p)
  p.removeReference(id)
  assert.throws(()=>p.copyText(v.id,'brief'),/STALE_PREVIEW/)
  assert.throws(()=>p.saveReference(card,id),/INVALID_FIELD/)
  assert.equal(p.references.length,0)
  p.saveReference(card)
  p.close()
  assert.throws(()=>p.references,/CLOSED/)
  assert.throws(()=>p.saveReference(card),/CLOSED/)
  assert.deepEqual(report().references,[])
})

test('Reference validation handles unsafe links, unknown preferences and excess data without logging content',()=>{
  const p=booking()
  for(const source of ['javascript:alert(1)','//example.invalid','data:text/plain,abc','https://user:fake@example.invalid','https://','file:///example']){
    assert.throws(()=>p.saveReference({...card,source}),/INVALID_SOURCE/)
  }
  for(const change of [{source:' '},{reason:'x'.repeat(501)},{element:''},{preference:'Approved'},{confirmed:true}]){
    assert.throws(()=>p.saveReference({...card,...change}),/INVALID_FIELD/)
  }
  assert.equal(p.references.length,0)
  for(const el of ['https://example.invalid','<a>','test@example.invalid','token: canary']){
    assert.ok(!preferenceQuestion(el).includes(el))
  }
})
