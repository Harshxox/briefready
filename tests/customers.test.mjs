import test from 'node:test'
import assert from 'node:assert/strict'
import {draft} from '../dist/index.js'
import {clientView} from '../dist/client.js'
import {scenarioFor} from '../dist/clarify.js'
import {requests} from '../evaluation/customer-requests.mjs'

const mode={mode:'Internal',device:'personal'}
const row=(p,label)=>p.rows.find(r=>r.label===label)
function approved(p){
  for(const r of p.rows)if(r.status==='Confirmed')p.approve(r.id,r.revision)
  return p.preparePreview().text
}
function proposal(text,kind,label,quote,question=''){
  return {kind,label,links:quote?[{id:'request',start:text.indexOf(quote),quote}]:[],
    flagged:!!quote&&!!question,value:question?'':quote,question,priority:80}
}
function ask(p,...suggestions){
  const c=p.prepareAIReview()
  c.authorize(true)
  return c.receive({suggestions})
}
test('Retail: menu and bespoke requests are features, an event is a timing window',()=>{
  const p=draft(requests[0],mode)
  const out=approved(p)
  assert.equal(out.checklist,'[ ] A website for our bakery')
  assert.deepEqual(p.rows.filter(r=>r.kind==='feature').map(r=>r.value),['Show the menu','Let customers request custom cakes'])
  assert.match(out.brief,/before Diwali/)
  assert.match(out.questions,/how.*request custom cakes/i)
  assert.match(out.questions,/exact.*date.*Diwali/i)
  assert.doesNotMatch(out.brief,/form|WhatsApp|live before Diwali.*Deliverable/i)
  assert.equal(p.rows.filter(r=>r.kind==='date').length,1)
  assert.equal(row(p,'Client responsibility').value,"I'll send the photos by Friday")
})
test('Print: a single linked count and format survive correction and both exports',()=>{
  const p=draft(requests[1],mode)
  const q=row(p,'Quantity')
  assert.equal(q.value,'two A4 posters')
  assert.equal(q.evidence[0].quote,q.value)
  assert.equal(p.rows.filter(r=>r.kind==='date').length,1)
  const first=approved(p)
  assert.equal(first.checklist,'[ ] Design two A4 posters for our school open day')
  assert.match(first.brief,/print-ready PDFs/)
  assert.match(first.brief,/12 August 2027/)
  assert.match(first.questions,/principal.*QR code|QR code.*principal/i)
  assert.match(first.questions,/when.*decision/i)
  assert.doesNotMatch(first.questions,/when.*due/i)
  p.edit(q.id,{value:'2 A4 posters'})
  assert.doesNotMatch(p.preparePreview().text.checklist,/two A4|2 A4/)
  const next=approved(p)
  for(const v of [next.brief,next.checklist])assert.match(v,/Design 2 A4 posters/)
})
test('Finance: wording upgrades keep both quotes and make room for the format question',()=>{
  const t=requests[2],p=draft(t,mode),issue=row(p,'Access rules')
  const prompt='Should access be restricted to directors or open to all staff?'
  const other=approved(p)
  const batch=ask(p,proposal(t,'constraint','Access control contradiction',
    'Only directors can view it. All staff should be able to view it.',prompt))
  assert.equal(batch.choices[0].replaceId,issue.id)
  const before=p.rows
  batch.apply([0])
  assert.equal(p.rows.length,before.length)
  const changed=row(p,'Access rules')
  assert.equal(changed.question,prompt)
  assert.equal(changed.status,'Unclear')
  assert.deepEqual(changed.evidence,issue.evidence)
  assert.deepEqual(before.filter(r=>r.id!==issue.id),p.rows.filter(r=>r.id!==issue.id))
  const out=p.preparePreview().text
  assert.equal(out.checklist,other.checklist)
  assert.match(out.questions,/format/i)
  assert.match(out.questions,/due/i)
  assert.equal((out.questions.match(/access/ig)??[]).length,1)
  const quote='Only directors may view the report.'
  const sourceId=p.addReply(quote)
  p.previewChange({type:'link',sourceId,mappings:[{mode:'answer',fieldId:issue.id,quote,start:0}]}).apply()
  const view=approved(p)
  assert.ok(view.brief.includes(quote))
  const v=p.preparePreview()
  p.approvePreview(v.id)
  const impact=p.previewChange({type:'withdraw',sourceId})
  assert.equal(impact.impact.items.filter(i=>i.effect==='reopened').length,1)
  impact.apply()
  assert.throws(()=>p.copyText(v.id,'brief'))
  assert.deepEqual(before.filter(r=>r.id!==issue.id),p.rows.filter(r=>r.id!==issue.id))
  assert.deepEqual(p.preparePreview().text,out)
})
test('Audio: preserve words vs duration gets a question, not a second deadline',()=>{
  const p=draft(requests[3],mode)
  const out=approved(p)
  assert.equal(row(p,'Quantity').value,'three podcast episodes')
  assert.equal(out.checklist,'[ ] Edit three podcast episodes for our history series')
  assert.match(out.brief,/WAV/)
  assert.match(out.questions,/20 minutes/)
  assert.match(out.questions,/intro music/i)
  assert.doesNotMatch(out.questions,/when.*due/i)
  assert.equal(row(p,'Conditional request').status,'Unclear')
})
test('Operations: a mandatory collision rule is not optional work or an approval gate',()=>{
  const p=draft(requests[4],mode)
  const r=row(p,'Business rule')
  assert.equal(r.status,'Confirmed')
  assert.match(r.value,/coordinator must choose/)
  assert.match(scenarioFor(r).question,/while.*decid|while.*choos|pending/i)
  p.setAssumption(r.id,'First claim wins automatically')
  const out=approved(p)
  assert.doesNotMatch(JSON.stringify(out),/First claim wins/i)
  assert.match(out.questions,/coordinator.*shift/i)
  assert.match(out.questions,/swap shifts/i)
  assert.doesNotMatch(out.questions,/approval|iOS release/i)
  assert.match(out.brief,/Do not collect location data/)
  assert.equal(out.checklist,'[ ] Build a mobile app for our volunteer shifts')
})
test('Other domains preserve the difference between approvals and trigger rules',()=>{
  for(const text of ['If time permits, the team must add translations.','If the budget is approved, we must build a portal.',
    'If a customer asks, we might send a sample.','If approved, an editor must publish the guide.',
    'If possible, a reviewer must choose the cover.']){
    assert.ok(!draft(text).rows.some(r=>r.status==='Confirmed'),text)
  }
  assert.equal(row(draft('If a delivery fails, the system must notify the sender.'),'Business rule').status,'Confirmed')
  for(const counted of ['two A3 flyers','four training videos','3 B5 book covers','five documentary episodes']){
    const p=draft('Design '+counted+' for the fair.')
    assert.equal(row(p,'Quantity').value,counted)
    assert.equal(approved(p).checklist,'[ ] Design '+counted+' for the fair')
  }
  const order=draft('Prepare a report by Friday. Deliver a separate proposal by Monday.')
  approved(order)
  assert.equal(clientView(order.rows).checklist.length,2)
})

test('A reviewed count remains visible after rewording the deliverable',()=>{
  const p=draft(requests[1])
  const deliverable=row(p,'Deliverable')
  p.edit(deliverable.id,{value:'Print artwork for the open day'})
  assert.match(approved(p).checklist,/Print artwork.*two A4 posters/)
})
test('Repeated facts across classifications and incomplete trigger rules cannot be imported',()=>{
  for(const [i,kind,quote] of [
    [0,'deliverable','Show the menu'],[0,'date','before Diwali'],
    [1,'quantity','Design two A4 posters'],[1,'deliverable','Send print-ready PDFs'],
    [3,'quantity','three podcast episodes'],[3,'deliverable','Deliver WAV files by 18 June 2027'],
    [4,'constraint','Volunteers can swap shifts'],[4,'feature','a coordinator must choose'],
    [4,'feature','Launch on Android first'],[4,'feature','iOS can wait']
  ]){
    const p=draft(requests[i],mode)
    const batch=ask(p,proposal(requests[i],kind,'Repeat',quote))
    assert.equal(batch.choices[0].duplicate,true,quote)
    assert.throws(()=>batch.apply([0]),/INVALID_FIELD/)
  }
})
test('QR and audio alternatives are opt-in, stay pending and invalidate earlier previews',()=>{
  for(const [i,quote,q] of [[1,'Add a QR code only if the principal approves','When will the principal approve the QR code?'],
    [3,'Maybe add intro music later','Should we include intro music at launch?']]){
    const p=draft(requests[i],mode)
    approved(p)
    const v=p.preparePreview()
    p.approvePreview(v.id)
    const original=row(p,'Conditional request')
    const batch=ask(p,proposal(requests[i],'feature','Decision',quote,q),
      proposal(requests[i],'scope','Same decision',quote,'Should we include this?'))
    assert.equal(batch.choices[0].replaceId,original.id)
    assert.equal(batch.choices[1].duplicate,true)
    assert.deepEqual(row(p,'Conditional request'),original)
    batch.apply([0])
    assert.throws(()=>p.copyText(v.id,'brief'))
    const current=row(p,'Conditional request')
    assert.equal(current.question,q)
    assert.equal(current.status,'Unclear')
    assert.deepEqual(current.evidence,original.evidence)
    assert.ok(p.fromAI(original.id))
    assert.equal(p.preparePreview().text.checklist,v.text.checklist)
  }
})
test('An unrelated question must not overwrite a decision with the same source',()=>{
  const p=draft(requests[2],mode)
  const batch=ask(p,proposal(requests[2],'constraint','Logging','Only directors can view it.','How long should we store logs?'))
  assert.equal(batch.choices[0].replaceId,undefined)
  batch.apply([0])
  assert.ok(row(p,'Logging'))
  assert.match(row(p,'Access rules').question,/directors/)
})
test('An optional wording change retains approval timing independently of the print deadline',()=>{
  const t=requests[1], p=draft(t,mode)
  const q='Has the principal approved the inclusion of a QR code?'
  const batch=ask(p,proposal(t,'feature','QR code','Add a QR code only if the principal approves',q))
  const choice=batch.choices[0]
  assert.equal(choice.localFollowup,true)
  assert.ok(choice.field.question.startsWith(q))
  assert.match(choice.field.question,/pending.*when/)
  batch.apply([0])
  const out=approved(p)
  assert.equal(out.questions,'1. '+choice.field.question)
  assert.match(out.brief,/12 August 2027/)
  assert.doesNotMatch(out.checklist,/QR/)
})
