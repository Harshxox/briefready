import {clauses,isReference,untrusted} from './clauses.js'
import {countKey} from './checks.js'
import type {Row,Span} from './model.js'

const counts=/\b(?:\d+(?:[,.]\d+)*|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|fifty|hundred)\b/gi
const contact=/^(?:please )?(?:send|direct|forward|route) (?:any |all )?(?:questions|queries|enquiries|inquiries|feedback) to\b/i

// A link is a location, not proof that every detail survived extraction.
// Run on private request text only. Never copy the diagnostics into a brief.
export function coverage(text:string,rows:Row[]){
  const issues:{span:Span,reason:string,rowId?:string}[]=[]
  const linked=rows.flatMap(row=>row.evidence.filter(e=>e.id==='request').map(span=>({row,span})))
  let total=0
  const seen=new Set<number>()
  function check(start:number,quote:string){
    if(seen.has(start))return
    seen.add(start)
    total++
    const end=start+quote.length
    const span={id:'request',quote,start,end}
    const relevant=linked.filter(x=>x.span.start<end&&x.span.end>start)
    const generic=relevant.find(x=>x.row.label==='Scope to review'&&x.row.status==='Unclear')
    if(!relevant.length){
      issues.push({span,reason:'No active decision links to this passage.'})
      return
    }
    if(generic&&!relevant.some(x=>x.row.status==='Confirmed')){
      issues.push({span,reason:'The request still needs a specific decision.',rowId:generic.row.id})
      return
    }
    const values=relevant.flatMap(x=>x.row.status==='Confirmed'?[x.row.value]:[])
    const recorded=new Set(values.flatMap(value=>Array.from(value.matchAll(counts),m=>countKey(m[0]))))
    for(const n of quote.matchAll(counts)){
      const at=start+n.index
      if(recorded.has(countKey(n[0]))||relevant.some(x=>x.row.status==='Unclear'&&x.span.start<=at&&x.span.end>=at+n[0].length))continue
      issues.push({span,reason:'Check the number “'+n[0]+'”. It is missing from the linked decisions.',rowId:relevant[0]!.row.id})
      return
    }
  }
  for(const c of clauses(text)){
    if(untrusted(c.quote)||contact.test(c.quote)||isReference(c.quote)||isReference(c.context?.quote??''))continue
    check(c.start,c.quote)
    if(c.shared)check(c.shared.start,c.shared.quote)
  }
  return {total,covered:total-issues.length,issues}
}
