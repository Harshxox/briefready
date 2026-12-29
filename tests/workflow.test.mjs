import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createReview,copyReviewed,editForm,saveForm,selectEvidence } from '../dist/workflow.js'
import { topQuestions } from '../dist/client.js'
import { draft,samples } from '../dist/index.js'

function accept(p) {
  for (const r of p.rows) if(r.status==='Confirmed') p.approve(r.id,r.revision)
  const view=p.preparePreview()
  p.approvePreview(view.id)
  return view
}

test('a previously unseen design request keeps handoff, excluded work and pending fields separate',()=>{
  const {project:p}=createReview('Design three simple banners for a science fair. No stock images. My team will send the logo by Friday.',false)
  const view=accept(p)
  const text=p.copyText(view.id,'brief')
  assert.match(text,/Agreed work\nDeliverable: Design three banners/)
  assert.match(text,/Client responsibility: My team will send the logo by Friday/)
  assert.match(text,/Exclusions\nExclusion: No stock images/)
  assert.match(text,/Pending decisions[\s\S]*Delivery date: To be confirmed/)
  assert.deepEqual(view.client.checklist,['Design three banners for a science fair'])
})

test('client assets do not introduce unrelated design tasks',()=>{
  const p=draft('Write an article. We will send the logo on Friday. No website.')
  assert.ok(!p.rows.some(r=>['Dimensions','Pages'].includes(r.label)))
  assert.equal(p.rows.find(r=>r.kind==='date').status,'Missing')
})

test('an unavailable suggestion engine preserves a usable confidential manual editor',()=>{
  const {project:p,manual}=createReview('Print a catalogue.',true,()=>{throw Error('Engine unavailable')})
  assert.ok(manual && p.privacy.localOnly && p.privacy.device==='shared')
  const form=editForm(p)
  form.links=[selectEvidence(p.sources[0],0,17)]
  form.value='Print a catalogue'
  saveForm(p,form)
  assert.deepEqual(accept(p).client.checklist,[form.value])
  assert.throws(()=>createReview(' ',true),/INVALID_REQUEST/)
})

test('textarea selection maps CRLF and repeated words after emoji to the exact original phrase',()=>{
  const {project}=createReview('🎒 May\r\nDeliver in May.',false)
  const s=project.sources[0]
  const start=s.text.replace('\r\n','\n').lastIndexOf('May')
  const link=selectEvidence(s,start,start+3)
  assert.equal(link.start,s.text.lastIndexOf('May'))
  assert.equal(link.quote,'May')
  assert.throws(()=>selectEvidence(s,0,1),/INVALID_EVIDENCE/)
  assert.throws(()=>selectEvidence(s,3,3),/INVALID_EVIDENCE/)
})

test('editing a deliverable blocks stale copy until the item and preview are approved again', async()=>{
  const p=draft('Design a poster.')
  const old=accept(p)
  const r=p.rows.find(r=>r.kind==='deliverable')
  const form=editForm(p,r)
  form.value='One poster'
  saveForm(p,form,r)
  assert.deepEqual(p.preparePreview().client.checklist,[])
  await assert.rejects(copyReviewed(p,old.id,'brief'),/STALE_PREVIEW/)
  assert.throws(()=>saveForm(p,form,r),/STALE_REVIEW/)
  assert.deepEqual(accept(p).client.checklist,['One poster'])
})

test('private notes never touch approved copy and undoing approval empties its checklist item',()=>{
  const p=draft(samples['Weekly report'])
  const view=accept(p)
  const r=p.rows.find(r=>r.kind==='deliverable')
  saveForm(p,{...editForm(p,r),note:'PRIVATE INTERNAL PRICE'},r)
  assert.throws(()=>p.copyText(view.id,'brief'),/STALE_PREVIEW/)
  const fresh=p.preparePreview()
  assert.doesNotMatch(JSON.stringify(fresh),/PRIVATE/)
  assert.equal(fresh.client.checklist.length,1)
  p.unapprove(r.id,r.revision)
  assert.deepEqual(p.preparePreview().client.checklist,[])
})

test('a linked client answer resolves one field and withdrawal reopens only that field',()=>{
  const p=draft(samples['Weekly report'])
  const before=accept(p)
  const r=p.rows.find(r=>r.kind==='date')
  const form={...editForm(p,r),status:'Confirmed',value:'Friday'}
  assert.throws(()=>saveForm(p,form,r),/INVALID_EVIDENCE/)
  const id=p.addReply('Friday please.')
  form.links=[selectEvidence(p.sources.find(s=>s.id===id),0,6)]
  saveForm(p,form,r)
  const v=accept(p)
  assert.match(p.copyText(v.id,'brief'),/Delivery date: Friday/)
  assert.doesNotMatch(p.copyText(v.id,'brief'),/please/)
  assert.ok(!v.client.questions.includes(r.question))
  p.withdrawReply(id)
  const next=p.preparePreview()
  assert.deepEqual(next.client,before.client)
})

test('the same three questions appear in review and client copy after reprioritising',()=>{
  const p=draft(samples['Print design'])
  const r=p.rows.find(r=>r.status==='Missing')
  saveForm(p,{...editForm(p,r),priority:100,question:'What paper size should we use?'},r)
  const view=accept(p)
  assert.equal(view.client.questions.length,3)
  assert.deepEqual(view.client.questions,topQuestions(p.rows).map(x=>x.question.trim()))
  assert.equal(view.client.questions[0],'What paper size should we use?')
})

test('clipboard success writes only the requested, approved text',async()=>{
  const p=draft(samples.Website)
  const writes=[]
  const clipboard={writeText:async text=>writes.push(text)}
  const v=p.preparePreview()
  await assert.rejects(copyReviewed(p,v.id,'questions',clipboard),/APPROVAL_REQUIRED/)
  assert.deepEqual(writes,[])
  const approved=accept(p)
  for(const key of ['brief','checklist','questions']){
    const out=await copyReviewed(p,approved.id,key,clipboard)
    assert.equal(out.copied,true)
    assert.equal(writes.at(-1),p.copyText(approved.id,key))
  }
})

test('denied or missing clipboard falls back to selectable, reviewed text',async()=>{
  const p=draft('Translate a handbook.')
  const v=accept(p)
  for(const clipboard of [undefined,{writeText:async()=>{throw new Error('Not allowed')}}]){
    const result=await copyReviewed(p,v.id,'brief',clipboard)
    assert.equal(result.copied,false)
    assert.equal(result.text,p.copyText(v.id,'brief'))
  }
})
