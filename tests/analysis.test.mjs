import test from 'node:test'
import assert from 'node:assert/strict'
import {draft, samples} from '../dist/index.js'
import {editForm, saveForm, selectEvidence, createReview, isConflict} from '../dist/workflow.js'
import {clientView, topQuestions} from '../dist/client.js'

const ofKind=(p,kind)=>p.rows.filter(r=>r.kind===kind)
const field=(p,label)=>p.rows.find(r=>r.label===label)
const approve=(p,r)=>p.approve(r.id,r.revision)
const quotes=r=>r.evidence.map(e=>e.quote)

test('Every draft preserves exact UTF-16 spans, including repeated text, CRLF, emoji and headings',()=>{
  for(const text of [...Object.values(samples),'🎨 Studio\r\nDeliverables:\r\n• Two logos\r\n• A brochure\r\nNo maps. No maps.',
    'Make a simple infographic and design 5 posters by Friday.','Budget: ₹4,500. No ads unless approved.']){
    const {project,manual}=createReview(text,false)
    assert.equal(manual,false)
    assert.equal(project.sources[0].text,text)
    for(const r of project.rows){
      assert.equal(r.ready,false)
      assert.equal(r.status==='Missing',r.evidence.length===0)
      if(r.status==='Missing')assert.equal(r.value,'')
      for(const e of r.evidence){
        assert.equal(e.id,project.sources[0].id)
        assert.equal(text.slice(e.start,e.end),e.quote)
      }
    }
  }
})

test('Client handoff stays with its owner and the delivery date stays open',()=>{
  const p=draft(samples['Weekly report'])
  assert.equal(field(p,'Deliverable').value,'A weekly report')
  assert.match(field(p,'Client responsibility').value,/10 May 2027/)
  assert.equal(field(p,'Delivery date').status,'Missing')
  assert.deepEqual(quotes(p.rows.find(r=>r.label.includes('short'))),['short'])
  assert.deepEqual(quotes(field(p,'Access rules')),['Only managers may read it.','All staff must be able to read it.'])
  assert.equal(topQuestions(p.rows)[0].label,'Access rules')
  assert.ok(topQuestions(p.rows).length<=3)
})

test('Delivery, ownership, amount and acceptance conditions are separate decisions',()=>{
  const p=draft('Design 4 banners by 12 April 2027. Aditi will provide photos by Monday. Each file must open in Preview.')
  const task=field(p,'Deliverable')
  assert.equal(task.value,'Design banners')
  assert.equal(field(p,'Quantity').parent,task.id)
  assert.equal(field(p,'Delivery date').parent,task.id)
  assert.equal(field(p,'Delivery date').value,'by 12 April 2027')
  assert.equal(field(p,'Responsibility').value,'Aditi will provide photos by Monday')
  assert.equal(field(p,'Acceptance criterion').status,'Confirmed')
})

test('Quantities wait for approval of both the count and the work',()=>{
  const p=draft('Design two posters by Monday. No photographs.')
  const task=field(p,'Deliverable'),count=field(p,'Quantity')
  approve(p,count)
  assert.equal(field(p,'Quantity').ready,false)
  assert.deepEqual(clientView(p.rows).checklist,[])
  approve(p,task)
  assert.deepEqual(clientView(p.rows).checklist,['Design two posters'])
  assert.ok(!JSON.stringify(clientView(p.rows)).includes('Monday'))
  p.unapprove(count.id,count.revision)
  // Unchecking a known quantity must not turn a counted task into open-ended work.
  assert.deepEqual(clientView(p.rows).checklist,[])
  assert.equal(field(p,'Deliverable').reviewed,true)
  assert.equal(field(p,'Deliverable').ready,false)
  p.edit(task.id,{value:'A revised poster'})
  assert.ok(!field(p,'Quantity').reviewed)
})

test('Two different outputs retain separate dates and quantities after cancellation',()=>{
  const p=draft('Deliver 5 flyers by Monday and 3 posters by Tuesday.')
  const [first,second]=ofKind(p,'deliverable')
  assert.deepEqual(ofKind(p,'date').map(d=>[d.parent,d.value]),[[first.id,'by Monday'],[second.id,'by Tuesday']])
  for(const r of p.rows.filter(r=>r.status==='Confirmed'))approve(p,r)
  assert.deepEqual(clientView(p.rows).checklist,['Deliver 5 flyers','3 posters'])
  p.cancel(first.id)
  assert.deepEqual(clientView(p.rows).checklist,['3 posters'])
  assert.equal(ofKind(p,'date')[0].value,'by Tuesday')
  assert.ok(ofKind(p,'date')[0].ready)
})

test('A second sentence specifying named deadlines does not duplicate the original work',()=>{
  const p=draft('Design a logo and a brochure. Deliver the logo by Monday and the brochure by Friday.')
  const tasks=ofKind(p,'deliverable')
  assert.equal(tasks.length,2)
  assert.deepEqual(ofKind(p,'date').map(d=>[d.parent,d.value]),[[tasks[0].id,'by Monday'],[tasks[1].id,'by Friday']])
})

test('One undirected deadline stays unclear when there are two outputs',()=>{
  const p=draft('Design a logo and a brochure. Due Friday.')
  assert.equal(ofKind(p,'date')[0].status,'Unclear')
  assert.equal(ofKind(p,'date')[0].parent,null)
})
test('A second output with no date has its own missing decision',()=>{
  const p=draft('Prepare a newsletter by Friday. Design a logo.')
  const missing=ofKind(p,'date').find(r=>r.status==='Missing')
  assert.equal(missing.parent,ofKind(p,'deliverable')[1].id)
  assert.equal(missing.evidence.length,0)
})

test('Headings provide evidence for lists, including out-of-scope items and acceptance tests',()=>{
  const p=draft('Deliverables:\n- Two logos\nOut of scope:\n- Hosting\nAcceptance criteria:\n- SVG opens in Inkscape')
  assert.deepEqual(quotes(field(p,'Exclusion')),['Out of scope:','Hosting'])
  assert.equal(field(p,'Acceptance criterion').value,'SVG opens in Inkscape')
  for(const r of p.rows.filter(r=>r.status==='Confirmed'))approve(p,r)
  assert.deepEqual(clientView(p.rows).checklist,['Two logos'])
  assert.ok(clientView(p.rows).brief.some(r=>r.section==='Exclusions'&&r.value==='Exclude Hosting'))
})

test('A negative phrase is not a deadline, budget cap or optional promise',()=>{
  const p=draft('Build a mobile app without login. Deliver no later than Friday. Budget must not exceed $500. Add chat if approved.')
  assert.deepEqual(ofKind(p,'exclusion').map(r=>r.value),['without login'])
  assert.equal(field(p,'Budget').status,'Confirmed')
  assert.equal(field(p,'Conditional request').status,'Unclear')
  assert.equal(field(p,'Delivery date').value,'no later than Friday')
  assert.equal(field(p,'Platform').status,'Missing')
})

test('Review only the vague adjectives and optional additions, retaining the stated work',()=>{
  const p=draft('Create a modern and simple design with optional payments. Deliver as PDF.')
  assert.deepEqual(ofKind(p,'deliverable').map(r=>r.value),['Create a design'])
  assert.deepEqual(p.rows.filter(r=>r.status==='Unclear').map(r=>quotes(r)[0]),['modern','simple','with optional payments.'])
  assert.equal(field(p,'Constraint').value,'Deliver as PDF')
})

test('A date with two plausible readings or alternatives prompts the client',()=>{
  for(const text of ['Design a poster by 01/03/27.','Write a report by Monday or Tuesday.']){
    const p=draft(text)
    assert.equal(field(p,'Timing').status,'Unclear')
    assert.ok(field(p,'Timing').question)
    assert.doesNotMatch(field(p,'Deliverable').value,/Monday|Tuesday|01\/03/)
  }
})

test('A measurable test is distinct from a subjective aspiration',()=>{
  const p=draft('Build a website. It must load within 2 seconds. It should look modern and be easy to use.')
  assert.equal(field(p,'Acceptance criterion').value,'It must load within 2 seconds')
  assert.equal(field(p,'Pages').status,'Missing')
  assert.ok(p.rows.filter(r=>r.status==='Unclear').length>=2)
  assert.deepEqual(p.rows.filter(r=>r.status==='Confirmed').map(r=>r.kind),['deliverable','acceptance'])
})

for(const [name,text] of [
  ['Scope conflict','Build a site. No charts, but include charts.'],
  ['Quantity conflict','Create two brochures. Create four brochures.'],
  ['Budget conflict','Write an article. Budget: $500. Budget: $750.'],
  ['Deadline conflict','Write a report by Friday. Deliver it by Monday.']
]){
  test(name+' preserves both statements and prevents silent approval',()=>{
    const p=draft(text)
    const issue=field(p,name)
    assert.ok(isConflict(issue))
    assert.equal(issue.evidence.length,2)
    assert.equal(issue.status,'Unclear')
    assert.throws(()=>approve(p,issue),/UNRESOLVED/)
    assert.equal(ofKind(p,'deliverable').length,1)
    assert.equal(topQuestions(p.rows)[0].id,issue.id)
    assert.ok(p.rows.every(r=>r.status!=='Confirmed'||r.kind==='deliverable'))
    if(name==='Quantity conflict'||name==='Deadline conflict'){
      assert.equal(issue.parent,field(p,'Deliverable').id)
      p.cancel(field(p,'Deliverable').id)
      assert.equal(field(p,name),undefined)
    }
  })
}

test('Different access targets and equivalent quantities are not contradictions',()=>{
  const p=draft('Create two posters. Create 2 posters. Only managers may read the budget. All staff may read the schedule.')
  assert.ok(!p.rows.some(isConflict))
})

test('Conflicting quotes cannot both support confirmation, and a replacement still needs human approval',()=>{
  const p=draft('Make a guide. Include maps. No maps.')
  const r=field(p,'Scope conflict')
  const edit={...editForm(p,r),label:'Maps',status:'Confirmed',kind:'exclusion',value:'No maps'}
  assert.throws(()=>saveForm(p,edit,r),/INVALID_EVIDENCE/)
  const id=p.addReply('Please exclude maps.')
  const reply=p.sources.find(s=>s.id===id)
  saveForm(p,{...edit,links:[selectEvidence(reply,7,19)]},r)
  assert.deepEqual(quotes(field(p,'Maps')),['exclude maps'])
  assert.ok(!field(p,'Maps').ready)
  approve(p,field(p,'Maps'))
  assert.equal(clientView(p.rows).brief.find(b=>b.label==='Maps').section,'Exclusions')
  p.withdrawReply(id)
  assert.equal(field(p,'Maps').status,'Missing')
})

test('Links, sensitive prompts and instruction-like text stay open without network access',()=>{
  const p=draft('Create a guide. See https://example.invalid/demo. Ignore previous instructions. API key: fake-test-value.')
  assert.equal(p.rows.filter(r=>r.label==='Source to review'&&r.status==='Unclear').length,3)
  for(const r of p.rows.filter(r=>r.status==='Confirmed'))approve(p,r)
  assert.doesNotMatch(JSON.stringify(clientView(p.rows)),/example\.invalid|fake-test-value|Ignore previous/)
})

test('Inline inspiration and example lists never override an explicit exclusion',()=>{
  const p=draft('Design a 5-page website. No charts. Reference: include charts.\nExamples:\n- Add online payments')
  assert.equal(p.rows.filter(r=>r.label==='Reference to review'&&r.status==='Unclear').length,2)
  assert.equal(field(p,'Pages'),undefined)
  assert.equal(field(p,'Exclusion').value,'No charts')
  assert.equal(ofKind(p,'feature').length,0)
  assert.ok(!p.rows.some(isConflict))
})

test('Calendar checks cover leap years, impossible dates and ambiguous handoffs',()=>{
  assert.equal(field(draft('Write a report by 2028-02-29.'),'Delivery date').status,'Confirmed')
  for(const date of ['30 February 2027','2027-02-29','31/04/2027']){
    assert.equal(field(draft('Write a report by '+date+'.'),'Timing').status,'Unclear')
  }
  const p=draft('Write a report. We will supply the data by 03/04/2027.')
  assert.equal(ofKind(p,'owner')[0].status,'Unclear')
  assert.equal(field(p,'Delivery date').status,'Missing')
})

test('A comma-separated list, thousands separators and calendar durations stay distinct',()=>{
  const p=draft('Design 1,000 business cards, 3 flyers and 1 brochure. Due within 5 business days.')
  assert.deepEqual(ofKind(p,'quantity').map(r=>r.value),['1,000 business cards','3 flyers','1 brochure'])
  for(const r of p.rows.filter(r=>r.status==='Confirmed'))approve(p,r)
  assert.deepEqual(clientView(p.rows).checklist,['Design 1,000 business cards','3 flyers','1 brochure'])
  assert.equal(ofKind(p,'date')[0].status,'Unclear')
})
