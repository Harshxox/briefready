import {kinds,requireThat,textAllowed} from './model.js'
import type {Source,Row,Kind,Status,Suggestion,Evidence} from './model.js'
import {screen,verifyMaskedQuote} from './screen.js'
import {clauses,isReference} from './clauses.js'
import {tentative,exclusion,handoff,assigned} from './language.js'
import {approvalTiming,isBusinessRule} from './intent.js'
import {operations} from './operations.js'
import {questionTopic} from './decisionQuestions.js'
import {questionKey} from './client.js'

export type Proposal = {
  field:Suggestion & {question:string}
  status:Status
  duplicate:boolean
  caution:string
  related:string
  replaceId:string|undefined
  previousKind?:Kind
  localFollowup:boolean
}
const fields=['kind','label','value','question','priority','flagged','links']
function exact(value:unknown,keys:string[]):value is Record<string,unknown>{
  return Boolean(value&&typeof value==='object'&&!Array.isArray(value)
    &&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k)))
}
const norm=(s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()

const speedQuestion=(s:string)=>/\b(?:how (?:quickly|soon|fast)|latency|maximum delay|seconds|response time|time limit)\b/i.test(s)
function alreadyAnswered(rows:Row[],question:string){
  if(!question)return false
  const facts=rows.filter(r=>r.status==='Confirmed')
  if(/\bwho .{0,40}(?:supply|provide|share|deliver)\b/i.test(question)){
    const subjects=/\b(?:content|material|files?|data|copy|scripts?|readings?|photos?|images?|assets?|text)\b/gi
    const tokens=question.toLowerCase().match(subjects)??[]
    return facts.some(r=>r.kind==='owner'&&tokens.some(t=>r.value.toLowerCase().includes(t)))
  }
  if(/\bwho .{0,35}(?:access|view|see)\b/i.test(question)&&/dashboard/i.test(question))
    return facts.some(r=>/show .+only their own/i.test(r.value))
  if(/\b(?:which|what) (?:file |delivery |output )?(?:formats?|file types?)\b/i.test(question)&&
    !/other|additional|also|besides|apart from|source|input/i.test(question)){
    const tasks=facts.filter(r=>r.kind==='deliverable')
    return facts.some(r=>r.kind==='constraint'&&/\b(?:pdf|docx|wav|mp3|csv|xlsx|svg|png)\b/i.test(r.value)&&
      (tasks.length===1||tasks.some(t=>t.id===r.parent&&/\b(?:report|guide|manual|spots?|audio|document)\b/i.exec(t.value)?.some(w=>question.toLowerCase().includes(w.toLowerCase())))))
  }
  if(/^(?:when is (?:the |our )?(?:first |final )?delivery due|what is the (?:delivery |project )?deadline)\?$/i.test(question))
    return facts.filter(r=>r.kind==='deliverable').length===1&&facts.some(r=>r.label==='Delivery date')
  return false
}

// Topic overlap is a hint only. A date for one deliverable may differ from another.
const topics=[
  /\bfile (?:types?|formats?|extensions?)\b/i,
  /\b(?:deadlines?|due dates?|delivery dates?|when .{0,45}(?:due|deliver\w*|ready))\b/i,
  /\b(?:budget|spending limit|cost limit|price cap)\b/i,
  /\b(?:who .{0,40}(?:approve|sign off)|final approver|approval authority)\b/i,
  /\b(?:who .{0,40}(?:view|access|read)|access rights|permissions)\b/i,
  /\b(?:reference (?:materials?|links?|examples?)|examples? .{0,35}(?:like|follow|avoid))\b/i
]

// A quote can link several facts. Only offer to reword an identifiable, open
// decision. Keep the original record, source spans, parent and priority.
function alternative(rows:Row[],link:Evidence|undefined,question:string){
  if(!question)return
  const matches=rows.filter(r=>{
    if(r.status==='Confirmed'||!r.question)return false
    if(link){
      if(r.status!=='Unclear'||!r.evidence.some(e=>e.id===link.id&&
        e.start<link.start+link.quote.length&&link.start<e.end))return false
      const topic=questionTopic(question)
      if(topic&&topic===questionTopic(r.question))return true
      if(r.label==='Access rules')return /\b(?:view|see|access|allowed|read|directors|staff|permission|download|export|edit|delete|publish|waive)\b/i.test(question)
      if(r.label==='Deadline conflict'||r.label==='Timing')return /\b(?:due|dates?|timing|deadline|when|milestone)\b/i.test(question)
      if(r.label==='Audio tone'&&/\b(?:sound|tone|voice|warm|sonic)\b/i.test(question))return true
      if(/^Meaning of .(?:quick|fast|quickly)/i.test(r.label)&&speedQuestion(question))return true
      if(r.label==='Quantity conflict')return /\b(?:how many|count|quantity|amount|number of)\b/i.test(question)
      if(r.label==='Conditional request')return /\b(?:approv\w*|includ\w*|add|scope|want|need|later|require\w*|should|optional)\b/i.test(question)
      return r.label.startsWith('Meaning of ')&&r.evidence.some(e=>norm(question).split(' ').includes(norm(e.quote)))
    }
    if(/^Meaning of .(?:quick|fast|quickly)/i.test(r.label)&&speedQuestion(question)&&/notification/i.test(question))return true
    if(r.label==='Access rules'&&r.status==='Unclear'&&!rows.some(x=>x!==r&&x.label==='Access rules'))
      return /\b(?:view|access|allowed|read|permission)\b/i.test(question)&&
        /\b(?:who|which roles?|which users?|which groups?)\b/i.test(question)
    if(r.status!=='Missing'||rows.filter(x=>x.kind==='deliverable').length!==1)return false
    const topic=questionTopic(question)
    if(topic&&topic===questionTopic(r.question))return true
    if(r.label==='Delivery format')return /\b(?:file|output|delivery|report) (?:types?|formats?)\b/i.test(question)
    if(r.label==='Exact launch date')return /\b(?:date|deadline|when)\b/i.test(question)&&/\b(?:launch|go live|go-live)\b/i.test(question)
    if(r.label==='Request method')return /\b(?:how|channel|method|via)\b/i.test(question)&&/\b(?:request|order|book|reserve)\w*\b/i.test(question)
    return false
  })
  return matches.length===1?matches[0]:undefined
}

// An unparsed whole clause is different from a genuine ambiguity. Only a
// reviewer can accept a new interpretation. Never replace edited/approved work,
// dependencies, a different occurrence or a narrower selection from the quote.
function correction(rows:Row[],link:Evidence,kind:Kind){
  const matches=rows.filter(r=>r.revision===1&&!r.reviewed&&!r.parent&&r.evidence.length===1&&
    r.evidence[0]!.id===link.id&&r.evidence[0]!.start===link.start&&norm(r.evidence[0]!.quote)===norm(link.quote))
  if(matches.length!==1)return
  const row=matches[0]!
  if(row.label==='Scope to review'&&row.status==='Unclear'&&row.kind==='scope')return row
  if(row.status!=='Confirmed'||row.kind===kind||norm(row.value)!==norm(link.quote))return
  if(!['Feature','Constraint'].includes(row.label)||!['constraint','feature'].includes(row.kind))return
  if(kind==='deliverable'&&/\b(?:separate|standalone|file|export|csv|xlsx|pdf|document|dataset|archive|register|deliverable|report|package|spreadsheet)\b/i.test(link.quote))return row
  if(kind==='acceptance'&&/\b(?:under|within|at most|at least|passes?|maximum|minimum)\b/i.test(link.quote))return row
}

// One model quote may join an instruction and its exclusion. Suppress a
// generic polarity warning only when the visible confirmed spans account
// for every word except conjunctions. Never merge or approve the two facts.
function coveredSplit(rows:Row[],link:Evidence,source:string){
  const end=link.start+link.quote.length
  const spans=rows.filter(r=>r.status==='Confirmed'&&r.revision===1).flatMap(r=>
    r.evidence.filter(e=>e.id===link.id&&e.start<end&&e.end>link.start)
      .map(e=>({start:e.start,end:e.end,negative:r.kind==='exclusion'})))
  if(!spans.some(e=>e.negative)||!spans.some(e=>!e.negative))return false
  let cursor=link.start
  const words=(a:number,b:number)=>norm(source.slice(a,b)).replace(/\b(?:and|but|however)\b/g,'').trim()
  for(const span of spans.sort((a,b)=>a.start-b.start)){
    if(span.start>cursor&&words(cursor,span.start))return false
    cursor=Math.max(cursor,span.end)
  }
  return cursor>=end||!words(cursor,end)
}

function coveredFact(rows:Row[],link:Evidence,kind:Kind,openQuestion:boolean){
  const quote=norm(link.quote)
  return rows.some(r=>r.status==='Confirmed'&&r.evidence.some(e=>{
    if(e.id!==link.id)return false
    if(!openQuestion&&r.kind==='deliverable'&&link.start<e.end&&link.start+link.quote.length>e.start
      &&quote.replace(/^(?:and|plus) /,'')===norm(e.quote)&&
      (kind==='deliverable'||kind==='feature'&&rows.some(q=>q.kind==='quantity'&&q.parent===r.id&&q.status==='Confirmed')))return true
    if(['Eligibility rule','Existing setup','Data handling','Access requirement','Hold duration','Release rule',
      'Release condition','Availability','Completion window','Milestone','Separate quote',
      'Group requirement','Group overlap','Included quantity','Included milestone','Booking condition','Outside budget'].includes(r.label)
      && e.start<=link.start&&e.end>=link.start+link.quote.length&&(!openQuestion||quote===norm(e.quote)))return true
    if(r.kind==='owner'&&/\bconfirm (?:the |our )?dates?\b/i.test(r.value)&&kind==='date'&&norm(e.quote)===quote)return true
    if(!openQuestion&&r.kind==='deliverable'&&e.start<=link.start&&e.end>=link.start+link.quote.length){
      if(kind==='date'&&/\b\w+-(?:day|week|hour)\b/i.test(link.quote))return true
      if(kind==='quantity'&&rows.some(q=>q.kind==='quantity'&&q.status==='Confirmed'&&q.parent===r.id&&quote.includes(norm(q.value))))return true
    }
    if(openQuestion)return ['Business rule','Deferred scope'].includes(r.label)&&norm(e.quote)===quote
    if(kind==='quantity'&&r.kind==='quantity'&&link.start<=e.start&&e.end<=link.start+link.quote.length)return true
    if(e.start>link.start||e.end<link.start+link.quote.length)return false
    if(r.kind===kind||norm(r.value)===quote)return true
    // A format, handoff, count or rule shouldn't reappear as a new task.
    if(r.kind==='quantity'||['Business rule','Deferred scope','Launch window','Launch platform'].includes(r.label))return true
    if((r.kind==='feature'||r.kind==='owner'||r.kind==='exclusion')&&norm(e.quote)===quote)return true
    return kind==='deliverable'&&r.kind==='constraint'&&norm(r.value).length>0&&quote.startsWith(norm(r.value))
  }))
}

// Never trust a browser response, even from our own gateway. Recompute offsets
// against the unchanged original and use only exact quotes for positive wording.
export function reviewSuggestions(source:Source,rows:Row[],result:unknown):Proposal[]{
  requireThat(exact(result,['suggestions'])&&Array.isArray(result.suggestions)
    &&result.suggestions.length<=16,'INVALID_FIELD')
  const context=clauses(source.text)
  const used=new Set<string>()
  const reworded=new Set<string>()
  const questions=rows.filter(r=>r.status!=='Confirmed'&&r.question).map(r=>r.question)
  return result.suggestions.map((item:unknown)=>{
    requireThat(exact(item,fields)&&kinds.includes(item.kind as Kind)&&textAllowed(item.label,80)
      &&typeof item.value==='string'&&item.value.length<=700&&typeof item.question==='string'
      &&item.question.length<=300&&typeof item.flagged==='boolean'&&typeof item.priority==='number'
      &&Number.isInteger(item.priority)&&item.priority>=0&&item.priority<=100
      &&Array.isArray(item.links)&&item.links.length<=1,'INVALID_FIELD')
    const {label,priority}=item,kind=item.kind as Kind
    let question=item.question, value=item.value, flagged=item.flagged, caution=''
    let replacement:Row|undefined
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
      const candidate=!flagged&&surrounding.length===1?correction(rows,span,kind):undefined
      const uncertain=rows.some(r=>r.id!==candidate?.id&&r.status==='Unclear'&&r.evidence.some(e=>
        e.id==='request'&&e.start<span.end&&span.start<e.end))
      if(!flagged){
        if(example)caution='An example cannot confirm scope.'
        else if(surrounding.some(c=>isBusinessRule(c.quote)&&norm(c.quote)!==norm(value)))caution='Keep the triggering condition with the rule.'
        else if(surrounding.some(c=>tentative.test(c.heading+' '+c.quote)&&!isBusinessRule(c.quote))||uncertain||!surrounding.length)caution='The source may be conditional or unclear.'
        else if(negative!==(kind==='exclusion')||(negative&&!exclusion.test(value)))caution='Check whether this work was excluded.'
        else if((handoff.test(wording)||assigned.test(wording))&&kind!=='owner')caution='Check who is responsible and which action the date belongs to.'
        else if(surrounding.some(c=>operations(c.quote.replace(/[.!?]$/,'').trim())?.some(p=>p.kind==='constraint'||p.kind==='exclusion'||p.question))
          &&kind==='deliverable')caution='Keep operating rules separate from work to deliver.'
        if(candidate&&!caution)replacement=candidate
        if(caution){
          flagged=true;value=''
          question='Could you clarify the requirement for '+label+'?'
        }
      }
    }
    // A mention of an existing tool is not consent to build an integration.
    const assumedConnection=!links.length&&/\b(?:api|connect to|database|integration|integrate with)\b/i.test(question)
      &&/\b(?:which|what|how)\b/i.test(question)
      &&!rows.some(r=>r.status==='Confirmed'&&r.kind!=='exclusion'&&/\b(?:integrat\w*|connect to|sync\w*|api)\b/i.test(r.value))
    if(assumedConnection){
      caution='An integration has not been agreed. Check the need before asking for technical details.'
      question='Should this project connect to an existing system or work independently?'
    }
    if(/\b(?:sonic|audio|vocal|acoustic) (?:characteristics|qualities|attributes)\b/i.test(question))
      question='What should it sound like? Can you share an example?'
    else if(/\bnotifications?\b/i.test(question)&&/\b(?:time threshold|permissible latency)\b/i.test(question))
      question='How soon should the notification arrive?'
    else question=question.replace(/\bmaximum permissible latency\b/gi,'longest acceptable delay')
      .replace(/\btemporal constraints\b/gi,'time limits').replace(/\bfile nomenclature\b/gi,'file naming')
    const status:Status=!links.length?'Missing':flagged?'Unclear':'Confirmed'
    const link=links[0]
    const target=replacement??alternative(rows,link,question)
    // Show the complete proposed wording before selection. Keep a known approval
    // dependency distinct from the due date even when the model omits it.
    // An optional paraphrase cannot discard a named approver and ask who it is again.
    if(target?.question.endsWith(approvalTiming)&&!caution&&/\bwho(?:se)?\b/i.test(question)&&/\b(?:approv\w*|sign[ -]?off)\b/i.test(question))
      question=target.question
    const localFollowup=!!target?.question.endsWith(approvalTiming)&&!caution&&
      !/\b(?:when|by what|deadline|date|how soon|timeframe|how long|timing)\b/i.test(question)
    if(localFollowup)question+=' '+approvalTiming
    const topic=questionTopic(question)
    const key=question?'question|'+(topic||(/notifications?/i.test(question)&&speedQuestion(question)?'notification speed':questionKey(question))):[kind,status,norm(value)].join('|')
    const duplicate=(!!link&&!!caution&&coveredSplit(rows,link,source.text))||used.has(key)||(!link&&alreadyAnswered(rows,question))||rows.some(r=>
      (assumedConnection&&r.label==='Availability handoff')||
      (!target&&!!topic&&topic===questionTopic(r.question)&&!r.parent&&!link)||
      (!!question&&questionKey(r.question)===questionKey(question))||
      (kind===r.kind&&!!value&&norm(value)===norm(r.value))||
      (!target&&status==='Missing'&&r.status==='Missing'&&kind===r.kind&&norm(label)===norm(r.label)))||
      (!!target&&(!!caution||reworded.has(target.id)))||
      (!!link&&!target&&coveredFact(rows,link,kind,status==='Unclear'&&!caution))
    const replaceId=duplicate?undefined:target?.id
    if(replaceId)reworded.add(replaceId)
    used.add(key)
    let related=''
    if(question&&!duplicate){
      const matches=topics.filter(topic=>topic.test(question))
      related=target?.question??questions.find(q=>matches.some(topic=>topic.test(q)))??''
      questions.push(question)
    }
    return {status,duplicate,caution,related,replaceId,localFollowup,
      ...(replacement&&replaceId?{previousKind:replacement.kind}:{}),field:{kind,label,value,links,flagged,question,priority}}
  })
}

type RequestText=Readonly<{id:'request'|'reply',text:string}>
export class AIError extends Error {}
export async function requestSuggestions(payload:RequestText,signal:AbortSignal,send:typeof fetch=fetch){
  const response=await send(payload.id==='reply'?'/api/reply-links':'/api/suggestions',{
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
