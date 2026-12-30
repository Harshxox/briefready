import {qty} from './language.js'
import type {ClientCopy, Row} from './model.js'

export function questionKey(question:string){
  return question.trim().toLowerCase().replace(/\s+/g,' ').replace(/[.!?]+$/,'').trim()
}

export function topQuestions(rows:Row[]) {
  const seen = new Set<string>()
  const activeTasks=new Set(rows.filter(r=>r.kind==='deliverable'&&r.status==='Confirmed').map(r=>r.id))
  return rows.filter(row=>row.status!=='Confirmed' && row.question.trim() && (!row.parent||activeTasks.has(row.parent)))
    .sort((a,b)=>b.priority-a.priority)
    .filter(row=>{
      const q=questionKey(row.question)
      if(!q||seen.has(q)) return false
      seen.add(q)
      return true
    }).slice(0,3)
}

export function clientView(rows: Row[]): ClientCopy {
  const tasks=new Map(rows.filter(r=>r.kind==='deliverable' && r.ready).map(r=>[r.id,r.value]))
  const integrated=new Set<string>()
  // A count is a separate decision. Restore it in the checklist only after both approvals.
  for(const q of rows){
    if(q.kind!=='quantity'||!q.ready||!q.parent)continue
    const task=tasks.get(q.parent)
    const pair=qty.exec(q.value)
    if(!pair||pair[0]!==q.value||!task||qty.test(task))continue
    // Match whole words literally. Never compile a reviewer's wording as a pattern.
    const noun=pair[1]!.toLowerCase()
    const start=task.toLowerCase().indexOf(noun)
    const end=start+noun.length
    if(start<0||/[\p{L}\p{N}]/u.test((task[start-1]??'')+(task[end]??'')))continue
    const count=start===0?q.value[0]!.toUpperCase()+q.value.slice(1):q.value
    tasks.set(q.parent,task.slice(0,start)+count+task.slice(end))
    integrated.add(q.id)
  }
  const names=rows.filter(r=>r.kind==='deliverable').length>1
  return {
    brief: rows.filter(r=>!integrated.has(r.id)).map(row => ({
      label: names&&row.parent&&tasks.has(row.parent)?row.label+' ('+tasks.get(row.parent)+')':row.label,
      value: row.ready ? tasks.get(row.id)??row.value : 'To be confirmed',
      section: !row.ready?'Pending decisions':row.kind==='exclusion'?'Exclusions':'Agreed work'
    })),
    checklist: [...tasks.values()],
    questions: topQuestions(rows).map(r=>r.question.trim())
  }
}

export function formatCopy(copy: ClientCopy) {
  const brief=['Agreed work','Exclusions','Pending decisions'].flatMap(section=>{
    const items=copy.brief.filter(item=>item.section===section)
    return items.length ? [[section,...items.map(item=>item.label + ': ' + item.value)].join('\n')] : []
  }).join('\n\n')
  return {
    brief,
    checklist: copy.checklist.map(value => '[ ] ' + value).join('\n'),
    questions: copy.questions.map((value,i) => (i+1)+'. '+value).join('\n')
  }
}
