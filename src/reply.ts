import type {Kind,Row,Source} from './model.js'
import {reviewSuggestions} from './ai.js'
import {clauses,isReference,untrusted} from './clauses.js'
import {deferred} from './intent.js'
import {assigned,date,exclusion,handoff,tentative} from './language.js'
import {screen} from './screen.js'

type Topic='delivery'|'format'|'access'|'input'|'speed'|'tone'|'decision'|'cost'|'payment'|'work'|'other'
type Answer={kind:Kind,label:string,topic:Topic}
export type Match=Answer & {quote:string,start:number,target:string,checked:boolean,warning:string,origin:'Gemini'|'Local'}
const formats=/\b(?:pdfs?|docx?|pngs?|jpe?gs?|svgs?|xlsx?|csv|pptx?|wav|mp[34]|html|epub|webp)\b/i
const clean=(v:string)=>v.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
const words=(v:string)=>new Set(clean(v).split(' ').filter(w=>w.length>2&&
  !/^(?:the|for|and|can|only|will|are|how|should|must|our|this|that|please|need|have|when|what|deliver|send|approved|approval|provide|files?|before|after|due|which|final|use|add|include|you|your|with|date|from|within)$/.test(w)))
function overlap(a:string,b:string){
  const pool=words(a)
  return [...words(b)].filter(w=>pool.has(w)).length
}

function describe(text:string,ai?:Answer):Answer|undefined{
  const result=(topic:Topic,kind:Kind,label:string):Answer=>({topic,kind,label})
  if(exclusion.test(text))return result('other','exclusion','Exclusion')
  if(handoff.test(text)||assigned.test(text))return result('input','owner','Client responsibility')
  if(/\b(?:within|under|less than|at most|in) \d+ (?:milli)?(?:seconds?|minutes?|ms)\b/i.test(text))
    return result('speed','acceptance','Response time')
  if(date.test(text)||/^(?:\d{1,2} (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(text))
    return result('delivery','date','Delivery date')
  if(/\b(?:approved|confirmed|signed off|go ahead with)\b/i.test(text))return result('decision','scope','Scope decision')
  if(formats.test(text))return result('format','constraint','Delivery format')
  if(/\b(?:voice|tone|sounds?|conversational|colou?rs?|palette|style|theme)\b/i.test(text))return result('tone','acceptance','Style')
  if(/\b(?:view|access|read|see|can edit|permission)\b/i.test(text))return result('access','constraint','Access rules')
  if(/\b(?:stripe|razorpay|paypal|upi|cards?|bank transfer|cash on delivery|payment gateway)\b/i.test(text))
    return result('payment','constraint','Payment method')
  if(/\b(?:budget|price|cost limit)\b/i.test(text))return result('cost','constraint','Budget')
  if(/^(?:please )?(?:add|create|include|build|produce|design|prepare|deliver|supply|make)\s+\S+/i.test(text))
    return result('work',ai?.kind==='feature'?'feature':'deliverable','Additional work')
  return ai
}

function fits(row:Row,answer:Answer){
  const q=row.label+' '+row.question
  switch(answer.topic){
    case 'delivery':return row.kind==='date'&&!/handoff|eligibility|responsibility|conflict/i.test(q)
    case 'format':return /(?:file|delivery|output|document|report) (?:type|format)/i.test(q)||row.kind==='constraint'&&formats.test(row.value)
    case 'input':return /source material|who .{0,30}(?:supply|provide|share)|client input/i.test(q)
    case 'speed':return /\b(?:quick|quickly|fast|speed|latency|response time|how soon)\b/i.test(q)
    case 'tone':return /audio tone|style|colou?r|theme|voice|modern|warm|look and feel/i.test(q)
    case 'access':return /access|who .*(?:view|read|see)|permissions/i.test(q)
    case 'decision':return row.label==='Conditional request'
    case 'payment':return /payment|gateway|how .*pay/i.test(q)
    case 'cost':return /budget|cost limit|price cap/i.test(q)
    case 'work':return row.label==='Deliverable'&&row.status==='Missing'
    default:return row.kind===answer.kind&&answer.kind!=='exclusion'&&answer.kind!=='deliverable'
  }
}

// Model labels are hints. Resolve IDs on this device and use the complete
// clause as evidence, even when the model returned a narrower fragment.
export function replyMatches(source:Source,rows:Row[],data?:unknown):Match[]{
  const ai=data===undefined?[]:reviewSuggestions({...source,id:'request',kind:'request'},[],data)
  const matches:Match[]=[]
  const seen=new Set<string>()
  const owners=new Map(rows.map(r=>[r.id,r.value]))
  for(const c of clauses(source.text)){
    const {start,quote}=c
    const text=quote.replace(/[.!]+$/,'').trim()
    if(!text||quote.length>700||quote.includes('?')||untrusted(quote)||screen(quote).count||
      tentative.test(quote)||isReference(quote)||isReference(c.context?.quote??'')||deferred.test(text)||
      /(?:reference|assumption|example|exclusion|out of scope|not included)/i.test(c.heading)||
      /\b(?:might|unsure|either|or|possibly|can wait|next phase|not yet|to confirm|not approved)\b/i.test(text)||
      seen.has(clean(text))||rows.some(r=>r.status==='Confirmed'&&clean(r.value)===clean(text)))continue
    const hints=ai.filter(p=>p.field.links.some(e=>e.start>=start&&e.start+e.quote.length<=start+quote.length))
    if(hints.some(p=>p.status!=='Confirmed'||p.caution))continue
    const field=hints[0]?.field
    const answer=describe(text,field&&{kind:field.kind,label:field.label,topic:'other'})
    if(!answer||/^(?:yes|no|ok|sure|fine|agreed|approved|confirmed|go ahead|that one|same as before)$/i.test(text))continue
    seen.add(clean(text))
    const candidates=rows.filter(r=>fits(r,answer))
    const options=candidates.filter(r=>r.status!=='Confirmed').map(row=>({
      row,score:overlap(text+' '+(field?.label??''),[row.question,...row.evidence.map(e=>e.quote),owners.get(row.parent??'')].join(' '))
    })).sort((a,b)=>b.score-a.score)
    const best=options[0]
    const uncertain=best&&(options[1]?.score===best.score||
      (!best.score&&['decision','other'].includes(answer.topic)))
    const conflict=rows.some(r=>r.status==='Confirmed'&&(r.kind==='exclusion')!==(answer.kind==='exclusion')&&overlap(text,r.value)>0)
    const existing=candidates.filter(r=>r.status==='Confirmed'&&
      (['delivery','cost','format'].includes(answer.topic)||overlap(text,r.value)>0))
    const previous=!best&&existing.length===1&&['delivery','cost','format','access','payment'].includes(answer.topic)
      ?existing[0]:undefined
    const warning=conflict?'Check against an existing inclusion or exclusion.':
      uncertain?'More context is needed. Choose the matching decision.':
      !best&&existing.length?'A related decision exists. Compare both before changing it.':''
    matches.push({...answer,quote,start,target:uncertain?'':best?.row.id??previous?.id??'',checked:!warning,warning,origin:field?'Gemini':'Local'})
  }
  for(const m of matches){
    if(m.target&&matches.some(other=>other!==m&&other.target===m.target)){
      m.checked=false
      m.warning='Multiple answers match this decision. Select one or link manually.'
    }
  }
  return matches
}
