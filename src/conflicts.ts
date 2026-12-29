import { action } from './language.js'
import type { Evidence, Suggestion } from './model.js'

// Relationships are local to a single pasted request. Replies are reviewed separately.
export interface Finding extends Suggestion {
  task?: Finding
  comparison?: { key:string, choice:string, label:string, ask:string }
}

const normal=(s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
function scopeKey(text:string) {
  return normal(text).replace(/^(?:we need |i need |please |it should |it must |you must |you should |the (?:site|app|website) (?:must|should) )/,'')
    .replace(/^(?:do not |don t |must not |should not |no |without |never |exclude |avoid |out of scope )/,'')
    .replace(/^(?:include |use |enable |add |allow |support |accept |provide |implement |require |design |create |produce |build )/,'')
    .replace(action,'').trim()
    .replace(/^(?:a |an |any |the )/,'').replace(/ (?:are |is )?(?:not allowed|not required|not needed|excluded|required|allowed|needed|are excluded)$/,'')
    .replace(/s$/,'')
}
const numbers:Record<string,string>={one:'1',two:'2',three:'3',four:'4',five:'5',six:'6',seven:'7',eight:'8',nine:'9',ten:'10'}
export function countKey(count:string){return numbers[count.toLowerCase()]??count.toLowerCase().replace(/,/g,'')}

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
  const active=items.filter(i=>i.value&&!i.flagged)
  const permissions=active.filter(i=>/\b(?:access|read|see|view|download|open)\b/i.test(i.value))
  const restricted=permissions.filter(i=>/\bonly\b/i.test(i.value))
  const universal=permissions.filter(i=>/\b(?:all staff|everyone|anyone|everybody|all users|all employees)\b/i.test(i.value))
  const target=(s:string)=>normal(s).split(/\b(?:read|view|see|access|open|download)\b/).at(-1)!
    .trim().replace(/^(?:to |the |a |an )+/,'').replace(/^(?:it|this|that|them)$/,'')
  const clashes=new Set<Finding>()
  for(const a of restricted) for(const b of universal){
    if(a===b||a.kind==='exclusion'||b.kind==='exclusion') continue
    const x=target(a.value),y=target(b.value)
    if(x&&y&&x!==y)continue
    clashes.add(a);clashes.add(b)
  }
  if(clashes.size>1){
    const group=[...clashes]
    const managers=group.some(i=>/\bonly managers\b/i.test(i.value))&&group.some(i=>/\ball staff\b/i.test(i.value))
    conflict(group,'Access rules',managers?'What should managers receive, and what should other staff receive?':'What should each group receive or be allowed to see?')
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
      const key=scopeKey(item.value)
      if(key.length>1) push(scopes,key,item)
    }
  }
  for(const group of groups.values()){
    const {label,ask}=group[0]!.comparison!
    if(new Set(group.map(i=>i.comparison!.choice)).size>1)conflict(group,label,ask)
  }
  for(const group of scopes.values()){
    if(group.some(i=>i.kind==='exclusion') && group.some(i=>i.kind!=='exclusion')){
      const subject=group.find(i=>i.kind!=='exclusion')!.value.replace(/^(?:include|add|allow|accept|support|use) /i,'')
      conflict(group,'Scope conflict','Should we include “'+subject.slice(0,80)+'” or leave it out?')
    }
  }
  return [...issues.filter(i=>!i.task||!blocked.has(i.task)),...items.filter(i=>!blocked.has(i)&&!(i.task&&blocked.has(i.task)))]
}
