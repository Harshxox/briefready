import {review, preview, session} from '../src/review.mjs'

const src = [
  {id:'r', kind:'request', active:true, text:'We need a short weekly report. No charts.'},
  {id:'s', kind:'reply', active:true, text:'Other staff need a summary.'},
  {id:'w', kind:'reply', active:true, text:'We will write the summary.'},
  {id:'x', kind:'reference', active:true, text:'Use charts.'}
]
function record(id, kind, label, value, source, quote, opts = {}) {
  const text = src.find(s => s.id === source)?.text
  const links = text ? [{id:source, quote, start:text.indexOf(quote), approvedValue:value}] : []
  return {id, kind, label, value, links, ...opts}
}
const report = record('report','deliverable','Report','Weekly report','r','weekly report')
const summary = record('summary','deliverable','Staff copy','Staff summary','s','a summary')
const writer = record('writer','owner','Writer','Client','w','We will write the summary.',
  {parent:'summary', question:'Who will write the summary?', priority:3})
const exclusion = record('charts','exclusion','Charts','Excluded','r','No charts.')
const due = {id:'due',kind:'date',label:'Summary due',parent:'summary',question:'When is it due?'}
const fields = [report, summary, writer, exclusion, due]
const withdraw = src.map(s => s.id === 'w' ? {...s, active:false} : s)
const rows = review(src, fields)
let passed = 0
function check(label, condition) {
  if (!condition) throw new Error(label)
  passed++
}
check('Only deliverables in checklist', preview(rows).checklist.join('|') === 'Weekly report|Staff summary')
check('Missing has no quote', rows[4].status === 'Missing' && !rows[4].evidence.length)
const changed = review(withdraw, fields)
check('Withdrawal reopens only writer', changed.filter((r,i) => r.status !== rows[i].status)
  .map(r => r.id).join() === 'writer' && changed[2].value === 'To be confirmed')
check('Question order', preview(changed).questions.join('|') === 'Who will write the summary?|When is it due?')
const cancelled = review(withdraw, fields.map(f => f === summary ? {...f,cancelled:true} : f))
check('Cancellation removes children', cancelled.map(r => r.id).join() === 'report,charts'
  && preview(cancelled).questions.length === 0)
const extra = {...src[2],id:'w2'}
const backup = {...writer, links:[...writer.links,{...writer.links[0],id:'w2'}]}
check('Independent support', review([...withdraw,extra],[summary,backup])[1].status === 'Confirmed')
const ref = record('ref','deliverable','Charts','Charts','x','Use charts.')
check('Reference is not evidence', !preview(review(src,[ref])).checklist.length)
check('Editing invalidates approval', review(src,[{...report,value:'Daily report'}])[0].status === 'Unclear')
check('Bad offset', review(src,[{...report,links:[{...report.links[0],start:0}]}])[0].status === 'Missing')
check('Flag blocks confirmation', review(src,[{...report,flagged:true}])[0].status === 'Unclear')
const safe = JSON.stringify(preview(rows.map(r => ({...r,privateNote:'PRIVATE'}))))
check('No private metadata or raw quotes', !safe.includes('PRIVATE') && !safe.includes(src[2].text))
const qs = ['A','A','B','C','D'].map(question => ({question, status:'Missing'}))
check('Three unique questions', preview(qs).questions.join() === 'A,B,C')
const tab = session()
const before = tab.prepare(rows)
tab.invalidate()
function blocked(version) {
  try { tab.approvedCopy(version) } catch { return true }
  return false
}
check('Edit invalidates preview', blocked(before.revision))
const after = tab.prepare(changed)
check('Old approval cannot approve new draft', blocked(before.revision))
after.client.checklist.push('Forged item')
check('Snapshot is independent', tab.approvedCopy(after.revision).checklist.length === 2)
console.log(passed + ' checks passed')
