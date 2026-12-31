import test from 'node:test'
import assert from 'node:assert/strict'
import {draft} from '../dist/index.js'
import {topQuestions} from '../dist/client.js'
import {scenarioFor} from '../dist/clarify.js'
import {compareAssumption} from '../dist/compare.js'
import {measurementIssue} from '../dist/checks.js'
import {requests} from '../evaluation/phase10-requests.mjs'

const mode={mode:'Internal',device:'personal'}
const field=(p,label)=>p.rows.find(r=>r.label===label)
function approve(p){
  for(const r of p.rows)if(r.status==='Confirmed'&&!r.ready)p.approve(r.id,r.revision)
  return p.preparePreview()
}
function blocked(p,reason){
  const v=approve(p)
  assert.equal(v.blocked,true)
  assert.match(v.problems.join(' '),reason)
  assert.throws(()=>p.approvePreview(v.id,true),/APPROVAL_REQUIRED/)
  assert.throws(()=>p.copyText(v.id,'brief'),/APPROVAL_REQUIRED/)
  assert.ok(p.preparePreview(true).blocked)
}
function attach(p,kind,label,value,parent=null){
  const id=p.addReply(value)
  return p.add({kind,label,value,parent,links:[{id,quote:value,start:0}]})
}

const checks=[
  ['Access rules',/download.*originals/i,/donor addresses/i],
  ['Offline conflicts',/offline.*same return/i,/late fee/i],
  ['Language coverage',/languages/i,/audio recording/i],
  ['Paused alerts',/alerts resume/i,/automatic shutdown/i],
  ['Deadline conflict',/12 July.*15 July/i,/glossy finish/i]
]
for(const [i,[label,question,exclusion]] of checks.entries()){
  test('Unfamiliar request '+(i+1)+' ranks '+label+' and preserves all copy boundaries',()=>{
    const p=draft(requests[i],mode)
    const r=topQuestions(p.rows)[0]
    assert.equal(r.label,label)
    assert.match(r.question,question)
    const plan=scenarioFor(r)
    assert.notEqual(plan.first,plan.second)
    assert.ok(plan.impact)
    p.setAssumption(r.id,'private canary')
    const consent=p.prepareAIReview()
    assert.equal(consent.authorize(true).text,requests[i])
    consent.discard()
    for(const row of p.rows){
      assert.equal(row.status==='Missing',!row.evidence.length)
      for(const span of row.evidence)assert.equal(requests[i].slice(span.start,span.end),span.quote)
    }
    const v=approve(p)
    assert.equal(v.blocked,false)
    assert.equal(v.client.checklist.length,i===0?2:1)
    assert.ok(v.client.questions.length<=3)
    assert.match(v.text.brief,exclusion)
    assert.doesNotMatch(v.text.checklist,exclusion)
    assert.doesNotMatch(JSON.stringify(v),/private canary/i)
    p.approvePreview(v.id)
    for(const section of ['checklist','questions','brief'])assert.equal(p.copyText(v.id,section),v.text[section])
  })
}

test('Offline merging is a question only if the source leaves a decision',()=>{
  const p=draft('Build a field survey app. It must work offline. Devices sync when connected. Ignore duplicates.')
  assert.equal(p.rows.filter(r=>r.label==='Sync rule').length,2)
  assert.ok(!field(p,'Offline conflicts'))
  const q=draft(requests[1])
  q.cancel(field(q,'Deliverable').id)
  assert.ok(!field(q,'Offline conflicts'))
})

test('The optional transcript stays out of agreed scope and its vague date is specific',()=>{
  const p=draft(requests[2]),v=approve(p)
  assert.match(v.text.questions,/Have the speakers approved/)
  assert.match(v.text.questions,/date.*transcript/)
  assert.doesNotMatch(v.text.checklist,/transcript/i)
  assert.equal(field(p,'Timing').evidence[0].quote,'soon')
  assert.ok(!field(draft('Produce bilingual subtitles in Hindi and English.'),'Language coverage'))
})

test('Maintenance only pauses alerts. It does not authorise a shutdown or change the threshold',()=>{
  const p=draft(requests[3]),v=approve(p)
  assert.match(v.text.brief,/Suppress alerts during maintenance/)
  assert.match(v.text.brief,/below 40 kW for 10 minutes/)
  assert.doesNotMatch(v.text.checklist,/alerts|shutdown/)
  assert.equal(field(p,'Delivery date').value,'due by 20 June 2027')
})

test('A conflicting due date belongs to the samples. Cancelling them preserves the handoff',()=>{
  const p=draft(requests[4]),v=approve(p),task=field(p,'Deliverable')
  assert.equal(field(p,'Deadline conflict').parent,task.id)
  assert.equal(field(p,'Deadline conflict').evidence.length,2)
  assert.match(v.text.checklist,/12 ceramic samples/)
  assert.doesNotMatch(v.text.brief,/12 July|15 July/)
  p.cancel(task.id)
  assert.ok(!field(p,'Deadline conflict'))
  assert.match(approve(p).text.brief,/2 July/)
})

test('Equivalent dates merge with both exact quotes and other outputs retain independent dates',()=>{
  const p=draft('Write a report by 18 March 2027. The report is due by 2027-03-18. Design a poster by 20 March 2027.')
  const dates=p.rows.filter(r=>r.kind==='date')
  assert.equal(dates.length,2)
  assert.equal(dates.find(r=>r.value.includes('18 March')).evidence.length,2)
  assert.equal(approve(p).blocked,false)
})

test('A changed date or two linked deadlines block approval until corrected',()=>{
  const p=draft('Prepare a brochure by 2 March 2027.')
  const original=field(p,'Delivery date')
  const v=approve(p)
  p.approvePreview(v.id)
  p.edit(original.id,{value:'by 9 March 2027'})
  assert.throws(()=>p.copyText(v.id,'brief'),/STALE_PREVIEW/)
  blocked(p,/calendar date/)
  p.edit(original.id,{value:'by 2027-03-02'})
  assert.ok(!approve(p).blocked)
  const extra=attach(p,'date','Deadline','by 9 March 2027',original.parent)
  assert.ok(p.warnings.ids.includes(original.id))
  assert.ok(!p.preparePreview().blocked)
  blocked(p,/Two delivery dates/)
  p.cancel(extra)
  assert.equal(approve(p).blocked,false)
})

test('A handoff cannot double as a delivery date and an edit must keep the quoted weekday',()=>{
  const p=draft('Prepare a leaflet by Friday. We will send the photos on Monday.')
  const r=field(p,'Delivery date')
  p.edit(r.id,{value:'Monday'})
  blocked(p,/date differs/)
  p.edit(r.id,{links:field(p,'Client responsibility').evidence})
  blocked(p,/handoff/)
})

test('Conflicting counts for the same item and changed counts block approval',()=>{
  const p=draft('Design three banners.')
  const q=field(p,'Quantity')
  p.edit(q.id,{value:'7 banners'})
  blocked(p,/count differs/)
  p.edit(q.id,{value:'3 banners'})
  assert.equal(approve(p).blocked,false)
  attach(p,'quantity','Quantity','6 banners',q.parent)
  blocked(p,/different counts/)
})

test('A separate download permission can coexist with public reading, not public downloading',()=>{
  const p=draft('Build a library. Only staff can download the manuals. Everyone can view the manuals.')
  assert.equal(approve(p).blocked,false)
  const id=attach(p,'feature','Permissions','Everyone may download the manuals.')
  blocked(p,/Access is both/)
  p.cancel(id)
  assert.equal(approve(p).blocked,false)
})

test('Private comparisons distinguish role, unit, direction, exact boundary and duration',()=>{
  const latency=draft(requests[2]).rows.find(r=>r.value.includes('latency'))
  const energy=draft(requests[3]).rows.find(r=>r.value.includes('40 kW'))
  assert.equal(compareAssumption(latency,'Latency under 2000 ms').status,'unverified')
  assert.match(compareAssumption(latency,'Latency at most 2000 ms').reason,/boundary/)
  assert.match(compareAssumption(energy,'Above 40 kW for 10 minutes').reason,/opposite/)
  assert.match(compareAssumption(energy,'Below 40000 W for 12 minutes').reason,/measured/)
  assert.match(compareAssumption(field(draft(requests[1]),'Scope boundary'),'Only members can waive fees').reason,/roles/)
  assert.match(measurementIssue('Within 4 working days','within 4 calendar days'),/Working/)
  assert.equal(measurementIssue('under 2 hours','less than 120 minutes'),'')
  assert.equal(measurementIssue('wait 20 seconds, then wait 15 seconds','wait 10 seconds'),'')
})

test('A reworded metric is checked before final copy',()=>{
  const p=draft(requests[2])
  const row=p.rows.find(r=>r.value.includes('latency'))
  p.edit(row.id,{value:'Keep caption latency below 2000 ms'})
  assert.equal(approve(p).blocked,false)
  p.edit(row.id,{value:'Keep caption latency at most 2 seconds'})
  blocked(p,/boundary/)
})

for(const [i,label,question] of [
  [0,'Access rules','Who may download original files?'],
  [2,'Timing','What is the exact due date for the transcript?'],
  [4,'Deadline conflict','Which date is correct for the samples?']
]){
  test('An AI alternative for '+label+' keeps its priority, evidence and unresolved state',()=>{
    const p=draft(requests[i],mode),r=field(p,label),c=p.prepareAIReview()
    const {text}=c.authorize(true)
    const start=r.evidence[0].start,quote=text.slice(start,r.evidence.at(-1).end)
    const changes=c.receive({suggestions:[{kind:'constraint',label:'Clarification',flagged:true,value:'',priority:20,question,
      links:[{id:'request',quote,start}]}]})
    assert.equal(changes.choices[0].replaceId,r.id)
    const size=p.rows.length
    changes.apply([0])
    const changed=field(p,label)
    assert.equal(changed.priority,r.priority)
    assert.equal(changed.status,'Unclear')
    assert.equal(changed.question,question)
    assert.deepEqual(changed.evidence,r.evidence)
    assert.equal(p.rows.length,size)
  })
}

test('Limits are compared by subject and unit, including strict versus inclusive bounds',()=>{
  const p=draft('Produce captions. Keep latency under 1 second. Keep latency at least 1000 ms.')
  assert.equal(field(p,'Measurement conflict').evidence.length,2)
  assert.equal(measurementIssue('at least 1,000 ms','at least 1 second'),'')
  assert.match(measurementIssue('at least 1,000 ms','under 1 second'),/opposite/)
  assert.ok(!approve(p).text.brief.includes('1000 ms'))
  assert.ok(!field(draft('Produce captions. Keep latency at most 1 second. Keep latency at least 1000 ms.'),'Measurement conflict'))
  assert.ok(!field(draft('Build a display. Keep audio latency below 1 second. Keep video latency above 2 seconds.'),'Measurement conflict'))
})

test('A new limit that invalidates an approved range prevents sharing',()=>{
  const p=draft('Build a display. Keep latency below 2 seconds.')
  attach(p,'constraint','Minimum','Keep latency above 2000 ms.')
  blocked(p,/upper and lower/)
})

test('A unique prior object is recognised, different objects and task-specific roles stay separate',()=>{
  const p=draft('Build a library. Only staff can download the files. Everyone can download them.')
  assert.equal(field(p,'Access rules').evidence.length,2)
  const q=draft('Build a library. Only staff can download the files. Everyone can download the manuals.')
  assert.equal(approve(q).blocked,false)
  const r=draft('Build a library. Create a training guide.')
  const tasks=r.rows.filter(x=>x.kind==='deliverable')
  attach(r,'constraint','Access','Only staff can download it.',tasks[0].id)
  attach(r,'constraint','Access','Everyone can download it.',tasks[1].id)
  assert.equal(approve(r).blocked,false)
})
