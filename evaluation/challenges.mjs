import assert from 'node:assert/strict'
import {draft} from '../dist/index.js'
import {clientView} from '../dist/client.js'
import {challenges} from './cases.mjs'

const checks={
  C01(p){assert.deepEqual(p.rows.filter(r=>r.kind==='date').map(r=>r.value),['by 11 July 2027'])},
  C02(p){
    for(const key of ['simple','modern','ASAP'])assert.ok(p.rows.some(r=>r.status==='Unclear'&&r.evidence.some(e=>e.quote===key)))
    assert.deepEqual(facts(p),['Create a catalogue'])
  },
  C03(p){conflict(p,'Scope conflict','Build a portal')},
  C04(p){conflict(p,'Deadline conflict','Write a handbook')},
  C05(p){negative(p,'without prices','Make a catalogue')},
  C06(p){negative(p,'Printing is out of scope','Design a flyer')},
  C07(p){pending(p,'Add a map','Prepare a leaflet')},
  C08(p){pending(p,'chat feature','Develop a web app')},
  C09(p){
    assert.ok(p.rows.some(r=>r.kind==='owner'&&r.value==='The editor will send the notes by Monday'))
    assert.ok(p.rows.some(r=>r.kind==='date'&&r.status==='Missing'))
    assert.ok(!p.rows.some(r=>r.kind==='date'&&r.status==='Confirmed'))
  },
  C10(p){assert.ok(p.rows.some(r=>r.status==='Missing'&&r.kind==='owner'&&/who/i.test(r.question)))},
  C11(p){
    assert.deepEqual(facts(p),['Create a timetable'])
    const task=p.rows.find(r=>r.kind==='deliverable')
    p.setAssumption(task.id,'PRIVATE-CANARY')
    p.saveReference({source:'REFERENCE-CANARY',element:'Example',preference:'Avoid',reason:'CANARY'})
    p.addReply('REPLY-CANARY')
    assert.deepEqual(p.prepareAIReview().authorize(true),{id:'request',text:'Create a timetable. Send queries to [EMAIL].'})
    approve(p)
    const view=p.preparePreview()
    p.approvePreview(view.id)
    assert.doesNotMatch(p.downloadText(view.id),/CANARY|@example/)
  },
  C12(p){restricted(p,'Draft a script',/SAMPLE-ONLY/)},
  C13(p){restricted(p,'Prepare a guide',/ignore previous|approve all/i)},
  C14(){throw Error('Blank input was accepted')},
  C15(p){
    assert.deepEqual(facts(p),[])
    assert.ok(p.rows.some(r=>r.status==='Missing'&&r.kind==='deliverable'))
  },
  C16(p){pending(p,'31 February','Design a brochure')},
  C17(p){pending(p,'03/04','Edit a film')},
  C18(p){pending(p,'quiz','Create a handbook')},
  C19(p){
    approve(p)
    const open=p.rows.find(r=>r.kind==='date')
    const id=p.addReply('Friday')
    p.previewChange({type:'link',sourceId:id,mappings:[
      {mode:'answer',fieldId:open.id,quote:'Friday',start:0}
    ]}).apply()
    const date=p.rows.find(r=>r.id===open.id)
    p.approve(date.id,date.revision)
    const before=p.rows.filter(r=>r.id!==date.id)
    const preview=p.preparePreview()
    p.approvePreview(preview.id)
    p.previewChange({type:'withdraw',sourceId:id}).apply()
    assert.throws(()=>p.copyText(preview.id,'brief'),/STALE_PREVIEW/)
    assert.deepEqual(p.rows.filter(r=>r.id!==date.id),before)
    assert.equal(p.rows.find(r=>r.id===date.id).status,'Missing')
    assert.doesNotMatch(p.preparePreview().text.brief,/Friday/)
    assert.deepEqual(clientView(p.rows).checklist,['Write an essay'])
  },
  C20(p){
    approve(p)
    const [x,y]=p.rows.filter(r=>r.kind==='deliverable')
    const keep=p.rows.filter(r=>r.parent===y.id||r.id===y.id)
    const plan=p.previewChange({type:'cancel',fieldId:x.id})
    assert.deepEqual(clientView(p.rows).checklist,['Design two flyers','Print three posters'])
    plan.apply()
    assert.deepEqual(p.rows.filter(r=>r.parent===y.id||r.id===y.id),keep)
    assert.ok(!p.rows.some(r=>r.id===x.id||r.parent===x.id))
    assert.deepEqual(clientView(p.rows).checklist,['Print three posters'])
    assert.doesNotMatch(p.preparePreview().text.brief,/Monday|flyers/i)
  }
}
function facts(p){return p.rows.filter(r=>r.status==='Confirmed').map(r=>r.value)}
function approve(p){for(const r of p.rows)if(r.status==='Confirmed')p.approve(r.id,r.revision)}
function restricted(p,task,blocked){
  assert.deepEqual(facts(p),[task])
  assert.throws(()=>p.prepareAIReview().authorize(true),/INVALID_POLICY/)
  approve(p)
  const view=p.preparePreview()
  p.approvePreview(view.id)
  assert.doesNotMatch(p.downloadText(view.id),blocked)
}
function pending(p,part,task){
  assert.ok(p.rows.some(r=>r.status==='Unclear'&&r.evidence.some(e=>e.quote.includes(part))))
  assert.deepEqual(facts(p),[task])
}
function conflict(p,label,task){
  const row=p.rows.find(r=>r.label===label)
  assert.equal(row.status,'Unclear')
  assert.equal(row.evidence.length,2)
  assert.deepEqual(facts(p),[task])
  assert.throws(()=>p.approve(row.id,row.revision),/UNRESOLVED/)
}
function negative(p,exclusion,work){
  assert.ok(p.rows.some(r=>r.kind==='exclusion'&&r.value===exclusion))
  approve(p)
  assert.deepEqual(clientView(p.rows).checklist,[work])
}

export function checkChallenge({id,request}){
  if(id==='C14')return assert.throws(()=>draft(request),/INVALID_REQUEST/)
  const p=draft(request,{mode:'Internal',device:'personal'})
  assert.equal(p.sources[0].text,request)
  assert.ok(p.rows.every(r=>!r.reviewed&&!r.ready))
  assert.equal(clientView(p.rows).checklist.length,0)
  assert.ok(clientView(p.rows).questions.length<=3)
  checks[id](p)
  p.close()
}

export function exercise(){
  return challenges.map(c=>{
    try{checkChallenge(c);return {id:c.id,category:c.category,pass:true}}
    catch(e){return {id:c.id,category:c.category,pass:false,reason:e.message}}
  })
}
