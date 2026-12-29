import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BriefProject,ReviewError,policy,matchEvidence} from '../dist/index.js'

const original='We need a weekly report. No charts.'
const report={kind:'deliverable',label:'Report',value:'Weekly report',
  links:[{id:'request',start:10,quote:'weekly report'}]}
const rejected=(action,code)=>assert.throws(action,err=>err instanceof ReviewError && err.code===code)
function approve(p,id) {p.approve(id,p.rows.find(r=>r.id===id).revision)}
function approvedPreview(p) {
  const view=p.preparePreview()
  p.approvePreview(view.id)
  return view
}
function example() {
  const p=new BriefProject(original)
  const main=p.add(report)
  const staff=p.addReply('Other staff need a summary.')
  const summary=p.add({kind:'deliverable',label:'Staff copy',value:'Staff summary',
    links:[{id:staff,quote:'a summary',start:17}]})
  const offer=p.addReply('We will write the summary.')
  const writer=p.add({kind:'owner',label:'Writer',value:'Client',parent:summary,
    links:[{id:offer,quote:'We will write the summary.',start:0}],
    priority:3,question:'Who writes it?'})
  const charts=p.add({kind:'exclusion',label:'Charts',value:'Excluded',
    links:[{id:'request',quote:'No charts.',start:25}]})
  const due=p.add({kind:'date',label:'Summary due',parent:summary,value:'',links:[],
    priority:2,question:'When is it due?'})
  for(const id of [main,summary,writer,charts]) approve(p,id)
  return {p,main,summary,offer,writer,due,charts}
}

test('classification never implies approval or permission to share',()=>{
  const p=new BriefProject(original)
  const id=p.add(report)
  assert.equal(p.rows[0].status,'Confirmed')
  assert.equal(p.rows[0].reviewed,false)
  const initial=p.preparePreview()
  assert.deepEqual(initial.client.checklist,[])
  assert.equal(initial.client.brief[0].value,'To be confirmed')
  approve(p,id)
  rejected(()=>p.copyText(initial.id,'brief'),'STALE_PREVIEW')
  const current=p.preparePreview()
  rejected(()=>p.copyText(current.id,'brief'),'APPROVAL_REQUIRED')
  p.approvePreview(current.id)
  assert.equal(p.copyText(current.id,'checklist'),'[ ] Weekly report')
})
test('only approved deliverables enter the checklist, never exclusions or owners',()=>{
  const {p}=example()
  assert.deepEqual(p.preparePreview().client.checklist,['Weekly report','Staff summary'])
  assert.match(p.copyText(approvedPreview(p).id,'brief'),/Charts: Excluded/)
})
test('missing field has no source and cannot be approved',()=>{
  const {p,due}=example()
  const row=p.rows.find(r=>r.id===due)
  assert.equal(row.status,'Missing')
  assert.deepEqual(row.evidence,[])
  rejected(()=>approve(p,due),'UNRESOLVED')
})
test('flagged decisions cannot be approved even with an exact source',()=>{
  const p=new BriefProject(original)
  const id=p.add({...report,flagged:true})
  assert.equal(p.rows[0].status,'Unclear')
  rejected(()=>approve(p,id),'UNRESOLVED')
})
test('editing a value invalidates review, even after changing it back',()=>{
  const {p,main}=example()
  p.edit(main,{value:'Daily report'})
  rejected(()=>p.approve(main,1),'STALE_REVIEW')
  p.edit(main,{value:report.value})
  assert.equal(p.rows[0].reviewed,false)
  assert.equal(p.rows[0].id,main)
  assert.equal(p.rows[0].revision,3)
})
test('withdrawal reopens only an unsupported writer and retires the old preview',()=>{
  const {p,offer,writer}=example()
  const before=p.rows
  const preview=approvedPreview(p)
  p.withdrawReply(offer)
  rejected(()=>p.copyText(preview.id,'brief'),'STALE_PREVIEW')
  assert.deepEqual(p.rows.filter((r,i)=>before[i].status!==r.status).map(r=>r.id),[writer])
  assert.equal(p.rows.find(r=>r.id===writer).value,'')
  assert.deepEqual(p.preparePreview().client.questions,['Who writes it?','When is it due?'])
})
test('cancelling a task removes its direct dependents and questions only',()=>{
  const {p,summary,main,charts}=example()
  p.cancel(summary)
  assert.deepEqual(p.rows.map(r=>r.id),[main,charts])
  assert.deepEqual(p.preparePreview().client.questions,[])
  rejected(()=>p.edit(summary,{value:'Restored'}),'INVALID_FIELD')
})
test('an independent approved reply keeps the writer confirmed',()=>{
  const {p,writer,offer}=example()
  const other=p.addReply('We will write it.')
  p.edit(writer,{links:[...p.rows.find(r=>r.id===writer).evidence,{id:other,quote:'We will write it.',start:0}]})
  approve(p,writer)
  p.withdrawReply(offer)
  assert.equal(p.rows.find(r=>r.id===writer).ready,true)
  p.withdrawReply(other)
  assert.equal(p.rows.find(r=>r.id===writer).status,'Missing')
})
test('editing a parent task requires fresh child review',()=>{
  const {p,summary,writer}=example()
  p.edit(summary,{value:'One-page staff summary'})
  approve(p,summary)
  assert.equal(p.rows.find(r=>r.id===writer).reviewed,false)
  rejected(()=>p.approve(writer,1),'STALE_REVIEW')
})
test('unapproved parents hold dependent commitments out of the client copy',()=>{
  const {p,summary,writer}=example()
  p.edit(summary,{flagged:true})
  assert.equal(p.rows.find(r=>r.id===writer).ready,false)
  assert.doesNotMatch(p.copyText(approvedPreview(p).id,'brief'),/Writer: Client/)
})
test('self, missing, non-task and nested parents are rejected',()=>{
  const {p,main,writer}=example()
  for(const parent of [main,'absent',writer]) rejected(()=>p.edit(main,{parent}),'INVALID_PARENT')
  const nested=p.add({...report,parent:main})
  rejected(()=>p.add({...report,parent:nested}),'INVALID_PARENT')
  rejected(()=>p.edit(main,{kind:'owner'}),'INVALID_PARENT')
})
test('bad offsets, altered quotes, blank quotes and nonexistent sources are rejected',()=>{
  const p=new BriefProject(original)
  for(const link of [{start:1},{start:-1},{start:10.1},{quote:'weekly reports'},{quote:' '},{id:'guess'},{end:9}])
    rejected(()=>p.add({...report,links:[{...report.links[0],...link}]}),'INVALID_EVIDENCE')
  assert.equal(p.rows.length,0)
})
test('notes and references are never eligible sources',()=>{
  for (const kind of ['note','assumption','reference','model']) {
    rejected(()=>matchEvidence({id:'request',text:original,kind,active:true},report.links[0]),'INVALID_EVIDENCE')
  }
})
test('untrusted approval, status and ID fields are rejected',()=>{
  const p=new BriefProject(original)
  for (const injected of [{id:'fake'},{status:'Confirmed'},{reviewed:true},{approvedValue:'Weekly report'},
    {privateNote:'private'},{kind:'bad'},{priority:200}])
    rejected(()=>p.add({...report,...injected}),'INVALID_FIELD')
  rejected(()=>p.add({...report,links:[{...report.links[0],approvedValue:report.value}]}),'INVALID_EVIDENCE')
})
test('private assumptions, approval data and raw replies stay out of output',()=>{
  const {p,writer}=example()
  p.setAssumption(writer,'PRIVATE GUESS')
  assert.equal(p.assumption(writer),'PRIVATE GUESS')
  assert.doesNotMatch(JSON.stringify(p.preparePreview().client),/PRIVATE|We will write|evidence|reviewed|revision/)
})
test('duplicate questions are removed and only three highest priorities survive',()=>{
  const p=new BriefProject(original)
  for(const [question,priority] of [['Low',1],['High',5],['High',4],['Second',3],['Third',2]])
    p.add({kind:'constraint',label:'Open',value:'',links:[],question,priority})
  assert.deepEqual(p.preparePreview().client.questions,['High','Second','Third'])
})
test('invalid changes are atomic, input and output snapshots cannot alter state',()=>{
  const p=new BriefProject(original)
  const input=structuredClone(report)
  const id=p.add(input)
  input.links[0].quote='Altered'
  approve(p,id)
  const view=approvedPreview(p)
  view.client.checklist.push('Fake')
  p.rows[0].evidence[0].start=0
  rejected(()=>p.edit(id,{links:[{...report.links[0],start:22}]}),'INVALID_EVIDENCE')
  assert.equal(p.rows[0].evidence[0].start,10)
  assert.equal(p.copyText(view.id,'checklist'),'[ ] Weekly report')
})
test('any edit, privacy change, note, cancellation or replacement preview retires approval',()=>{
  for (const change of [
    ({p,main})=>p.edit(main,{value:'Edited'}),
    ({p,main})=>p.setAssumption(main,'Private'),
    ({p})=>p.setPrivacy({mode:'Public',device:'shared'}),
    ({p})=>p.preparePreview(),
    ({p})=>p.addReply('Another reply.'),
    ({p,summary})=>p.cancel(summary)
  ]) {
    const ctx=example()
    const view=approvedPreview(ctx.p)
    change(ctx)
    rejected(()=>ctx.p.copyText(view.id,'brief'),'STALE_PREVIEW')
    rejected(()=>ctx.p.approvePreview(view.id),'STALE_PREVIEW')
  }
})
test('review and preview IDs cannot be reused across sessions',()=>{
  const a=example(), b=example()
  rejected(()=>b.p.approve(a.main,1),'INVALID_FIELD')
  rejected(()=>b.p.approvePreview(approvedPreview(a.p).id),'STALE_PREVIEW')
})
test('the original cannot be withdrawn, rewritten or replaced by an inactive reply',()=>{
  const {p,offer,writer}=example()
  assert.throws(()=>{p.sources[0].text='replacement'},TypeError)
  rejected(()=>p.withdrawReply('request'),'INVALID_SOURCE')
  p.withdrawReply(offer)
  rejected(()=>p.edit(writer,{links:[{id:offer,quote:'We will',start:0}]}),'INVALID_EVIDENCE')
  assert.equal(p.sources[0].text,original)
})
test('sensitive client-facing text requires a second acknowledgement',()=>{
  const {p,due}=example()
  p.edit(due,{question:'Reply to test@example.org?'})
  const v=p.preparePreview()
  assert.equal(v.sensitive,true)
  rejected(()=>p.approvePreview(v.id),'APPROVAL_REQUIRED')
  p.approvePreview(v.id,true)
  assert.match(p.copyText(v.id,'questions'),/test@example.org/)
})
test('confidential starts locally and shared devices override every mode',()=>{
  const p=new BriefProject(original)
  assert.equal(p.privacy.mode,'Confidential')
  for(const mode of ['Confidential','Internal','Public']){
    for (const device of ['personal','trusted','shared']) {
      const rules=policy({mode,device})
      const eligible=mode!=='Confidential' && device==='trusted'
      assert.equal(rules.canOfferSave,eligible)
      assert.equal(rules.canReopen,eligible)
      assert.equal(rules.canDownload,device!=='shared')
      assert.equal(rules.retentionDays,eligible?7:0)
      assert.equal(rules.canRequestAIConsent,mode!=='Confidential'&&device!=='shared')
    }
  }
  rejected(()=>p.setPrivacy({mode:'unrecognised',device:'trusted'}),'INVALID_POLICY')
})
test('ending the session clears access to every private resource and preview',()=>{
  const {p,main}=example()
  const snap=approvedPreview(p)
  p.close()
  for (const action of [()=>p.sources,()=>p.rows,()=>p.assumption(main),()=>p.add(report),
    ()=>p.preparePreview(),()=>p.copyText(snap.id,'brief')]) rejected(action,'CLOSED')
})
