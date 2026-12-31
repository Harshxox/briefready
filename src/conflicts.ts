import {deferred} from './intent.js'
import {relationshipWarnings} from './relationships.js'
import {days,quantity,when,measurementIssue,limitConflicts,countKey} from './checks.js'
import { action, handoff, assigned, date, bareDate } from './language.js'
import type { Evidence, Suggestion, Row, Source } from './model.js'

// The initial parser groups conflicts within the original request.
export interface Finding extends Suggestion {
  task?: Finding
  comparison?: { key:string, choice:string, label:string, ask:string }
}

const normal=(s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
function scopeKey(text:string) {
  return normal(text).replace(/^(?:we need |i need |please |it should |it must |you must |you should |the (?:site|app|website) (?:must|should) )/,'')
    .replace(/^(?:do not |don t |must not |should not |no |without |never |exclude |excluding |but not |not including |omit |leave out |avoid |out of scope )/,'')
    .replace(/^(?:include |use |enable |add |allow |support |accept |provide |implement |require |design |create |produce |build )/,'')
    .replace(action,'').trim()
    .replace(/^(?:a |an |any |the )/,'').replace(/ (?:are |is )?(?:not allowed|not required|not needed|excluded|required|allowed|needed|are excluded)$/,'')
    .replace(/s$/,'')
}
// Lightweight exclusion check. Report the collision without deciding which
// instruction wins. Unlinked replies can warn, but cannot change the brief.
function subject(text:string) {
  const key=scopeKey(text)
  if(/^(?:online payments?|payments? online)$/.test(key)||
    /^(?:(?:buyers?|customers?|users?|guests?) (?:have to|must|shall|can|should) )?(?:pay online|make (?:an )?online payment)(?: (?:before|after|when|at) .+)?$/.test(key))
    return 'online payment'
  return key
}
// Distinguish public viewing from restricted downloading of the same file.
function permission(text:string){
  const m=/\b(only (?:the )?[\p{L} -]{2,46}?|all (?:staff|users|employees)|everyone|anyone|everybody)\s+(?:can|may|must|should|(?:must|should|will) be able to|are allowed to)\s+(read|see|view|download|open|access|edit|approve|export|waive|delete|publish)\s+(.{1,120})$/iu.exec(text.trim())
  if(!m)return
  const target=normal(m[3]!).replace(/^(?:to |the |a |an )+/,'')
  const verb=m[2]!.toLowerCase()
  return {key:(/^(?:read|see|view|open|access)$/.test(verb)?'view':verb)+' '+target,
    restricted:/^only /i.test(m[1]!),who:m[1]!.replace(/^only /i,''),verb,target}
}
function accessGroups<T extends {value:string,kind:string,parent?:string|null}>(items:T[]){
  const groups=new Map<string,{item:T,rule:NonNullable<ReturnType<typeof permission>>}[]>()
  for(const item of items){
    if(item.kind==='exclusion')continue
    const rule=permission(item.value)
    if(!rule)continue
    // A pronoun can refer back to a single earlier object of the same action.
    const prefix=(item.parent??'')+'/'
    rule.key=prefix+rule.key
    const action=rule.key.split(' ')[0]!
    if(/^(?:them|it|this|that)$/.test(rule.target)){
      const candidates=[...groups.keys()].filter(k=>k.startsWith(action+' '))
      if(candidates.length===1)rule.key=candidates[0]!
    }
    const group=groups.get(rule.key)??[]
    group.push({item,rule})
    groups.set(rule.key,group)
  }
  return [...groups.values()].filter(group=>group.some(x=>x.rule.restricted)&&group.some(x=>!x.rule.restricted))
}

export function scopeWarnings(rows:Row[],sources:Source[]=[]){
  const active=rows.filter(r=>r.status==='Confirmed')
  const issues=relationshipWarnings(active)
  function warn(message:string,...items:Row[]){
    issues.push({message,ids:items.map(r=>r.id)})
  }
  const exclusions=new Map<string,Row>()
  const facts=new Map<string,{value:string,row:Row}>()
  function check(key:string,value:string,row:Row,message:string){
    const previous=facts.get(key)
    if(!previous)facts.set(key,{value,row})
    else if(previous.value!==value)warn(message,previous.row,row)
  }
  for(const row of active){
    if(row.kind==='exclusion'){
      const key=subject(row.value)
      if(key.length>1)exclusions.set(key,row)
    }
    const quotes=row.evidence.map(e=>e.quote)
    if(row.kind==='deliverable'&&quotes.length&&quotes.every(q=>deferred.test(q.trim().replace(/[.!?]+$/,''))))
      warn('This deliverable only has evidence for a future phase. Confirm current scope before copying.',row)
    const dates=days(row.value)
    if(dates.length&&!dates.every(d=>quotes.some(q=>days(q).includes(d))))
      warn('A calendar date is missing from the linked evidence.',row)
    if(row.kind==='date'){
      const value=when(row.value)
      const cited=quotes.map(when).filter(Boolean)
      if(/^(?:(?:final |delivery |due )?date|(?:delivery )?deadline)$/i.test(row.label)&&
        quotes.every(q=>handoff.test(q)||assigned.test(q))&&quotes.every(q=>/\b(?:materials?|data|files?|inputs?|scans?|assets?|content|photos?|speaker list|colour chart|color chart|logos?)\b/i.test(q)))
        warn('Check the delivery date. Its source describes a handoff of materials.',row)
      if(!dates.length&&value&&!cited.includes(value))
        warn('The date differs from its source. Check the linked action.',row)
      // A pilot, handoff, production window or independent task may differ.
      if(row.parent&&value&&/^(?:(?:final |delivery |due )?date|(?:delivery )?deadline)$/i.test(row.label))
        check('due/'+row.parent,value,row,'Two delivery dates disagree for the same item.')
    }
    if(row.kind==='quantity'||row.kind==='deliverable'){
      const q=quantity(row.value)
      const amount=q?.amount??(row.kind==='quantity'&&/^\d+$/.test(row.value)?row.value:'')
      if(amount){
        const counts=quotes.map(quantity).filter(x=>x&&(!q||x.noun===q.noun||row.kind==='quantity'))
        if((counts.length||row.kind==='quantity')&&!counts.some(x=>x?.amount===amount)&&
          !quotes.some(q=>countKey(q.trim().replace(/[.!?]$/,''))===amount))
          warn('The count differs from the linked evidence.',row)
        const parent=row.kind==='deliverable'?row.id:row.parent
        if(parent&&q)check('qty/'+parent+'/'+q.noun,amount,row,'The same deliverable has different counts.')
      }
    }
    if(row.kind==='constraint'||row.kind==='acceptance'){
      const problem=measurementIssue(quotes.join(' '),row.value)
      if(problem)warn(problem,row)
    }
  }
  for(const row of active){
    if(!['deliverable','feature','scope','constraint'].includes(row.kind))continue
    const other=exclusions.get(subject(row.value))
    if(other)warn('An agreed item also appears under exclusions.',other,row)
  }
  for(const group of limitConflicts(active))
    warn('The upper and lower limits cannot both be met.',...group)
  for(const group of accessGroups(active))
    warn('Access is both restricted and open for the same action.',...group.map(x=>x.item))
  const pending=exclusions.size>0&&sources.some(s=>s.active&&s.kind==='reply'&&
    s.text.split(/[.!;\n]+/).some(sentence=>!/\b(?:not|no|never|if|maybe|unless|without|avoid|exclude|don['’]t)\b|\?/i.test(sentence)&&
      exclusions.has(subject(sentence))))
  return {ids:[...new Set(issues.flatMap(issue=>issue.ids))],issues,pending}
}

export function checkConflicts(items:Finding[]):Finding[] {
  const blocked=new Set<Finding>()
  const issues:Finding[]=[]
  function conflict(group:Finding[],label:string,ask:string){
    const links:Evidence[]=[]
    const seen=new Set<string>()
    for(const item of group){
      blocked.add(item)
      for(const ref of item.links){
        const key=ref.start+':'+ref.quote.length
        if(!seen.has(key)){links.push(ref);seen.add(key)}
      }
    }
    const task=group[0]?.task
    const sameTask=task&&group.every(item=>item.task===task)
    // Split large evidence sets instead of dropping sources or exceeding the record limit.
    for(let n=0;n<links.length;n+=100) issues.push({
      label,kind:'constraint',value:'',flagged:true,question:ask,priority:100,...(sameTask?{task}:{}),links:links.slice(n,n+100)
    })
  }
  // Deduplicate extraction only. A reviewer can still create two identical
  // tasks deliberately. Merge evidence only within a single parent.
  const seen=new Map<string,Finding>()
  const active=items.filter(i=>{
    if(!i.value||i.flagged)return false
    if(i.kind==='deliverable'||i.kind==='date')return true
    const value=i.kind==='quantity'?i.value.replace(/^\S+/,countKey):i.value
    const key=[i.kind,i.label,i.task?items.indexOf(i.task):-1,value.trim().toLowerCase()].join('|')
    const prior=seen.get(key)
    if(!prior){seen.set(key,i);return true}
    if(prior.links.length+i.links.length>100)return true
    prior.links.push(...i.links.filter(e=>!prior.links.some(p=>p.id===e.id&&p.start===e.start&&p.quote===e.quote)))
    blocked.add(i)
    return false
  })
  for(const group of limitConflicts(active))
    conflict(group,'Measurement conflict','The stated limits cannot both be met. Which range should apply, including the endpoints?')
  for(const entries of accessGroups(active)){
    const group=entries.map(x=>x.item)
    const a=entries.find(x=>x.rule.restricted)!.rule
    const b=entries.find(x=>!x.rule.restricted)!.rule
    const managers=/^managers$/i.test(a.who)&&/^all staff$/i.test(b.who)
    const ask=group.length===2?'Who should be allowed to '+a.verb+' '+(/^(?:it|this|them|these|that)$/.test(a.target)?'':'the ')+a.target+' — only '+a.who+' or '+b.who.toLowerCase()+'?':
      'What should each group receive or be allowed to see?'
    conflict(group,'Access rules',managers?'What should managers receive, and what should other staff receive?':ask)
  }

  const groups=new Map<string,Finding[]>()
  const scopes=new Map<string,Finding[]>()
  function push(map:Map<string,Finding[]>,key:string,item:Finding){
    const list=map.get(key)??[]
    list.push(item)
    map.set(key,list)
  }
  for(const item of active){
    if(item.comparison)push(groups,item.comparison.key,item)
    if(['exclusion','feature','scope','deliverable','constraint'].includes(item.kind)){
      const key=subject(item.value)
      if(key.length>1) push(scopes,key,item)
    }
  }
  for(const group of groups.values()){
    const {label,ask}=group[0]!.comparison!
    if(new Set(group.map(i=>i.comparison!.choice)).size>1){
      const dates=label==='Deadline conflict'?group.map(i=>
        (date.exec(i.value)?.[0]??bareDate.exec(i.value)?.[0])?.replace(/^(?:due |deadline |by |on |is )+/i,'')):[]
      const question=dates.length===2&&dates.every(Boolean)
        ?'Which deadline applies to this work — “'+dates[0]+'” or “'+dates[1]+'”?' : ask
      conflict(group,label,question)
    }else if(label==='Deadline conflict'&&group.length>1&&group[0]?.task&&group.every(i=>i.task===group[0]!.task)){
      // Equivalent spellings belong to one decision. Preserve both sources.
      const first=group[0]!
      for(const item of group.slice(1)){
        if(first.links.length+item.links.length>100)break
        const extra=item.links.filter(e=>!first.links.some(link=>link.id===e.id&&link.start===e.start&&link.quote===e.quote))
        first.links.push(...extra)
        blocked.add(item)
      }
    }
  }
  for(const group of scopes.values()){
    if(group.some(i=>i.kind==='exclusion') && group.some(i=>i.kind!=='exclusion')){
      const subject=group.find(i=>i.kind!=='exclusion')!.value.replace(/^(?:include|add|allow|accept|support|use) /i,'')
      conflict(group,'Scope conflict','Should we include “'+subject.slice(0,80)+'” or leave it out?')
    }
  }
  return [...issues.filter(i=>!i.task||!blocked.has(i.task)),...items.filter(i=>!blocked.has(i)&&!(i.task&&blocked.has(i.task)))]
}
