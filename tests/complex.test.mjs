import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {draft} from '../dist/index.js'
import {scenarioFor} from '../dist/clarify.js'
import {complexRequests} from '../evaluation/complex-requests.mjs'

const mode={mode:'Internal',device:'personal'}
const byLabel=(p,name)=>p.rows.find(r=>r.label===name)
function preview(p){
  for(const r of p.rows){
    for(const e of r.evidence){
      assert.equal(p.sources.find(s=>s.id===e.id).text.slice(e.start,e.end),e.quote)
    }
    if(r.status==='Confirmed')p.approve(r.id,r.revision)
  }
  const s=p.preparePreview()
  p.approvePreview(s.id)
  for(const k of ['brief','checklist','questions']){
    if(k!=='questions'&&!s.text.checklist)assert.throws(()=>p.copyText(s.id,k),/APPROVAL_REQUIRED/)
    else assert.equal(p.copyText(s.id,k),s.text[k])
  }
  return s
}
function ai(p,quote,kind='deliverable'){
  const c=p.prepareAIReview()
  const payload=c.authorize(true)
  return c.receive({suggestions:[{kind,label:'Output',value:quote,priority:70,flagged:false,question:'',
    links:[{id:'request',quote,start:payload.text.indexOf(quote)}]}]})
}

test('Use the five original fictional requests without simplifying any of them',()=>{
  const report=readFileSync(new URL('../docs/unfamiliar-customer-review.md',import.meta.url),'utf8')
  assert.deepEqual(complexRequests,report.split(/\r?\n/).filter(s=>s.startsWith('> ')).map(s=>s.slice(2)))
  assert.equal(complexRequests.length,5)
})
test('Fleet dashboard separates rules, exclusions, pilot, handoff and performance',()=>{
  const p=draft(complexRequests[0]),{text:v}=preview(p)
  assert.equal(v.checklist,'[ ] A dashboard for our refrigerated vans')
  for(const re of [/single warm/i,/two consecutive.*above 8 C.*five minutes/,/sensor goes quiet.*unknown/,/never 'safe'/,/Drivers.*own van/,/vendor.*4 March/,/Pune by 18 March/,/SMS can wait/])assert.match(v.brief,re)
  assert.match(v.questions,/delay in seconds.*\n.*reset.*\n.*alert/i)
  assert.match(scenarioFor(byLabel(p,'Update latency')).question,/delay/)
  assert.doesNotMatch(v.brief,/Make it near real time/)
})
test('Sample approval does not overwrite final turnaround or owner handoff',()=>{
  const p=draft(complexRequests[1]),{text:v}=preview(p)
  assert.deepEqual(p.rows.filter(r=>r.kind==='quantity').map(r=>r.value),['two linen shirts','one size M sample'])
  assert.match(v.checklist,/two linen shirts in each of S, M and L.*\n.*one size M sample.*\n.*Quote embroidery separately/)
  assert.match(v.brief,/collar only/)
  assert.match(v.brief,/navy fabric/)
  assert.match(v.brief,/courier the buttons by 6 April/)
  assert.match(v.brief,/sample for approval.*10 April/)
  assert.match(v.brief,/shirts.*within five working days of sign-off/)
  assert.match(v.brief,/Exclusions.*\n.*Don't embroider/)
  assert.match(v.questions,/additional piece.*\n.*tolerances.*\n.*sign off/i)
  assert.doesNotMatch(v.questions,/when.*due/i)
})
test('Distinct public and restricted outputs keep exact audience, precision, date and release gate',()=>{
  const p=draft(complexRequests[2]),{text:v}=preview(p)
  assert.equal(v.checklist.split('\n').length,2)
  assert.match(v.checklist,/public trail map.*\n.*ranger-only GeoJSON/)
  assert.match(v.brief,/nearest kilometre/)
  assert.match(v.brief,/Rangers need the original coordinates/)
  assert.match(v.brief,/No nest photos in either/)
  assert.match(v.brief,/survey points on 2 July/)
  assert.match(v.brief,/GeoJSON file.*5 July/)
  assert.match(v.brief,/public trail map.*only after our ecologist signs off/)
  assert.match(v.brief,/colours, nothing else/)
  assert.match(v.questions,/restricted.*\n.*format.*\n.*map/i)
  p.cancel(p.rows.find(r=>r.kind==='deliverable'&&r.value.includes('GeoJSON')).id)
  assert.doesNotMatch(p.preparePreview().text.brief,/5 July/)
})
test('Booking preserves the timed hold, companion rule and exclusion, plus the existing system',()=>{
  const p=draft(complexRequests[3]),{text:v}=preview(p)
  assert.match(v.brief,/ten minutes/)
  assert.match(v.brief,/wheelchair users until 30 minutes before curtain/)
  assert.match(v.brief,/release any unsold accessible seats to everyone/)
  assert.match(v.brief.split('Exclusions')[0],/companion seat must be bookable/)
  assert.match(v.brief.split('Exclusions')[1],/never by itself.*\n.*No payments/i)
  assert.match(v.brief,/already have a ticketing system/)
  assert.equal(v.checklist,'[ ] Build a seat reservation page for our theatre')
  assert.match(v.questions,/last seat.*\n.*active.*\n.*existing system/i)
  assert.match(scenarioFor(byLabel(p,'Simultaneous requests')).question,/last seat/)
})
test('Migration exports two concrete tasks and keeps cutoff, tie-breaker, contact boundary and downtime separate',()=>{
  const p=draft(complexRequests[4]),{text:v}=preview(p)
  assert.equal(v.checklist,'[ ] Move our reservations from two old systems into one booking calendar\n[ ] List cancelled bookings in a separate CSV')
  assert.match(v.brief,/check out on or after 1 September 2027, even if check-in is in August/)
  assert.match(v.brief,/night manager.*28 August/)
  assert.equal(byLabel(p,'Delivery date').status,'Missing')
  assert.match(v.brief,/appears twice, keep the latest change/)
  assert.match(v.brief,/Exclusions[\s\S]*not the newest file[\s\S]*Leave cancelled bookings out[\s\S]*No guest phone numbers/)
  assert.doesNotMatch(v.brief,/zero downtime/i)
  assert.match(v.questions,/duplicates.*\n.*downtime.*\n.*after the export/i)
  assert.doesNotMatch(v.questions,/what exactly|approval/i)
})
test('A fresh full quote can correct an unknown clause only by opt-in and needs fresh approval',()=>{
  const p=draft('Bind the museum catalogues.',mode),row=byLabel(p,'Scope to review')
  p.setAssumption(row.id,'Private ink selection')
  const old=p.preparePreview()
  const b=ai(p,'Bind the museum catalogues')
  assert.equal(b.choices[0].previousKind,'scope')
  assert.equal(b.choices[0].replaceId,row.id)
  assert.equal(p.rows.find(r=>r.id===row.id).status,'Unclear')
  b.apply([0])
  assert.throws(()=>p.approvePreview(old.id),/STALE_PREVIEW/)
  const changed=p.rows.find(r=>r.id===row.id)
  assert.deepEqual(changed.evidence,row.evidence)
  assert.equal(p.assumption(row.id),'Private ink selection')
  assert.ok(p.fromAI(row.id)&&!changed.reviewed)
  assert.equal(p.preparePreview().text.checklist,'')
  const done=preview(p)
  assert.doesNotMatch(done.text.questions,/what exactly/i)
  assert.equal(done.text.checklist,'[ ] Bind the museum catalogues')
  p.cancel(row.id)
  assert.match(p.preparePreview().text.questions,/what exactly/i)
})
test('Type correction for a standalone artifact preserves identity and never rewrites existing approved decisions',()=>{
  const text='List discrepancies in a separate spreadsheet.'
  const p=draft(text,mode)
  const before=byLabel(p,'Feature')
  const b=ai(p,text)
  assert.equal(b.choices[0].previousKind,'feature')
  b.apply([0])
  assert.equal(p.rows.find(r=>r.id===before.id).kind,'deliverable')
  assert.equal(p.rows.filter(r=>r.status==='Confirmed').length,1)
  assert.equal(p.preparePreview().text.checklist,'')
  const other=draft(text,mode)
  preview(other)
  assert.ok(ai(other,text).choices[0].duplicate)
})
test('Narrow quotes cannot evade a conditional, assignment, reference or exclusion',()=>{
  for(const [t,q] of [['If authorised, bind a catalogue.','bind a catalogue'],
    ['No design files.','design files'],['Example: Bind the report.','Bind the report'],
    ['We will courier the fabric by Sunday.','the fabric'],['When the counter drops, show a warning, never success.','show a warning']]){
    const item=ai(draft(t,mode),q).choices[0]
    assert.ok(item.duplicate||item.status==='Unclear',t)
    assert.equal(item.previousKind,undefined)
  }
})
test('A manual correction suppresses just the automatic prompt and preserves user questions',()=>{
  const text='Bind the catalogues.'
  const p=draft(text)
  p.add({label:'License',kind:'constraint',question:'Who owns the artwork?',links:[],value:''})
  p.add({kind:'deliverable',label:'Bookbinding',value:text,links:[{id:'request',start:0,quote:text}]})
  const v=preview(p)
  assert.doesNotMatch(v.text.questions,/what exactly should we deliver/i)
  assert.match(v.text.questions,/owns the artwork/i)
})
test('Simple exclusion warnings do not automatically accept replies or allow contradictory approved copy',()=>{
  const p=draft('Build a web store. No online payments.')
  const before=preview(p)
  const quote='Customers must pay online before the order is confirmed.'
  const sourceId=p.addReply(quote)
  assert.ok(p.warnings.pending)
  assert.equal(p.preparePreview().text.brief,before.text.brief)
  const mapping={mode:'create',kind:'feature',parent:null,label:'Checkout',start:0,quote}
  p.previewChange({type:'link',sourceId,mappings:[mapping]}).apply()
  assert.equal(p.warnings.ids.length,2)
  const r=byLabel(p,'Checkout')
  p.approve(r.id,r.revision)
  const v=p.preparePreview(true)
  assert.ok(v.conflicting&&v.blocked)
  assert.throws(()=>p.approvePreview(v.id,true),/APPROVAL_REQUIRED/)
  p.withdrawReply(sourceId)
  assert.ok(!p.warnings.pending&&!p.preparePreview().blocked)
})
test('Unfamiliar variants retain task-specific dates, quantities and separate exception outputs',()=>{
  const p=draft('Transfer loans from four portals to a ledger. Keep expired loans out of the ledger but export them to a separate XLSX file. Our team will courier the forms by 22 June 2028.')
  const {text:v}=preview(p)
  assert.match(v.checklist,/four portals.*\n.*Export expired loans to a separate XLSX file/)
  assert.match(v.brief,/forms by 22 June/)
  assert.equal(byLabel(p,'Delivery date').status,'Missing')
  const other=draft('Create a district guide and a separate staff-only archive. The archive is due by Friday. Release the guide only after the editor signs off.')
  assert.match(preview(other).text.brief,/staff-only archive.*Friday/)
  assert.equal(byLabel(other,'Release condition').parent,other.rows.find(r=>r.value.includes('district guide')).id)
})
test('A hypothetical case and an event-driven obligation have distinct statuses',()=>{
  for(const s of ['If we have time, send a newsletter.','If convenient, send a summary.','When the budget is approved, release the manual.','If time allows, send a notice.','If funded, we might add a report.','If possible, show a map.','If the manager approves, alert the team.'])
    assert.ok(!draft(s).rows.some(r=>r.status==='Confirmed'),s)
  const p=draft('When a shipment fails, alert the supervisor, never the recipient.')
  assert.match(byLabel(p,'Business rule').value,/alert the supervisor/)
  assert.match(byLabel(p,'Exclusion').value,/never the recipient/)
})

function proposal(quote,question,kind='constraint'){
  return {label:'Review point',kind,question,priority:50,flagged:!!quote,value:'',
    links:quote?[{id:'request',start:0,quote}]:[]}
}
function reviewQuestions(text,...suggestions){
  const p=draft(text,mode)
  const request=p.prepareAIReview()
  request.authorize(true)
  const batch=request.receive({suggestions})
  return {p,batch}
}
test('Rephrasing a latency question preserves evidence and priority without creating a second open decision',()=>{
  const text='Make it near real time.'
  const q='What is the maximum latency in seconds?'
  const {p,batch}=reviewQuestions(text,proposal(text,q),proposal(text,'How much latency can we tolerate?'))
  const old=byLabel(p,'Update latency')
  assert.equal(batch.choices[0].replaceId,old.id)
  assert.equal(batch.choices[1].duplicate,true)
  batch.apply([0])
  const changed=byLabel(p,'Update latency')
  assert.equal(changed.question,q)
  assert.equal(changed.priority,old.priority)
  assert.deepEqual(changed.evidence,old.evidence)
  assert.equal(p.rows.filter(r=>r.status==='Unclear').length,1)
})
test('A suggested integration question cannot assume the client wants an API',()=>{
  const q=proposal('','Which API must we integrate with?')
  const {batch}=reviewQuestions('Build a page. We already have a booking system.',q)
  assert.ok(batch.choices[0].duplicate)
  assert.match(batch.choices[0].caution,/not been agreed/)
  const {batch:other}=reviewQuestions('Create a portal.',q)
  assert.match(other.choices[0].field.question,/independently/)
  const {batch:required}=reviewQuestions('Create a portal. Integrate with our API.',q)
  assert.equal(required.choices[0].field.question,q.question)
})
test('Date changes reopen the relevant prompt, never a supplied input or an unrelated output',()=>{
  const p=draft('Design a banner. The client will send artwork on Monday.')
  assert.equal(byLabel(p,'Delivery date').status,'Missing')
  const quote='Delivery by Wednesday.'
  const sourceId=p.addReply(quote)
  p.previewChange({type:'link',sourceId,mappings:[{mode:'create',kind:'date',label:'Due date',parent:null,quote,start:0}]}).apply()
  assert.doesNotMatch(preview(p).text.questions,/first delivery due/i)
  p.withdrawReply(sourceId)
  assert.match(preview(p).text.questions,/first delivery due/i)
})

test('Separately supplied exception files retain their subject for other verbs and a dated migration',()=>{
  const p=draft('Merge 3 old directories into one address book by Monday. Exclude private records from the book but include them in a separate file.')
  const v=preview(p)
  assert.equal(v.text.checklist,'[ ] Merge 3 old directories into one address book\n[ ] Include private records in a separate file')
  assert.match(v.text.brief,/address book.*by Monday/)
  assert.match(v.text.brief,/Exclusions\nExclusion: Exclude private records from the book/)
  assert.ok(!p.rows.some(r=>r.kind==='quantity'))
})
