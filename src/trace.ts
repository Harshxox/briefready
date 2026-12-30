import type {Kind, Row, Source} from './model.js'
import {clientView} from './client.js'

type Selection={start:number,quote:string}
export type Mapping=Selection & (
  {mode:'answer'|'support',fieldId:string} |
  {mode:'create',label:string,kind:Kind,parent:string|null}
)
export type Change =
  | {type:'link',sourceId:string,mappings:Mapping[]}
  | {type:'replace',sourceId:string,text:string,mappings:Mapping[]}
  | {type:'withdraw',sourceId:string}
  | {type:'cancel',fieldId:string}

export function sourceName(sources:Source[],id:string){
  const index=sources.findIndex(s=>s.id===id)
  if(index<0)return 'Unknown source'
  return index===0?'Original request':'Client reply '+index
}

export function groupDecisions(rows:Row[]){
  const children=new Map<string,Row[]>()
  const tasks:Row[]=[], general:Row[]=[]
  for(const row of rows){
    if(row.parent){
      const list=children.get(row.parent)??[]
      list.push(row)
      children.set(row.parent,list)
    }else if(row.kind==='deliverable')tasks.push(row)
    else general.push(row)
  }
  return {general,tasks:tasks.map(task=>({task,details:children.get(task.id)??[]}))}
}

// Static recovery questions are used only when an originally confirmed field had no question.
const recovery:Record<Kind,string>={
  owner:'Who is responsible for this work?',
  date:'When is this work due?',
  scope:'Which parts of this work are in scope?',
  exclusion:'Which items should be left out?',
  quantity:'How many items are needed?',
  acceptance:'What will count as complete?',
  feature:'Which feature should be included?',
  deliverable:'What should we deliver?',
  constraint:'What limits apply to this work?'
}
export const recoveryQuestion=(kind:Kind)=>recovery[kind]

type Effect='removed'|'reopened'|'retained'|'review'|'held'|'updated'|'added'
export interface ImpactItem {
  id:string
  name:string
  parent:string
  effect:Effect
  previous:string
  next:string
  oldQuotes:number
  newQuotes:number
  addedQuotes:string[]
  question:string
}

function effectOf(old:Row|undefined,next:Row|undefined):Effect|null{
  if(!next)return 'removed'
  if(!old)return 'added'
  if(old.status!=='Missing'&&next.status==='Missing')return 'reopened'
  if(old.ready&&!next.ready&&next.reviewed)return 'held'
  if(old.revision===next.revision&&old.ready===next.ready)return null
  if(old.ready&&next.ready&&next.evidence.length<old.evidence.length)return 'retained'
  if(next.status==='Confirmed'&&!next.reviewed)return 'review'
  return 'updated'
}

export function describeImpact(before:Row[],after:Row[]){
  const prior=new Map(before.map(r=>[r.id,r]))
  const future=new Map(after.map(r=>[r.id,r]))
  const items:ImpactItem[]=[]
  let unchanged=0
  for(const id of new Set([...prior.keys(),...future.keys()])){
    const old=prior.get(id), next=future.get(id)
    const effect=effectOf(old,next)
    if(!effect){unchanged++;continue}
    const row=next??old!
    const parent=row.parent&&(prior.get(row.parent)??future.get(row.parent))
    items.push({
      id,name:row.label,parent:parent?parent.value||parent.label:'',effect,
      previous:old?.value??'',next:next?.value??'',
      oldQuotes:old?.evidence.length??0,newQuotes:next?.evidence.length??0,
      addedQuotes:(next?.evidence??[]).filter(e=>!old?.evidence.some(prev=>
        e.id===prev.id&&e.start===prev.start&&e.end===prev.end)).map(e=>e.quote),
      question:row.status==='Confirmed'?'':row.question
    })
  }
  const previous=clientView(before),next=clientView(after)
  // Two distinct deliverables may have identical checklist wording.
  const difference=(left:string[],right:string[])=>{
    const remaining=new Map<string,number>()
    for(const s of right)remaining.set(s,(remaining.get(s)??0)+1)
    return left.filter(s=>{
      const count=remaining.get(s)??0
      if(!count)return true
      remaining.set(s,count-1)
      return false
    })
  }
  const delta=(old:string[],current:string[])=>({
    leaving:difference(old,current),entering:difference(current,old)
  })
  return {items,unchanged,questions:delta(previous.questions,next.questions),
    checklist:delta(previous.checklist,next.checklist)}
}
