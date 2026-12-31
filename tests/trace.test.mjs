import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BriefProject,draft,samples} from '../dist/index.js'
import {sourceName,groupDecisions} from '../dist/trace.js'
import {clientView} from '../dist/client.js'
import {selectEvidence} from '../dist/workflow.js'

const weekly=()=>draft(samples['Weekly report'])
const row=(p,id)=>p.rows.find(r=>r.id===id)
const field=(p,label)=>p.rows.find(r=>r.label===label).id
const approve=(p,id)=>p.approve(id,row(p,id).revision)
const answer=(fieldId,quote,start=0)=>({mode:'answer',fieldId,quote,start})
const create=(label,quote,kind='deliverable',parent=null)=>({mode:'create',label,quote,kind,parent,start:0})
const link=(p,sourceId,...mappings)=>p.previewChange({type:'link',sourceId,mappings})
const withdraw=(p,sourceId)=>p.previewChange({type:'withdraw',sourceId})
const cancel=(p,fieldId)=>p.previewChange({type:'cancel',fieldId})
const preview=p=>{
  const {id}=p.preparePreview()
  p.approvePreview(id)
  return id
}

test('Preview is read-only until applied once. The field and outgoing copy need separate approval',()=>{
  const p=weekly(),due=field(p,'Delivery date'),task=field(p,'Deliverable')
  approve(p,task)
  const reply=p.addReply('Friday'),copy=preview(p),before=p.rows
  const plan=link(p,reply,answer(due,'Friday'))
  assert.deepEqual(p.rows,before)
  assert.match(p.copyText(copy,'checklist'),/weekly report/i)
  assert.deepEqual(plan.impact.questions.leaving,[row(p,due).question])
  assert.equal(plan.impact.unchanged,before.length-1)
  assert.equal(plan.impact.items[0].effect,'review')
  plan.apply()
  assert.throws(plan.apply,{code:'STALE_REVIEW'})
  assert.throws(()=>p.copyText(copy,'brief'),{code:'STALE_PREVIEW'})
  assert.equal(row(p,due).ready,false)
  assert.doesNotMatch(p.copyText(preview(p),'brief'),/Friday/)
  approve(p,due)
  assert.match(p.copyText(preview(p),'brief'),/Friday/)
})

test('One reply links distinct exact phrases across emoji, repeated words and Windows line breaks',()=>{
  const p=weekly(),due=field(p,'Delivery date'),access=field(p,'Access rules')
  const text='📆 Friday\r\nManagers only\r\nFriday',reply=p.addReply(text)
  const s=p.sources.at(-1),normalized=text.replaceAll('\r\n','\n')
  const e=selectEvidence(s,normalized.lastIndexOf('Friday'),normalized.length)
  link(p,reply,answer(due,e.quote,e.start),answer(access,'Managers only',text.indexOf('Managers'))).apply()
  assert.equal(row(p,due).evidence[0].start,text.lastIndexOf('Friday'))
  assert.deepEqual(row(p,access).evidence.map(e=>e.quote),['Managers only'])
  assert.equal(p.sources[0].text,samples['Weekly report'])
  assert.equal(row(p,access).reviewed,false)
  assert.equal(withdraw(p,reply).impact.items.filter(i=>i.effect==='reopened').length,2)
})

test('Bad picks, repeated targets, approval injection and partial replacement never mutate the draft',()=>{
  const p=weekly(),due=field(p,'Delivery date'),r=p.addReply('Friday'),m=answer(due,'Friday')
  approve(p,field(p,'Deliverable'))
  const before=[p.sources,p.rows],id=preview(p)
  for(const mappings of [[],[m,m],[{...m,approved:true}],[{...m,mode:'approve'}]])
    assert.throws(()=>link(p,r,...mappings),{code:'INVALID_MAPPING'})
  assert.throws(()=>link(p,r,{...m,mode:'support'}),{code:'UNRESOLVED'})
  assert.throws(()=>link(p,r,{...m,start:1}),{code:'INVALID_EVIDENCE'})
  assert.throws(()=>link(p,'request',m),{code:'INVALID_SOURCE'})
  assert.throws(()=>p.previewChange({type:'replace',sourceId:r,text:'Monday',
    mappings:[answer(due,'Monday'),create('Made up','Tuesday')]}),{code:'INVALID_EVIDENCE'})
  assert.deepEqual([p.sources,p.rows],before)
  assert.ok(p.copyText(id,'brief'))
})

test('Replacing a reply preserves its original text and never transfers unrelated approvals',()=>{
  const p=weekly(),due=field(p,'Delivery date'),access=field(p,'Access rules'),owner=field(p,'Client responsibility')
  const r=p.addReply('Friday. Managers only.')
  link(p,r,answer(due,'Friday'),answer(access,'Managers only',8)).apply()
  for(const id of [due,access,owner])approve(p,id)
  const prior=row(p,owner),before=p.sources
  const plan=p.previewChange({type:'replace',sourceId:r,text:'Monday',mappings:[answer(due,'Monday')]})
  assert.deepEqual(p.sources,before)
  assert.equal(plan.impact.items.find(i=>i.id===access).effect,'reopened')
  assert.equal(plan.impact.items.find(i=>i.id===due).effect,'review')
  plan.apply()
  assert.deepEqual(row(p,owner),prior)
  assert.equal(row(p,due).ready,false)
  assert.equal(row(p,due).evidence[0].id,plan.replyId)
  assert.equal(row(p,access).status,'Missing')
  assert.deepEqual(p.sources[1],{...before[1],active:false})
  assert.equal(sourceName(p.sources,plan.replyId),'Client reply 2')
  assert.throws(()=>withdraw(p,r),{code:'INVALID_SOURCE'})
  assert.throws(()=>link(p,r,answer(due,'Friday')),{code:'INVALID_SOURCE'})
  assert.throws(()=>p.previewChange({type:'replace',sourceId:plan.replyId,text:'Monday',mappings:[]}),{code:'INVALID_SOURCE'})
})

test('An unlinked correction is never matched by guesswork, even with identical words',()=>{
  const p=weekly(),r=p.addReply('Friday'),due=field(p,'Delivery date')
  link(p,r,answer(due,'Friday')).apply()
  approve(p,due)
  const plan=p.previewChange({type:'replace',sourceId:r,text:'Maybe Friday',mappings:[]})
  assert.equal(plan.impact.items[0].effect,'reopened')
  plan.apply()
  assert.equal(row(p,due).value,'')
  assert.deepEqual(row(p,due).evidence,[])
  assert.ok(clientView(p.rows).questions.includes(row(p,due).question))
})

test('A replacement cannot keep the only old wording by posing as independent support',()=>{
  const p=weekly(),r=p.addReply('Friday'),due=field(p,'Delivery date')
  link(p,r,answer(due,'Friday')).apply()
  approve(p,due)
  assert.throws(()=>p.previewChange({type:'replace',sourceId:r,text:'Monday',
    mappings:[{...answer(due,'Monday'),mode:'support'}]}),{code:'INVALID_MAPPING'})
  assert.equal(row(p,due).value,'Friday')
  assert.equal(row(p,due).ready,true)
})

test('Independent support survives the first withdrawal and reopens after the last one',()=>{
  const p=weekly(),due=field(p,'Delivery date'),r=p.addReply('Friday')
  link(p,r,answer(due,'Friday')).apply()
  approve(p,due)
  const support={...answer(due,'Friday'),mode:'support'}
  assert.throws(()=>link(p,r,support),{code:'INVALID_MAPPING'})
  const r2=p.addReply('Due Friday')
  const plan=link(p,r2,{...support,quote:'Due Friday'})
  assert.deepEqual(plan.impact.items[0].addedQuotes,['Due Friday'])
  plan.apply()
  assert.equal(row(p,due).reviewed,false)
  approve(p,due)
  const first=withdraw(p,r)
  assert.equal(first.impact.items[0].effect,'retained')
  first.apply()
  assert.equal(row(p,due).ready,true)
  assert.equal(row(p,due).evidence[0].id,r2)
  withdraw(p,r2).apply()
  assert.equal(row(p,due).status,'Missing')
  assert.equal(row(p,due).reviewed,false)
})

function summary(){
  const p=weekly(),report=field(p,'Deliverable'),reply=p.addReply('Staff summary')
  link(p,reply,create('Summary','Staff summary')).apply()
  const task=field(p,'Summary'),writer=p.addReply('Our editor')
  link(p,writer,create('Writer','Our editor','owner',task)).apply()
  const owner=field(p,'Writer')
  const date=p.add({kind:'date',label:'Summary date',parent:task,value:'',links:[],priority:100,question:'When is the summary due?'})
  for(const id of [report,task,owner])approve(p,id)
  p.setAssumption(owner,'PRIVATE writer note')
  p.setAssumption(report,'PRIVATE report note')
  return {p,report,reply,task,writer,owner,date}
}
test('Only the writer reopens. Cancelling the summary retires its questions, leaving the main report intact',()=>{
  const {p,report,task,writer,owner,date}=summary()
  const original=row(p,report)
  assert.deepEqual(groupDecisions(p.rows).tasks.find(t=>t.task.id===task).details.map(d=>d.id),[owner,date])
  const plan=withdraw(p,writer)
  assert.deepEqual(plan.impact.items.map(i=>i.id),[owner])
  assert.equal(plan.impact.items[0].question,'Who is responsible for this work?')
  plan.apply()
  assert.equal(row(p,owner).status,'Missing')
  assert.equal(clientView(p.rows).checklist.length,2)
  const removal=cancel(p,task)
  assert.deepEqual(removal.impact.checklist.leaving,['Staff summary'])
  assert.ok(removal.impact.questions.leaving.includes('When is the summary due?'))
  assert.deepEqual(removal.impact.items.map(i=>i.id),[task,owner,date])
  assert.doesNotMatch(JSON.stringify(removal.impact),/PRIVATE/)
  removal.apply()
  assert.deepEqual(row(p,report),original)
  assert.equal(p.assumption(report),'PRIVATE report note')
  assert.throws(()=>p.assumption(owner),{code:'INVALID_FIELD'})
  assert.doesNotMatch(JSON.stringify(clientView(p.rows)),/summary|PRIVATE/i)
  assert.deepEqual(clientView(p.rows).checklist,[original.value])
})

test('A withdrawn parent puts its supported detail on hold instead of removing the source',()=>{
  const {p,reply,task,owner}=summary()
  const change=withdraw(p,reply)
  assert.equal(change.impact.items.find(i=>i.id===owner).effect,'held')
  change.apply()
  assert.equal(row(p,owner).reviewed,true)
  assert.equal(row(p,owner).ready,false)
  assert.equal(row(p,task).status,'Missing')
  assert.doesNotMatch(JSON.stringify(clientView(p.rows)),/Our editor|When is the summary due/)
  const r=p.addReply('Revised summary')
  link(p,r,answer(task,'Revised summary')).apply()
  approve(p,task)
  assert.equal(row(p,owner).reviewed,false)
})

test('Stale drafts, nested deliverables, invalid parents and example links fail safely',()=>{
  const {p,reply,task,owner}=summary()
  const plan=cancel(p,task)
  p.unapprove(owner,row(p,owner).revision)
  assert.throws(plan.apply,{code:'STALE_REVIEW'})
  assert.throws(()=>link(p,reply,create('Child','Staff summary','deliverable',task)),{code:'INVALID_PARENT'})
  assert.throws(()=>link(p,reply,create('Day','Staff summary','date',owner)),{code:'INVALID_PARENT'})
  const ref=p.addReply('Reference: a sample with charts.')
  assert.throws(()=>link(p,ref,create('Charts','Reference: a sample with charts.')),{code:'REFERENCE_ONLY'})
  const another=withdraw(p,reply)
  p.close()
  assert.throws(another.apply,{code:'CLOSED'})
})

test('A duplicate checklist item still has its own cancellation and effect',()=>{
  const p=new BriefProject('A report. A report.')
  for(const start of [0,10])approve(p,p.add({kind:'deliverable',label:'Report',value:'A report',
    links:[{id:'request',start,quote:'A report'}]}))
  const plan=cancel(p,p.rows[0].id)
  assert.deepEqual(plan.impact.checklist.leaving,['A report'])
  plan.apply()
  assert.deepEqual(clientView(p.rows).checklist,['A report'])
})
