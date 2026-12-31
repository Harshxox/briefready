import test from 'node:test'
import assert from 'node:assert/strict'
import {draft} from '../dist/index.js'
import {draftTaskNames,groupRelated,topQuestions} from '../dist/client.js'
import {editForm,saveForm} from '../dist/workflow.js'
import {cases} from '../evaluation/reliability-requests.mjs'

const examples=cases.slice(0,5)
const start=i=>draft(examples[i][1].replaceAll("'",'’'),{mode:'Internal',device:'personal'})
const approve=p=>{
  for(const row of p.rows)if(row.status==='Confirmed'&&!row.reviewed)p.approve(row.id,row.revision)
  const v=p.preparePreview()
  p.approvePreview(v.id)
  return v
}

for(const [i,[sector]] of examples.entries()){
  test(sector+' — reviewing whole sentences does not release unapproved work',()=>{
    const p=start(i)
    const names=[...draftTaskNames(p.rows).values()]
    const rows=p.rows.filter(r=>r.status==='Confirmed')
    const grouped=groupRelated(rows)
    assert.deepEqual(grouped.map(r=>r.id).sort(),rows.map(r=>r.id).sort())
    for(const task of grouped.filter(r=>r.kind==='deliverable')){
      const children=rows.filter(r=>r.parent===task.id)
      const start=grouped.indexOf(task)+1
      assert.deepEqual(grouped.slice(start,start+children.length),children)
    }
    assert.ok(names.length&&rows.every(r=>!r.reviewed))
    const v=p.preparePreview()
    assert.equal(v.text.checklist,'')
    p.approvePreview(v.id)
    for(const key of ['brief','checklist','handoff'])assert.throws(()=>p.copyText(v.id,key),/APPROVAL_REQUIRED/)
    assert.throws(()=>p.downloadText(v.id),/APPROVAL_REQUIRED/)
    assert.ok(p.copyText(v.id,'questions').includes(topQuestions(p.rows)[0].question))
    const full=approve(p)
    assert.throws(()=>p.copyText(v.id,'questions'),/STALE_PREVIEW/)
    assert.deepEqual(full.client.checklist,names)
    assert.equal(p.copyText(full.id,'brief'),full.text.brief)
  })
}

test('An edited question is visible beside the open decision and never joins the task list',()=>{
  const p=start(1)
  const row=topQuestions(p.rows)[0]
  p.setAssumption(row.id,'INTERNAL ONLY')
  const before=approve(p)
  const question='How many of the 120 guests need both meal options?'
  saveForm(p,{...editForm(p,row),question},row)
  assert.throws(()=>p.copyText(before.id,'questions'),/STALE_PREVIEW/)
  const next=approve(p)
  assert.ok(next.text.brief.includes('To be confirmed — '+question))
  assert.ok(next.text.questions.includes(question))
  assert.equal(next.text.checklist,before.text.checklist)
  assert.ok(!next.text.handoff.includes(question))
  assert.match(next.text.handoff,/3 decisions are still pending/)
  assert.doesNotMatch(next.text.checklist,/pending/)
  assert.ok(!p.downloadText(next.id).includes('INTERNAL ONLY'))
  assert.equal(p.rows.find(r=>r.id===row.id).status,row.status)
})

test('A priority question is masked in both places and keeps the original request intact',()=>{
  const p=start(0)
  const row=topQuestions(p.rows)[0]
  const original=p.sources[0].text
  saveForm(p,{...editForm(p,row),question:'Can demo@example.invalid confirm approval?'},row)
  const v=p.preparePreview(true)
  for(const part of [v.text.brief,v.text.questions]){
    assert.match(part,/\[EMAIL\]/)
    assert.doesNotMatch(part,/demo@/)
  }
  assert.equal(p.sources[0].text,original)
})

test('Photography separates shoot scheduling from the already agreed delivery date',()=>{
  const p=start(3)
  const v=approve(p)
  assert.match(v.text.brief,/Shoot date .*To be confirmed/)
  assert.match(v.text.brief,/Client responsibility: “We will supply keys on 20 May 2027”/)
  assert.match(v.text.brief,/Delivery date .*25 May 2027/)
  assert.doesNotMatch(v.text.brief,/Delivery date .*To be confirmed/)
})

test('Reviewing a linked child alone cannot release a task or its quantity',()=>{
  const p=start(4)
  const count=p.rows.find(r=>r.kind==='quantity')
  p.approve(count.id,count.revision)
  assert.equal(p.preparePreview().text.checklist,'')
  assert.deepEqual([...draftTaskNames(p.rows).values()],['Plan a three-day trip for 18 people'])
  const orphan=p.rows.filter(r=>r.id===count.id)
  assert.deepEqual(groupRelated(orphan),orphan)
})

test('Withholding a count holds its task but preserves an independent deliverable',()=>{
  const p=start(1)
  const before=approve(p)
  const count=p.rows.find(r=>r.kind==='quantity')
  p.unapprove(count.id,count.revision)
  assert.throws(()=>p.copyText(before.id,'brief'),/STALE_PREVIEW/)
  assert.equal(p.preparePreview().text.checklist,'[ ] Quote delivery separately')
  assert.ok(p.rows.find(r=>r.id===count.parent).reviewed)
  p.approve(count.id,count.revision)
  assert.equal(p.preparePreview().text.checklist,before.text.checklist)
})
