import {BriefProject} from './review.js'
import type {Evidence,Kind} from './model.js'
import type {Privacy} from './privacy.js'

import { clauses, evidenceFor, isReference, snippet, untrusted } from './clauses.js'
import { checkConflicts, countKey } from './conflicts.js'
import type { Finding } from './conflicts.js'
import * as L from './language.js'

export const samples = {
  'Weekly report': 'We need a short weekly report. We’ll supply the data by 10 May 2027. No charts. Only managers may read it. All staff must be able to read it.',
  'Website': 'Build a modern website for our studio. Include a portfolio and a contact form. No online payments. We will send the photos by Friday. We need it ASAP.',
  'Print design': 'Design two posters for the exhibition by 12 April 2027. Keep the layout simple. No stock images. Add a QR code if the curator approves.'
}

function title(text:string) { return text.charAt(0).toUpperCase()+text.slice(1) }
function clean(text:string){
  return text.replace(L.vague,'').replace(/\b(a|an|the)\s+and\s+/gi,'$1 ').replace(/\s+/g,' ').replace(/\s+([,.])/g,'$1').trim()
    .replace(/[,;:-]+$/,'').trim().replace(/\s+(?:and|but|with|or)$/i,'').trim()
    .replace(/\ba (?=app\b|application\b|email\b|online\b|e-commerce\b)/gi,a=>a==='A '?'An ':'an ')
}
const hasWords=(text:string)=>!!text && !/^(?:(?:we|i) (?:need|want) (?:it|this|something|an?|the)|make it|keep it|it should be|it must be|keep the \w+|as|please|a|an|the|it|this|something|build|create|make|design|need|want|do it|keep|include|add)$/i.test(text)
const normalized=(text:string)=>text.toLowerCase().replace(/[\s,.]+/g,' ').trim()
const workName=(text:string)=>normalized(text).replace(L.action,'').trim().replace(/^(?:a|an|the) /,'')
const timingOnly=/^(?:(?:we|i) (?:need|want) )?(?:(?:please )?(?:deliver|submit|publish|send|finish|launch|complete|ship)(?: (?:it|this))?|(?:the )?(?:delivery|launch|deadline|due|final|completion|due date|delivery date|target date)|the|it|this|it is|it must be ready|it should be ready|we need it|we need this)?$/i

// Analyse exact source spans first. Resolve competing facts before allocating review IDs.
export function draft(text: string, settings?: Privacy): BriefProject {
  const project=new BriefProject(text,settings)
  const items:Finding[]=[]
  function add(label:string,kind:Kind,value:string,links:Evidence[],question='',priority=0,task?:Finding){
    const item:Finding={label,kind,value,links,flagged:!!question&&links.length>0,question,priority}
    if(task)item.task=task
    items.push(item)
    return item
  }
  let hasDeadline=false, clientInputs=false
  const tasks:Finding[]=[]
  const deadlines:{item:Finding,target:string}[]=[]
  const seenTerms=new Set<string>()
  for(const clause of clauses(text)){
    const {quote,heading}=clause
    const body=quote.replace(/[.!?]$/,'').trim()
    const refs=evidenceFor(clause)
    if(untrusted(quote)){
      add('Source to review','constraint','',refs,'Which part of this text belongs in the project scope?',96)
      continue
    }
    if(/^(?:reference|example|inspiration|assumption)/.test(heading)||
      isReference(body)){
      add('Reference to review','scope','',refs,'Which details from this example or assumption should we include or avoid?',55)
      continue
    }
    const excludedHeading=/^(out of scope|not included|exclusion)/.test(heading)
    const testHeading=/^(?:acceptance|success) criteria/.test(heading)
    const polarity=body.replace(/\b(?:no later than|no earlier than|no more than|no fewer than|no less than|not more than|not less than|not only|(?:must not|should not|cannot|not) exceed(?:ing)?)\b/gi,'')
    const conditional=L.tentative.test(polarity.replace(/^could you /i,''))||quote.endsWith('?')
    const subject=body.replace(L.requestPrefix,'')
    const testable=L.acceptance.test(body)||testHeading
    if(conditional&&!/^(?:pass if|we (?:will )?accept .{1,35} if)\b/i.test(body)){
      const parent=/^with optional/i.test(body)?tasks.at(-1):undefined
      add('Conditional request','constraint','',refs,'Is this part of the agreed scope, and what must happen first?',85,parent)
      continue
    }
    if(excludedHeading||L.exclusion.test(polarity)){
      add('Exclusion','exclusion',excludedHeading?'Exclude '+body:body,refs)
      continue
    }
    const terms=[...body.matchAll(L.vague)]
    for(const term of terms) {
      const name=term[0].toLowerCase()
      if(seenTerms.has(name))continue
      seenTerms.add(name)
      const timing=L.rush.test(name)
      if(timing)hasDeadline=true
      add(timing?'Timing':'Meaning of “'+name+'”',timing?'date':'constraint','',
        [snippet(clause,term.index,term[0].length)],L.question(name),timing?80:45)
    }
    const wording=clean(body)
    if(!hasWords(wording)||terms.length&&/\b(?:should be|must be|needs? to be|make it|should look|must look|feels?|looks?|should have|should feel|should work|be|to be|is)$/i.test(wording))continue
    const date=L.date.exec(body)??L.bareDate.exec(body)
    const taskText=clean(subject)
    const isTask=!!(clause.continuation||L.action.test(taskText)||L.requestPrefix.test(body)||/^an? /i.test(taskText)||/^deliverable/.test(heading))
    if((testable||L.metric.test(body)) && !L.budget.test(body)){
      if(!terms.length) add('Acceptance criterion','acceptance',body,refs)
      continue
    }
    const assignedWork=/^you (?:must|will|shall|need to) /i.test(body)&&L.action.test(taskText)
    if(!assignedWork&&(L.handoff.test(body)||L.assigned.test(body))){
      const own=L.handoff.test(body)
      if(/\b(?:suppl|provid|send|shar|upload|give|furnish)/i.test(body))clientInputs=true
      if(date&&L.uncertainDate(date[0])){
        add('Responsibility timing','owner','',refs,'Which date applies to this responsibility?',84)
        continue
      }
      add(own?'Client responsibility':'Responsibility','owner',wording,refs)
      continue
    }
    if(L.budget.test(body)&&!L.action.test(taskText)){
      const proposed=/\b(?:around|about|approx(?:imately)?|roughly|estimate|flexible|tbd)\b/i.test(body)
      if(proposed){if(!terms.length)add('Budget','constraint','',refs,'What budget limit should we plan for?',91)}
      else {
        const cost=add('Budget','constraint',body,refs)
        const amount=body.match(/(?:[₹$£€]|INR|USD)?\s*\d[\d,]*(?:\.\d+)?\s*[kK]?/)
        if(amount)cost.comparison={key:'budget',choice:normalized(amount[0]).replace(/ /g,''),label:'Budget conflict',ask:'Which budget should we use for this scope?'}
      }
      continue
    }
    if(/^(?:in scope|scope)\b/.test(heading)||/^scope\s*:|^(?:only|limited to)\b(?!.*\b(?:read|see|view|access|open|download)\b)/i.test(body)){
      add('Scope boundary','scope',wording,refs)
      continue
    }
    const delivery=!!date&&(isTask||L.dateSubject.test(body)||L.feature.test(wording)||timingOnly.test(clean(body.slice(0,date.index))))
    const left=delivery?body.slice(0,date.index):''
    const right=delivery?body.slice(date.index+date[0].length):''
    const alternatives=delivery&&(L.date.test(right)||/\b(?:or|either)\b/i.test(right))
    const withoutDate=delivery?clean(left+' '+(alternatives?'':right)):wording
    let core=withoutDate.replace(L.requestPrefix,'').trim()
    let task:Finding|undefined
    const onlyDate=delivery && (timingOnly.test(core)||(!isTask&&L.dateSubject.test(body)))
    if(!date&&/\b(?:deadline|delivery date|due date)\b/i.test(body)&&!terms.length){
      hasDeadline=true
      add('Timing','date','',refs,'What is the required delivery date?',80)
      if(!isTask)continue
    }
    if(!onlyDate){
      if((/^feature/.test(heading)||L.feature.test(core))&&!/^deliverable/.test(heading)){
        if(hasWords(core)){
          // A feature-specific due date must not become the whole project's deadline.
          add('Feature','feature',title(core),refs)
          if(delivery){
            const uncertain=alternatives||L.uncertainDate(date[0])
            add('Feature date','date',uncertain?'':body,refs,uncertain?'Which date applies to this feature?':'',80)
            continue
          }
        }
      } else if(terms.length&&!isTask&&!/^constraint/.test(heading)){
        // A vague predicate on its own is already an open question. Stripping adjectives would invent a rule.
        continue
      } else if(/^constraint/.test(heading)||/^(?:deliver|submit|send|export|provide)(?: it| this)? (?:in|as)\b/i.test(core)||(!isTask&&L.condition.test(wording))){
        add('Constraint','constraint',wording,refs)
      } else if(isTask&&hasWords(core)){
        if(/\b(?:around|about|approximately|roughly)\s+\d/i.test(body)){
          if(!terms.length)add('Estimated quantity','quantity','',refs,'What quantity should we commit to?',85)
          continue
        }
        // Keep an explicit requested feature separate from the principal deliverable.
        const extra=/\s+(?:with|including|that includes?)\s+((?:an? )?(?:contact form|search|gallery|newsletter|menu|online store|login|calendar|dashboard|checkout|payment|filter|portfolio|booking|registration|export|reporting|analytics)\b.*)/i.exec(core)
        if(extra && hasWords(core.slice(0,extra.index)))core=core.slice(0,extra.index)
        const amount=L.qty.exec(core)
        let count=amount
        if(amount&&(L.bounded.test(core.slice(0,amount.index))||/\b(?:approximately|around|roughly|about)\s+\d/i.test(body)||
          /(?:[-–]\s*|\d\s*(?:to|or)\s*)$/i.test(core.slice(0,amount.index))))count=null
        if(count)core=core.slice(0,count.index)+core.slice(count.index).replace(/^\S+\s+/,'')
        if(!hasWords(core))continue
        // A later count or delivery instruction can refine the same output.
        const prior=(count||delivery)?tasks.find(t=>workName(t.value)===workName(core)):undefined
        if(prior && prior.links.length+refs.length<=100){
          task=prior
          prior.links.push(...refs.filter(r=>!prior.links.some(e=>e.start===r.start&&e.quote===r.quote)))
        } else {
          task=add('Deliverable','deliverable',title(core),[...refs])
          tasks.push(task)
        }
        if(assignedWork)add('Responsibility','owner','You — '+title(core),refs,'',0,task)
        if(count){
          const phrase=count[0]
          const exact=body.indexOf(phrase)
          const links=exact<0?refs:[snippet(clause,exact,phrase.length)]
          const item=add('Quantity','quantity',phrase,links,'',0,task)
          item.comparison={key:'quantity:'+workName(core),choice:countKey(phrase.split(/\s+/)[0]!),
            label:'Quantity conflict',ask:'How many of these should we deliver?'}
        }
        if(extra)add('Feature','feature',title(extra[1]!),refs,'',0,task)
      } else if(!terms.length){
        add('Scope to review','scope','',refs,'What should the final deliverable include?',72)
      }
    }
    if(delivery){
      const target=task ? workName(task.value) : timingOnly.test(core)?'':normalized(core).replace(/^(?:the|a|an) /,'').replace(/\s+(?:is|must be|should be|due|is due)$/,'')
      const ambiguous=L.uncertainDate(date[0])
      const multiple=alternatives||ambiguous
      hasDeadline=true
      const item=add(multiple?'Timing':'Delivery date','date',multiple?'':date[0],refs,
        ambiguous?'Could you spell out the delivery date with the month and year?':multiple?'Which delivery date applies to this work?':'',multiple?90:0,task)
      deadlines.push({item,target})
    }
  }

  for(const {item,target} of deadlines) {
    if(!item.task){
      const matches=tasks.filter(t=>target?workName(t.value)===target:tasks.length===1)
      if(matches.length===1)item.task=matches[0]!
      else if(!target&&tasks.length>1){
        item.flagged=true
        item.question='Which deliverables does this deadline cover?'
        item.priority=88
      } else if(target&&item.value){
        item.value=item.links.at(-1)!.quote.replace(/[.!?]$/,'')
      }
    }
    const key=item.task?workName(item.task.value):target
    item.comparison={key:'deadline:'+key,choice:normalized(item.value).replace(/^(?:(?:due|delivery date|deadline|on|by|is) )+/,''),
      label:'Deadline conflict',ask:'Which delivery date should we use for this work?'}
  }
  const reviewed=checkConflicts(items)
  const liveTasks=reviewed.filter(i=>i.kind==='deliverable')
  const work=liveTasks.map(t=>t.value).join(' ')
  const ids=new Map<Finding,string>()
  // Add parents first so a later sentence can support an earlier due date.
  for(const f of [...reviewed.filter(i=>!i.task),...reviewed.filter(i=>i.task)]){
    const {comparison:_,task,...record}=f
    if(task)record.parent=ids.get(task)??null
    ids.set(f,project.add(record))
  }
  function gap(label:string,kind:Kind,question:string,priority:number,task?:Finding){
    project.add({label,kind,value:'',links:[],question,priority,parent:task?ids.get(task)??null:null})
  }
  if(!liveTasks.length)gap('Deliverable','deliverable','What exactly should we deliver?',99)
  if(!hasDeadline)gap('Delivery date','date','When is the first delivery due?',80)
  else if(liveTasks.length>1&&deadlines.some(d=>d.item.task)&&deadlines.every(d=>d.item.task)){
    for(const t of liveTasks)if(!deadlines.some(d=>d.item.task===t)){
      gap('Delivery date','date','When is “'+t.value.slice(0,80)+'” due?',80,t)
    }
  }
  if(/\b(website|web site|web app)\b/i.test(work)&& !/\b(?:pages? (?:include|are)|\d+[- ]pages?|single[- ]page|one[- ]page|home ?page|about us|landing page)\b/i.test(text))
    gap('Pages','constraint','Which pages and features are needed for the first release?',90)
  if(/\b(posters?|flyers?|brochures?|logos?|illustrations?|banners?)\b/i.test(work)&& !/\b(?:A[0-6]|size|dimensions?)\b|\d\s*(?:px|cm|mm|inches)\b/i.test(text))
    gap('Dimensions','constraint','What size and file format do you need?',74)
  if(/\b(?:mobile app|application|app)\b/i.test(work)&&!/\b(?:web|browser|android|ios|iphone|ipad|desktop|cross-platform)\b/i.test(text))
    gap('Platform','constraint','Which platforms must the first release support?',90)
  if(/\b(?:videos?|films?|animations?|podcasts?|recordings?)\b/i.test(work)&&!/\b(?:duration|seconds?|minutes?|hours?)\b/i.test(text))
    gap('Duration','constraint','How long should the finished recording be?',75)
  if(!clientInputs&&!/\b(?:owner|assignee|content by|provided by|provided|supplied by)\b/i.test(text))
    gap('Source material','owner','Who will provide the content or source material?',40)
  return project
}
