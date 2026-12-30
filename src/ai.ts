import {kinds,requireThat,textAllowed} from './model.js'
import type {Source,Row,Kind,Status,Suggestion,Evidence} from './model.js'
import {screen,verifyMaskedQuote} from './screen.js'
import {clauses,isReference} from './clauses.js'
import {tentative,exclusion,handoff,assigned} from './language.js'
import {questionKey} from './client.js'

export type Proposal = {
  field:Suggestion
  status:Status
  duplicate:boolean
  caution:string
  related:string
}
const fields=['kind','label','value','question','priority','flagged','links']
function exact(value:unknown,keys:string[]):value is Record<string,unknown>{
  return Boolean(value&&typeof value==='object'&&!Array.isArray(value)
    &&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k)))
}
const norm=(s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()

// Topic overlap is a hint only. A date for one deliverable may differ from another.
const topics=[
  /\bfile (?:types?|formats?|extensions?)\b/i,
  /\b(?:deadlines?|due dates?|delivery dates?|when .{0,45}(?:due|deliver\w*|ready))\b/i,
  /\b(?:budget|spending limit|cost limit|price cap)\b/i,
  /\b(?:who .{0,40}(?:approve|sign off)|final approver|approval authority)\b/i,
  /\b(?:who .{0,40}(?:view|access|read)|access rights|permissions)\b/i,
  /\b(?:reference (?:materials?|links?|examples?)|examples? .{0,35}(?:like|follow|avoid))\b/i
]

// Never trust a browser response, even from our own gateway. Recompute offsets
// against the unchanged original and use only exact quotes for positive wording.
export function reviewSuggestions(source:Source,rows:Row[],result:unknown):Proposal[]{
  requireThat(exact(result,['suggestions'])&&Array.isArray(result.suggestions)
    &&result.suggestions.length<=16,'INVALID_FIELD')
  const context=clauses(source.text)
  const used=new Set<string>()
  const questions=rows.filter(r=>r.status!=='Confirmed'&&r.question).map(r=>r.question)
  return result.suggestions.map((item:unknown)=>{
    requireThat(exact(item,fields)&&kinds.includes(item.kind as Kind)&&textAllowed(item.label,80)
      &&typeof item.value==='string'&&item.value.length<=700&&typeof item.question==='string'
      &&item.question.length<=300&&typeof item.flagged==='boolean'&&typeof item.priority==='number'
      &&Number.isInteger(item.priority)&&item.priority>=0&&item.priority<=100
      &&Array.isArray(item.links)&&item.links.length<=1,'INVALID_FIELD')
    const {label,priority}=item,kind=item.kind as Kind
    let question=item.question, value=item.value, flagged=item.flagged, caution=''
    const links:Evidence[]=[]
    requireThat(![label,question,value].some(v=>screen(v).count||/\[(EMAIL|IDENTIFIER|PHONE|LINK)\]/i.test(v)),'INVALID_FIELD')
    if(!item.links.length){
      requireThat(!flagged&&!value&&question.endsWith('?'),'INVALID_FIELD')
    }else{
      const ref:unknown=item.links[0]
      requireThat(exact(ref,['id','start','quote'])&&ref.id==='request'&&typeof ref.start==='number'
        &&textAllowed(ref.quote,700)&&!screen(ref.quote).count,'INVALID_EVIDENCE')
      const span=verifyMaskedQuote(source,{id:'request',quote:ref.quote,start:ref.start})
      requireThat(flagged?(!value&&question.endsWith('?')):(value===span.quote&&!question),'INVALID_FIELD')
      links.push(span)
      const surrounding=context.filter(c=>c.start<span.end&&span.start<c.start+c.quote.length)
      const wording=surrounding.map(c=>(c.heading+' '+c.quote).trim()).join(' ')
      const example=surrounding.some(c=>isReference(c.quote)||isReference(c.context?.quote??''))
      const negative=exclusion.test(wording)||surrounding.some(c=>/exclusions?|out of scope|not included/i.test(c.heading))
      const uncertain=rows.some(r=>r.status==='Unclear'&&r.evidence.some(e=>
        e.id==='request'&&e.start<span.end&&span.start<e.end))
      if(!flagged){
        if(example)caution='An example cannot confirm scope.'
        else if(tentative.test(wording)||uncertain||!surrounding.length)caution='The source may be conditional or unclear.'
        else if(negative!==(kind==='exclusion')||(negative&&!exclusion.test(value)))caution='Check whether this work was excluded.'
        else if((handoff.test(wording)||assigned.test(wording))&&kind!=='owner')caution='Check who is responsible and which action the date belongs to.'
        if(caution){
          flagged=true;value=''
          question='Could you clarify the requirement for '+label+'?'
        }
      }
    }
    const status:Status=!links.length?'Missing':flagged?'Unclear':'Confirmed'
    const key=question?'question|'+questionKey(question):[kind,status,norm(value)].join('|')
    const duplicate=used.has(key)||rows.some(r=>
      (!!question&&questionKey(r.question)===questionKey(question))||
      (kind===r.kind&&(
        (!!value&&norm(value)===norm(r.value))||
        (status==='Missing'&&r.status==='Missing'&&norm(label)===norm(r.label))||
        (status===r.status&&links.some(l=>r.evidence.some(e=>e.id===l.id&&
          e.start<=l.start&&e.end>=l.start+l.quote.length)))
      )))
    used.add(key)
    let related=''
    if(question&&!duplicate){
      const matches=topics.filter(topic=>topic.test(question))
      related=questions.find(q=>matches.some(topic=>topic.test(q)))??''
      questions.push(question)
    }
    return {status,duplicate,caution,related,field:{kind,label,value,links,flagged,question,priority}}
  })
}

type RequestText=Readonly<{id:'request',text:string}>
export class AIError extends Error {}
export async function requestSuggestions(payload:RequestText,signal:AbortSignal,send:typeof fetch=fetch){
  const response=await send('/api/suggestions',{
    method:'POST',mode:'same-origin',credentials:'omit',redirect:'error',cache:'no-store',
    referrerPolicy:'strict-origin',signal,
    headers:{'Content-Type':'application/json','X-BriefReady-Consent':'once'},
    body:JSON.stringify({id:payload.id,text:payload.text})
  })
  if(!response.ok){
    const category=({403:'consent',408:'timeout',413:'size',422:'restricted',429:'quota',
      502:'invalid',504:'timeout'} as Record<number,string>)[response.status]
    throw new AIError(category??'offline')
  }
  if(!response.headers.get('content-type')?.startsWith('application/json')||!response.body)throw new AIError('invalid')
  const reader=response.body.getReader()
  const decoder=new TextDecoder('utf-8',{fatal:true})
  let size=0,body=''
  while(true){
    const part=await reader.read()
    if(part.done)break
    size+=part.value.byteLength
    if(size>65536){await reader.cancel();throw new AIError('invalid')}
    body+=decoder.decode(part.value,{stream:true})
  }
  try{return JSON.parse(body+decoder.decode()) as unknown}
  catch{throw new AIError('invalid')}
}
