import test from 'node:test'
import assert from 'node:assert/strict'
import {draft} from '../dist/index.js'
import {requestSuggestions,reviewSuggestions} from '../dist/ai.js'
import {cases} from '../evaluation/phase11-1.mjs'

const mode={mode:'Public',device:'personal'}
const finding=(quote,kind='date',label='Delivery date',start=0)=>({
  label,kind,priority:80,flagged:false,question:'',value:quote,links:[{id:'request',start,quote}]
})
const mapping=({quote,start,target,kind,label})=>target?{mode:'answer',fieldId:target,quote,start}:
  {mode:'create',kind,label,parent:null,quote,start}
const preview=(p,id,list)=>p.previewChange({type:'link',sourceId:id,mappings:list.map(mapping)})
const approve=p=>p.rows.filter(r=>r.status==='Confirmed'&&!r.reviewed).forEach(r=>p.approve(r.id,r.revision))

for(const [i,[name,text,reply]] of cases.entries()){
  test('Phase 11.1 · '+name+' · evidence, staging, approval and withdrawal',()=>{
    const p=draft(text,mode)
    const rows=p.rows
    const all=rows.map(r=>r.value||r.question).join(' / ')
    if(i===0){
      assert.match(all,/three coffee blends/)
      assert.doesNotMatch(all,/tolerances|count towards|would count as|When should we deliver/)
      assert.ok(rows.some(r=>r.kind==='date'&&r.parent&&r.value.includes('working days')))
    }
    if(i===1)assert.equal(rows.filter(r=>r.label==='Business rule').length,2)
    if(i===2){
      assert.match(all,/14 orchard blocks/)
      assert.doesNotMatch(all,/Who should be able|Who will provide/)
      assert.equal(rows.find(r=>r.label==='Deferred scope').kind,'scope')
    }
    if(i===3){
      assert.equal(rows.find(r=>r.kind==='quantity').value,'six 30-second radio spots')
      assert.ok(rows.some(r=>r.kind==='constraint'&&r.parent&&r.value.includes('WAV')))
      assert.ok(rows.some(r=>r.label==='Conditional request'&&r.status==='Unclear'))
    }
    if(i===4){
      const task=rows.find(r=>r.value.startsWith('Prepare'))
      assert.ok(rows.some(r=>r.kind==='date'&&r.parent===task.id&&r.value.includes('5 August')))
      assert.ok(rows.some(r=>r.label==='Business rule'&&r.value.includes('meter')))
      assert.doesNotMatch(all,/Which file format|When should we deliver the water/)
    }
    approve(p)
    const id=p.addReply(reply)
    const old=p.preparePreview(true)
    const before=p.rows
    const check=p.prepareReplyReview(id)
    assert.equal(check.local.length,2)
    assert.equal(check.local.filter(m=>m.target).length,[0,2,1,2,1][i])
    assert.ok(check.local.every(m=>m.checked))
    const plan=preview(p,id,check.local)
    assert.deepEqual(p.rows,before)
    plan.approveLinks()
    assert.throws(()=>p.approvePreview(old.id),/STALE_PREVIEW/)
    assert.equal(p.rows.filter(r=>r.reviewed&&r.evidence.some(e=>e.id===id)).length,2)
    const next=p.preparePreview(true)
    assert.deepEqual(next.problems,[])
    assert.throws(()=>p.copyText(next.id,'brief'),/APPROVAL_REQUIRED/)
    p.approvePreview(next.id,true)
    const copy=p.copyText(next.id,'brief')
    for(const m of check.local)assert.ok(copy.includes(m.quote))
    if(i===2)assert.doesNotMatch(p.copyText(next.id,'checklist'),/SMS/)
    p.withdrawReply(id)
    assert.ok(p.rows.every(r=>!r.evidence.some(e=>e.id===id)))
    assert.ok(p.rows.find(r=>r.id===rows[0].id).reviewed)
  })
}

test('Reply call sends only masked text once and preserves exact original offsets',async()=>{
  const p=draft('Design a booklet. Private original.',mode)
  const quote='Deliver by 13 April 2027.'
  const id=p.addReply('Contact proof@example.invalid. '+quote)
  const review=p.prepareReplyReview(id)
  assert.throws(()=>review.authorize(false),/APPROVAL_REQUIRED/)
  const payload=review.authorize(true)
  assert.deepEqual(payload,{id:'reply',text:'Contact [EMAIL]. '+quote})
  assert.throws(()=>review.authorize(true),/STALE_PREVIEW/)
  const response=await requestSuggestions(payload,new AbortController().signal,async(path,opts)=>{
    assert.equal(path,'/api/reply-links')
    assert.deepEqual(JSON.parse(opts.body),payload)
    return Response.json({suggestions:[finding(quote,'date','Delivery date',payload.text.indexOf(quote))]})
  })
  const matches=review.receive(response)
  assert.equal(matches[0].origin,'Gemini')
  preview(p,id,matches).approveLinks()
  assert.ok(p.rows.some(r=>r.reviewed&&r.evidence.some(e=>e.id===id&&e.quote===quote)))
  assert.throws(()=>review.receive(response),/STALE_PREVIEW/)
})

test('Confidential and shared mode never allow AI. No stale approvals or invented links',()=>{
  for(const privacy of [{mode:'Confidential',device:'personal'},{mode:'Public',device:'shared'}]){
    const p=draft('Prepare a report.',privacy)
    const check=p.prepareReplyReview(p.addReply('Deliver by 14 May 2027.'))
    assert.throws(()=>check.authorize(true),/INVALID_POLICY/)
    assert.ok(check.local.length)
  }
  const p=draft('Prepare a report.',mode)
  const id=p.addReply('Deliver by 14 May 2027.')
  const check=p.prepareReplyReview(id)
  check.authorize(true)
  assert.throws(()=>check.receive({suggestions:[finding('invented date')]}))
  const plan=preview(p,id,check.local)
  const pending=p.prepareReplyReview(id)
  pending.authorize(true)
  p.addReply('Add a chart.')
  assert.throws(()=>plan.approveLinks(),/STALE_REVIEW/)
  assert.throws(()=>pending.receive({suggestions:[]}),/STALE_PREVIEW/)
})
test('Competing dates, exclusions, tentative and deferred answers stay out of bulk approval',()=>{
  const p=draft('Prepare a report. No charts.',mode)
  const id=p.addReply('Deliver by 10 May 2027. Deliver by 12 May 2027. Maybe add a map. SMS can wait until phase two. Add charts.')
  const matches=p.prepareReplyReview(id).local
  assert.equal(matches.length,3)
  assert.ok(matches.every(m=>!m.checked))
})
test('Reviewed AI alternatives retain their target and plain wording. Do not repeat supplied answers',()=>{
  function suggest(index,phrase,q){
    const p=draft(cases[index][1],mode)
    const s=p.sources[0]
    const f={...finding(phrase,'constraint','Clarification',s.text.indexOf(phrase)),question:q,flagged:!!phrase,value:''}
    if(!phrase)f.links=[]
    return reviewSuggestions(s,p.rows,{suggestions:[f]})[0]
  }
  assert.ok(suggest(1,'quick','How many seconds should notifications take?').replaceId)
  assert.doesNotMatch(suggest(3,'warm sound','What sonic characteristics define a warm sound?').field.question,/sonic/)
  assert.equal(suggest(2,'','Who will supply the sample files?').duplicate,true)
  assert.equal(suggest(4,'','What file format should the report use?').duplicate,true)
})
test('A changed agreed deadline targets the same record but requires explicit selection',()=>{
  const p=draft('Prepare a report by 7 July 2027.',mode)
  approve(p)
  const before=p.rows.find(r=>r.kind==='date')
  const id=p.addReply('Deliver by 8 July 2027.')
  const matches=p.prepareReplyReview(id).local
  assert.equal(matches[0].target,before.id)
  assert.equal(matches[0].checked,false)
  assert.equal(p.rows.find(r=>r.id===before.id).value,before.value)
  preview(p,id,matches).approveLinks()
  assert.match(p.rows.find(r=>r.id===before.id).value,/8 July/)
  assert.deepEqual(p.prepareReplyReview(p.addReply('Yes.')).local,[])
})
test('Live phrasing variants and split positive and negative statements',()=>{
  const p=draft(cases[4][1],mode)
  const source=p.sources[0]
  for(const text of ['Exclude vacant flats from the average but include their usage in the total.',
    'Send the committee a building total without flat numbers.']){
    const suggestion=finding(text,'feature','Reporting',source.text.indexOf(text))
    assert.equal(reviewSuggestions(source,p.rows,{suggestions:[suggestion]})[0].duplicate,true)
  }
  const radio=draft(cases[3][1],mode)
  const suggestion={...finding('warm sound','acceptance','Tone',radio.sources[0].text.indexOf('warm sound')),
    flagged:true,value:'',question:'What specific audio characteristics define a warm sound for this production?'}
  const [choice]=reviewSuggestions(radio.sources[0],radio.rows,{suggestions:[suggestion]})
  assert.ok(choice.replaceId)
  assert.doesNotMatch(choice.field.question,/characteristics/)
})
test('A future item recast as work blocks copy',()=>{
  const p=draft('Build a website. SMS can wait until phase two.',mode)
  p.edit(p.rows.find(r=>r.label==='Deferred scope').id,{kind:'deliverable',label:'Deliverable',value:'Add SMS'})
  approve(p)
  const v=p.preparePreview()
  assert.match(v.problems.join(' '),/future phase/)
  assert.throws(()=>p.approvePreview(v.id),/APPROVAL_REQUIRED/)
})
