import test from 'node:test'
import assert from 'node:assert/strict'
import {draft} from '../dist/index.js'
import {topQuestions} from '../dist/client.js'
import {scenarioFor} from '../dist/clarify.js'
import {cases,requests} from '../evaluation/reliability-requests.mjs'

const mode={mode:'Internal',device:'personal'}
const row=(p,label)=>p.rows.find(r=>r.label===label)
function approve(p){
  for(const r of p.rows)if(r.status==='Confirmed'&&!r.reviewed)p.approve(r.id,r.revision)
  return p.preparePreview()
}
function fails(p,pattern){
  const v=approve(p)
  assert.ok(v.blocked&&v.conflicting)
  assert.match(v.problems.join(' '),pattern)
  assert.throws(()=>p.approvePreview(v.id,true),/APPROVAL_REQUIRED/)
  assert.ok(p.preparePreview(true).blocked)
  assert.equal(p.calculations.length,0)
}

const outputs=[
  ['Prepare two layout options for a 900 sq ft studio','Final drawings'],
  ['Lunch for 120 guests','Quote delivery separately'],
  ['Create four online lessons'],
  ['Photograph six apartments','Deliver 12 edited photos per apartment'],
  ['Plan a three-day trip for 18 people'],
  ['Translate 8 safety manuals into Spanish'],
  ['Build 6 display stands','Supply 2 LED panels per stand'],
  ['Prepare a PDF audit report','A remediation guide'],
  ['Create 20 table arrangements','3 entrance displays'],
  ['Design four carton labels','One additional proof']
]
for(const [i,[sector,s]] of cases.entries()){
  test(sector+' keeps exact evidence and supports a reviewed copy with restrictions',()=>{
    const p=draft(s)
    assert.equal(p.sources[0].text,s)
    p.setAssumption(p.rows[0].id,'PRIVATE CANARY')
    assert.deepEqual(p.coverage.issues,[])
    for(const r of p.rows){
      assert.equal(r.status==='Missing',!r.evidence.length)
      for(const e of r.evidence)assert.equal(s.slice(e.start,e.end),e.quote)
    }
    assert.equal(p.preparePreview().text.handoff,'')
    const v=approve(p)
    assert.deepEqual(v.problems,[])
    assert.deepEqual(v.client.checklist,outputs[i])
    assert.ok(v.text.handoff.startsWith(v.text.checklist+'\n\nWork instructions\n'))
    for(const r of p.rows.filter(r=>r.kind==='exclusion'||r.kind==='acceptance')){
      assert.ok(v.text.handoff.includes(r.value))
      assert.ok(!v.text.checklist.includes(r.value))
    }
    assert.ok(v.client.questions.length<=3)
    for(const r of topQuestions(p.rows)){
      assert.ok(scenarioFor(r).impact.length>10)
      assert.ok(!v.text.questions.includes(scenarioFor(r).impact))
    }
    assert.throws(()=>p.copyText(v.id,'handoff'),/APPROVAL_REQUIRED/)
    p.approvePreview(v.id)
    for(const k of ['brief','checklist','questions','handoff']){
      assert.equal(p.copyText(v.id,k),v.text[k])
      assert.doesNotMatch(v.text[k],/CANARY/)
    }
  })
}

test('The first draft, handoff and final drawings have different dates and scopes',()=>{
  const p=draft(requests[0]),v=approve(p)
  assert.match(v.text.brief,/floor plan by 5 February/)
  assert.match(v.text.brief,/first draft is due by 12 February/)
  assert.match(v.text.brief,/Delivery date \(Final drawings\): due by 19 February/)
  assert.match(v.text.brief,/Approval for a 3D walkthrough: To be confirmed/)
  assert.doesNotMatch(v.text.handoff,/walkthrough/)
  assert.equal(p.calculations.length,0)
})

test('Two overlapping groups have separate numbers and one urgent question',()=>{
  const p=draft(requests[1])
  const groups=p.rows.filter(r=>r.label==='Group requirement')
  assert.deepEqual(groups.map(r=>r.evidence[0].quote),['15 need vegan meals','8 need gluten-free meals'])
  assert.ok(groups.every(r=>r.parent===row(p,'Deliverable').id))
  assert.equal(topQuestions(p.rows)[0].label,'Group overlap')
  const out=approve(p).text
  assert.match(out.questions,/both vegan meals and gluten-free meals/)
  assert.match(out.questions,/served or collected/)
  assert.doesNotMatch(out.brief,/\b23\b/)
  assert.equal(p.calculations.length,0)
  const known=draft(requests[1].replace('Some guests may need both','4 need both'))
  assert.match(approve(known).text.handoff,/4 need both/)
  assert.doesNotMatch(approve(known).text.questions,/both/)
})

test('Impossible headcounts and changed subgroup values stop approval',()=>{
  fails(draft(requests[1].replace('120','10')),/exceeds the stated headcount/)
  fails(draft(requests[1].replace('Some guests may need both','9 need both')),/overlap/)
  const p=draft(requests[1])
  p.edit(row(p,'Group requirement').id,{value:'18 need vegan meals'})
  fails(p,/subgroup count/)
})

test('An included pilot and the final batch are separate milestones under one task',()=>{
  const p=draft(requests[2])
  const t=row(p,'Deliverable')
  for(const label of ['Included quantity','Included milestone','Acceptance criterion','Lesson length','Delivery date'])
    assert.equal(row(p,label).parent,t.id)
  const v=approve(p)
  assert.match(v.text.questions,/remaining lessons/)
  assert.match(v.text.handoff,/quiz and a transcript/)
  assert.doesNotMatch(v.text.brief,/3 remaining/)
  assert.match(p.calculations[0].value,/4 lessons − 1 included = 3 remaining/)
  p.cancel(t.id)
  assert.equal(row(p,'Included milestone'),undefined)
  assert.equal(p.calculations.length,0)
})

test('Inline inclusions, additional units and different units have distinct arithmetic',()=>{
  const p=draft('Create four lessons including one pilot.')
  assert.deepEqual(approve(p).client.checklist,['Create four lessons'])
  assert.match(p.calculations[0].value,/3 remaining/)
  const q=draft('Create four lessons plus one additional lesson.')
  assert.equal(approve(q).client.checklist.length,2)
  assert.match(q.calculations[0].value,/5 lessons in total/)
  const r=draft(requests[9])
  approve(r)
  assert.deepEqual(r.calculations,[])
  fails(draft('Create four lessons including 5 pilot lessons.'),/exceeds/)
  fails(draft(requests[5].replace('remaining seven','remaining six')),/do not add up/)
})

test('An inferred total needs separate approval and is invalidated by edits',()=>{
  const p=draft(requests[3])
  assert.deepEqual(p.calculations,[])
  const first=approve(p)
  assert.match(first.text.brief,/Approval for drone shots: To be confirmed/)
  const c=p.calculations[0]
  assert.equal(c.value,'6 apartments × 12 edited photos per apartment = 72 edited photos')
  assert.equal(c.included,false)
  assert.doesNotMatch(first.text.brief,/72 edited/)
  p.approvePreview(first.id)
  p.includeCalculation(c.id,true)
  assert.throws(()=>p.copyText(first.id,'brief'),/STALE_PREVIEW/)
  const v=p.preparePreview()
  assert.match(v.text.brief,/Reviewed calculation: .*72 edited/)
  assert.match(v.text.handoff,/72 edited/)
  assert.doesNotMatch(v.text.checklist,/72 edited/)
  p.approvePreview(v.id)
  p.edit(row(p,'Image format').id,{question:'Should these be JPEG files?'})
  assert.throws(()=>p.copyText(v.id,'handoff'),/STALE_PREVIEW/)
  assert.equal(p.calculations[0].included,false)
  assert.throws(()=>p.includeCalculation('unlinked',true),/INVALID_FIELD/)
})

test('A per-unit amount and a separate total share only the specified deadline',()=>{
  const p=draft('Photograph six apartments. Deliver 12 edited photos per apartment and 3 exterior photos in total, all by 25 May 2027.')
  const v=approve(p)
  assert.equal(v.client.checklist.length,3)
  assert.equal(p.calculations.length,1)
  assert.match(p.calculations[0].value,/72 edited photos$/)
  const dates=p.rows.filter(r=>r.kind==='date'&&r.status==='Confirmed')
  assert.equal(dates.length,2)
  assert.equal(new Set(dates.map(r=>r.parent)).size,2)
  assert.ok(dates.every(r=>r.evidence[0].quote==='all by 25 May 2027'))
  assert.match(v.text.questions,/photograph the apartments/)
  assert.doesNotMatch(v.text.questions,/source material/)
})

test('Changed per-unit terms, amounts or budget exceptions cannot pass the final check',()=>{
  const p=draft(requests[3])
  p.edit(p.rows.find(r=>r.kind==='deliverable'&&r.value.includes('per apartment')).id,{value:'Deliver edited photos'})
  fails(p,/unit rate/)
  for(const [key,value,pattern] of [['Budget','INR 8,000',/unit rate/],['Budget','INR 9,000 per person',/budget amount/],['Outside budget','Train tickets',/exception/]]){
    const q=draft(requests[4])
    q.edit(row(q,key).id,{value})
    fails(q,pattern)
  }
})

test('Cost, excluded fare, approval condition and route questions stay distinct',()=>{
  const p=draft(requests[4]),v=approve(p)
  assert.equal(row(p,'Budget').value,'Keep the budget under INR 8,000 per person')
  assert.equal(row(p,'Outside budget').evidence[0].quote,'excluding train tickets')
  assert.match(v.text.handoff,/only after we pay the deposit/)
  assert.deepEqual(topQuestions(p.rows).map(r=>r.label),['Destination','Departure city','Room allocation'])
  const explicit=draft('Plan a trip to Kochi from Delhi for 18 people. Keep the budget under INR 8,000 per person. Train fares are extra.')
  const out=approve(explicit).text
  assert.match(out.brief,/Outside budget: Train fares are extra/)
  assert.doesNotMatch(out.questions,/depart from|destination|source material/)
})

test('An acceptance criterion follows its own parent through cancellation',()=>{
  for(const i of [6,7,9]){
    const p=draft(requests[i])
    const first=row(p,'Deliverable')
    assert.equal(row(p,'Acceptance criterion').parent,first.id)
    p.cancel(first.id)
    assert.ok(!row(p,'Acceptance criterion'))
    assert.equal(approve(p).client.checklist.length,1)
  }
})

test('Shared dates are scoped to the list. Ambiguous dates stay unresolved',()=>{
  for(const s of [requests[7],requests[8],'Create a brochure and a flyer. Both are due by 9 May 2027.']){
    const p=draft(s)
    const dates=p.rows.filter(r=>r.kind==='date'&&r.status==='Confirmed')
    assert.equal(new Set(dates.map(r=>r.parent)).size,2)
    assert.equal(dates[0].value,dates[1].value)
  }
  const p=draft('Make a brochure and a flyer, both due by 03/04/2027.')
  assert.ok(!p.rows.some(r=>r.kind==='date'&&r.status==='Confirmed'))
})

test('The source check flags lost counts and retired decisions without restoring them',()=>{
  const p=draft(requests[3])
  const amount=p.rows.find(r=>r.kind==='quantity'&&r.value.startsWith('12'))
  p.cancel(amount.id)
  assert.match(p.coverage.issues[0].reason,/12/)
  p.cancel(row(p,'Exclusion').id)
  assert.ok(p.coverage.issues.some(i=>i.span.quote.includes('occupied rooms')))
  assert.doesNotMatch(approve(p).text.handoff,/occupied rooms/)
  const s='Create a brochure. Something new and quirky.'
  const q=draft(s),gap=q.coverage.issues[0]
  assert.equal(s.slice(gap.span.start,gap.span.end),'Something new and quirky.')
  assert.equal(gap.rowId,row(q,'Scope to review').id)
  assert.doesNotMatch(approve(q).text.brief,/quirky/)
})

test('A mixed instruction splits safely and equivalent counts retain both source spans',()=>{
  const p=draft('Create two menus, excluding drinks. Create 2 menus. No nuts. No nuts.')
  const v=approve(p)
  assert.deepEqual(v.client.checklist,['Create two menus'])
  assert.match(v.text.handoff,/excluding drinks/)
  assert.equal(row(p,'Quantity').evidence.length,2)
  assert.equal(p.rows.filter(r=>r.value==='No nuts').length,1)
  assert.equal(p.coverage.issues.length,0)
  const q=draft('Maybe create two menus, excluding drinks.')
  assert.deepEqual(approve(q).client.checklist,[])
})

test('Masked combined copy never introduces a private note or an unmasked address',()=>{
  const p=draft('Prepare a brochure. We will supply artwork via example@example.org.')
  p.setAssumption(p.rows[0].id,'PRIVATE CANARY')
  approve(p)
  const v=p.preparePreview(true)
  assert.doesNotMatch(v.text.handoff,/CANARY|example@/)
  assert.match(v.text.handoff,/\[EMAIL\]/)
})

test('Model suggestions cannot duplicate list fragments or reclassify a supported quantity',()=>{
  for(const [i,quote,kind] of [[7,'and a remediation guide','deliverable'],[9,'plus one additional proof','deliverable'],[6,'Supply 2 LED panels per stand.','feature'],[4,'three-day trip','date'],[2,'Deliver one pilot lesson by 10 April 2027.','deliverable']]){
    const p=draft(requests[i],mode),c=p.prepareAIReview()
    c.authorize(true)
    const b=c.receive({suggestions:[{label:'Check',value:quote,kind,question:'',priority:90,flagged:false,
      links:[{id:'request',start:requests[i].indexOf(quote),quote}]}]})
    assert.ok(b.choices[0].duplicate,quote)
    assert.throws(()=>b.apply([0]),/INVALID_FIELD/)
  }
})

test('One included pilot is part of the total, whereas plus one pilot lesson adds a unit',()=>{
  for(const text of ['Create 4 lessons, including one pilot lesson.',
    'Create 4 lessons. One of the four lessons will be a pilot. Deliver the pilot by 2 May 2027.']){
    const p=draft(text)
    const v=approve(p)
    assert.equal(v.client.checklist.length,1)
    assert.equal(v.blocked,false)
    assert.match(p.calculations[0].value,/3 remaining/)
  }
  const p=draft('Prepare four lessons plus one pilot lesson.')
  assert.equal(approve(p).client.checklist.length,2)
  assert.match(p.calculations[0].value,/5 lessons in total/)
  const q=draft('Prepare four lessons plus one pilot.')
  assert.equal(approve(q).client.checklist.length,2)
  assert.deepEqual(q.calculations,[])
})

test('Preserve tasks and amounts when an exclusion follows the price or the delivery date',()=>{
  const p=draft('Plan a trip for 18 people under INR 8,000 per person, excluding train tickets.')
  assert.deepEqual(approve(p).client.checklist,['Plan a trip for 18 people'])
  assert.equal(row(p,'Budget').value,'under INR 8,000 per person')
  assert.equal(row(p,'Outside budget').evidence[0].quote,'excluding train tickets')
  p.edit(row(p,'Budget').id,{value:'Up to INR 8,000 per person'})
  fails(p,/upper bound/)
  const q=draft('Plan a trip. Budget is about INR 8,000 per person, excluding train tickets.')
  assert.equal(row(q,'Budget').status,'Unclear')
  assert.equal(row(q,'Outside budget').status,'Confirmed')
  const v=approve(draft('Design a poster and a flyer, both due by 5 May 2027, excluding printing.'))
  assert.equal(v.client.checklist.length,2)
  assert.match(v.text.handoff,/excluding printing/)
  assert.equal(v.text.brief.match(/5 May 2027/g).length,2)
  const polite=approve(draft('Please create a website for a cafe, excluding online payments.'))
  assert.deepEqual(polite.client.checklist,['Create a website for a cafe'])
  assert.match(polite.text.handoff,/excluding online payments/)
})

test('Dietary quantities inside the main instruction can share a known overlap',()=>{
  const p=draft('Provide lunch for 120 guests, including 15 vegan meals and 8 gluten-free meals. Four guests need both.')
  const v=approve(p)
  assert.equal(v.blocked,false)
  assert.deepEqual(v.client.checklist,['Provide lunch for 120 guests'])
  assert.match(v.text.handoff,/15 vegan meals/)
  assert.match(v.text.handoff,/8 gluten-free meals/)
  assert.match(v.text.handoff,/Four guests need both/)
  assert.doesNotMatch(v.text.questions,/both/)
})

test('An AI paraphrase edits the existing overlap question, retaining the parent and its priority',()=>{
  const p=draft(requests[1],mode)
  const original=row(p,'Group overlap')
  const c=p.prepareAIReview()
  c.authorize(true)
  const quote='Some guests may need both'
  const b=c.receive({suggestions:[{label:'Groups',kind:'scope',value:'',flagged:true,priority:52,
    question:'How many guests require meals that are both vegan and gluten-free?',
    links:[{id:'request',start:requests[1].indexOf(quote),quote}]}]})
  assert.equal(b.choices[0].replaceId,original.id)
  b.apply([0])
  const changed=topQuestions(p.rows)[0]
  assert.equal(changed.id,original.id)
  assert.equal(changed.priority,original.priority)
  assert.equal(changed.parent,original.parent)
  assert.equal(topQuestions(p.rows).filter(r=>r.question.includes('both')).length,1)
})
