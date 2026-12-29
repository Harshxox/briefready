import {draft, samples, BriefProject} from '/dist/index.js'

const result=document.querySelector('#result')
const list=document.querySelector('#checks')
function check(label, condition) {
  if(!condition) throw Error(label)
  const li=document.createElement('li')
  li.textContent='PASS — '+label
  list.appendChild(li)
}
try {
  const p=draft(samples['Weekly report'])
  check('Confidential default',p.privacy.localOnly && !p.privacy.canOfferSave)
  const item=p.rows.find(r=>r.kind==='deliverable')
  check('No automatic approval',!item.reviewed && !p.preparePreview().client.checklist.length)
  p.setAssumption(item.id,'PRIVATE IDEA')
  p.approve(item.id,item.revision)
  const view=p.preparePreview()
  p.approvePreview(view.id)
  check('Reviewed checklist only',p.copyText(view.id,'checklist')==='[ ] A weekly report')
  check('Private notes excluded',!p.copyText(view.id,'brief').includes('PRIVATE IDEA'))
  p.edit(item.id,{value:'Monthly report'})
  let blocked=false
  try {p.copyText(view.id,'brief')} catch(e){blocked=e.code==='STALE_PREVIEW'}
  check('Edits invalidate approval',blocked && !p.rows.find(r=>r.id===item.id).reviewed)
  const raw='Draft in May. 📎 Final in May.'
  const t=new BriefProject(raw)
  t.add({kind:'date',label:'Delivery',value:'May',links:[
    {id:'request',quote:'May',start:raw.lastIndexOf('May')}]})
  const text=document.createTextNode(t.sources[0].text)
  const range=document.createRange()
  const [quote]=t.rows[0].evidence
  range.setStart(text,quote.start)
  range.setEnd(text,quote.end)
  check('Browser selects the second matching phrase after an emoji',
    range.toString()==='May' && range.startOffset>raw.indexOf('Final'))
  const other=draft('Design two exhibition posters. No stock images.')
  check('A different project has its own evidence',
    other.rows.some(r=>r.kind==='exclusion' && r.value==='No stock images') && other.rows.every(r=>!r.reviewed))
  other.setPrivacy({device:'shared',mode:'Public'})
  check('Shared device overrides Public mode',other.privacy.localOnly && !other.privacy.canDownload)
  p.close()
  t.close()
  other.close()
  result.textContent=list.children.length+' browser checks passed'
} catch(error) {
  result.textContent='FAILED — '+error.message
  throw error
}
