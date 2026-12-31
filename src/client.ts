import {questionTopic} from './decisionQuestions.js'
import {screen} from './screen.js'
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
      const topic=questionTopic(row.question)
      const q=topic?'topic/'+topic+'/'+(row.parent??''):questionKey(row.question)
      if(!q||seen.has(q)) return false
      seen.add(q)
      return true
    }).slice(0,3)
}

// Name the open decision without promoting a condition to agreed work.
// Do not surface text from private notes, unrelated replies or hidden quotes.
export function decisionName(row:Row){
  if(row.label!=='Conditional request'||row.status!=='Unclear'||row.evidence.length!==1)return row.label
  const source=row.evidence[0]!
  if(source.id!=='request'||screen(source.quote).count)return row.label
  const match=/^(?:please )?(?:(?:optional(?:ly)?|maybe|possibly|perhaps|with optional)\s+)?(?:add|include|use|enable|provide|offer|deliver|create|design|build)\s+([\p{L}\d][\p{L}\d -]{1,60}?)(?:\s+(?:only )?(?:if|when|unless|later|subject to)\b.*|[.!?]?)$/iu.exec(source.quote)
  if(!match)return row.label
  const approval=/\b(?:approv\w*|sign.off)\b/i.test(source.quote)
  return (approval?'Approval for ':'Decision on ')+match[1]
}

// The review can show how related fields read together without granting approval.
// Only the ready projection is allowed into a client preview.
function assembleTasks(rows:Row[], include:(row:Row)=>boolean) {
  const tasks=new Map(rows.filter(r=>r.kind==='deliverable' && include(r)).map(r=>[r.id,r.value]))
  const integrated=new Set<string>()
  // A count is a separate decision. Restore it in the checklist only after both approvals.
  for(const q of rows){
    if(q.kind!=='quantity'||!include(q)||!q.parent)continue
    const task=tasks.get(q.parent)
    const pair=qty.exec(q.value)
    if(!task)continue
    // A reviewer may reword the task. Never lose an approved child count on copy.
    const append=()=>{
      if(!task.toLowerCase().includes(q.value.toLowerCase()))
        tasks.set(q.parent!,task+' ('+q.label+': '+q.value+')')
    }
    if(task.toLowerCase().includes(q.value.toLowerCase())){integrated.add(q.id);continue}
    if(!pair||pair[0]!==q.value){append();continue}
    // Match whole words literally. Never compile a reviewer's wording as a pattern.
    const noun=pair[1]!.toLowerCase()
    const start=task.toLowerCase().indexOf(noun)
    const end=start+noun.length
    if(start>=0&&/\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+$/i.test(task.slice(0,start))){append();continue}
    if(start<0||/[\p{L}\p{N}]/u.test((task[start-1]??'')+(task[end]??''))){append();continue}
    const count=start===0?q.value[0]!.toUpperCase()+q.value.slice(1):q.value
    tasks.set(q.parent,task.slice(0,start)+count+task.slice(end))
    integrated.add(q.id)
  }
  return {tasks,integrated}
}

export function draftTaskNames(rows:Row[]) {
  return assembleTasks(rows,r=>r.status==='Confirmed').tasks
}

// A child can be in another status group. Never move it out of that group.
export function groupRelated(rows:Row[]){
  const ids=new Set(rows.map(r=>r.id))
  const children=new Map<string,Row[]>()
  const roots:Row[]=[]
  for(const row of rows){
    if(!row.parent||!ids.has(row.parent)){roots.push(row);continue}
    const group=children.get(row.parent)??[]
    group.push(row)
    children.set(row.parent,group)
  }
  return roots.flatMap(r=>[r,...(children.get(r.id)??[])])
}

export function clientPlan(rows: Row[]) {
  const {tasks,integrated}=assembleTasks(rows,r=>r.ready)
  const questions=topQuestions(rows)
  // A separate price quote doesn't make the main service ambiguous.
  const names=rows.filter(r=>r.kind==='deliverable'&&r.label!=='Separate quote').length>1
  const shown=rows.filter(r=>!integrated.has(r.id))
  const details=shown.flatMap((r,i)=>r.ready&&['constraint','exclusion','acceptance','scope','date','owner'].includes(r.kind)?[i]:[])
  const client:ClientCopy={
    brief: shown.map(row => {
      const label=decisionName(row)+(names&&row.parent&&tasks.has(row.parent)?' ('+tasks.get(row.parent)+')':'')
      // The same shortlist drives both outputs, including after an edit or withdrawal.
      // Keep disputed alternatives in the question list, out of the brief itself.
      const linked=questions.includes(row)&&!/(?:\bconflict\b|^access rules$)/i.test(row.label)
      const wording=tasks.get(row.id)??row.value
      const clientStatement=row.kind==='owner'&&row.label==='Client responsibility'&&
        /^(?:we|I)\b/i.test(wording)&&row.evidence.some(e=>e.quote.includes(wording))
      return {
        label,
        value: row.ready ? (clientStatement?'“'+wording+'”':wording) :
          linked?'To be confirmed — '+row.question.trim():'To be confirmed',
        section: !row.ready?'Pending decisions':row.kind==='exclusion'||row.label==='Deferred scope'?'Exclusions':'Agreed work'
      }
    }),
    checklist: [...tasks.values()],
    questions: questions.map(r=>r.question.trim())
  }
  return {client,details}
}

export function clientView(rows:Row[]){return clientPlan(rows).client}

export function instructions(client:ClientCopy,details:number[]){
  if(!client.checklist.length)return []
  return details.map(i=>{
    const entry=client.brief[i]!
    return entry.label+' — '+entry.value
  })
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
