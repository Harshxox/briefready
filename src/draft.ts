import {screen} from './screen.js'
import {BriefProject} from './review.js'
import type {Evidence,Kind} from './model.js'
import type {Privacy} from './privacy.js'

import { clauses, evidenceFor, isReference, snippet, untrusted, politePrefix } from './clauses.js'
import { checkConflicts } from './conflicts.js'
import {countKey,deadlineKey} from './checks.js'
import type { Finding } from './conflicts.js'
import * as intent from './intent.js'
import {matchingTask,migration,milestone,operations,timeframe} from './operations.js'
import {decisionQuestions} from './decisionQuestions.js'
import * as L from './language.js'
import {groupContext,groupQuestion,included,linkDetails,overlap,sample,subgroups,taskForDate,travel} from './relationships.js'

export const samples = {
  'Weekly report': 'We need a short weekly report. We’ll supply the data by 10 May 2027. No charts. Only managers may read it. All staff must be able to read it.',
  'Website': 'Build a modern website for our studio. Include a portfolio and a contact form. No online payments. We will send the photos by Friday. We need it ASAP.',
  'Print design': 'Design two posters for the exhibition by 12 April 2027. Keep the layout simple. No stock images. Add a QR code if the curator approves.'
}

function title(text:string) { return text.charAt(0).toUpperCase()+text.slice(1) }
function clean(text:string){
  return text.replace(L.vague,'').replace(/\b(a|an|the)\s+and\s+/gi,'$1 ').replace(/\s+/g,' ').replace(/\s+([,.])/g,'$1').trim()
    .replace(/[,;:-]+$/,'').trim().replace(/\s+(?:and|but|with|or)$/i,'').trim()
    .replace(/\ba (?=app\b|application\b|email\b|essay\b|article\b|illustration\b|animation\b|online\b|e-commerce\b)/gi,a=>a==='A '?'An ':'an ')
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
  const conditions:{item:Finding,subject:string}[]=[]
  const seenTerms=new Set<string>()
  const sourceClauses=clauses(text)
  const inclusions=sourceClauses.filter(c=>!untrusted(c.quote)&&!isReference(c.quote)&&!c.heading&&
    !L.tentative.test(c.quote)&&!L.exclusion.test(c.quote)&&!c.quote.endsWith('?')&&included.test(c.quote)&&sample.test(c.quote))
  const commonDates=new Map<Evidence,Finding[]>()
  for(const original of sourceClauses){
    const {quote,heading}=original
    const refs=evidenceFor(original)
    const prefix=original.directRequest?politePrefix.exec(quote)?.[0]:
      original.inclusion?/^(?:just|only|instead)\s+/i.exec(quote)?.[0]:
      /^just\s+(?=(?:show|display|list|include|allow|let|add|provide|create|design|build|deliver|use)\b)/i.exec(quote)?.[0]
    // Match offsets against a slice of the original, including CRLF and emoji.
    // The full source quote remains visible when reviewing the decision.
    const clause=prefix?{...original,...snippet(original,prefix.length,quote.length-prefix.length)}:original
    const body=clause.quote.replace(/[.!?]+$/,'').trim()
    if(untrusted(quote)){
      add('Source to review','constraint','',refs,'Which part of this text belongs in the project scope?',96)
      continue
    }
    if(/^(?:reference|example|inspiration|assumption)/.test(heading)||
      isReference(body)){
      add('Reference to review','scope','',refs,'Which details from this example or assumption should we include or avoid?',55)
      continue
    }
    // Contact instructions are visible in the original, never a checklist item.
    if(/^(?:please )?(?:send|direct|forward|route) (?:any |all )?(?:questions|queries|enquiries|inquiries|feedback) to\b/i.test(body))continue
    if(/^(?:contact|email|call)\s+/i.test(body)&&screen(body).count)continue
    const excludedHeading=/^(out of scope|not included|exclusion)/.test(heading)
    if(!excludedHeading&&!quote.endsWith('?')){
      if(intent.deferred.test(body)){
        add('Deferred scope','scope',body,refs)
        continue
      }
      if(/^(?:release|deliver|send)\b.+\b(?:working |business )?(?:days|weeks|hours) after .+\b(?:approve|accept|sign off)\b/i.test(body)&&!L.tentative.test(body)){
        const targets=tasks.filter(t=>!/\b(?:proof|sample|prototype)\b/i.test(t.value))
        add('Delivery date','date',body,refs,'',0,targets.length===1?targets[0]:undefined)
        hasDeadline=true
        continue
      }
      if(/\b(?:warm|friendly|natural) (?:sound|tone|voice)\b/i.test(body)&&!L.exclusion.test(body)&&!L.tentative.test(body)){
        add('Audio tone','acceptance','',refs,'What should the voice sound like? Can you share an example?',76)
        continue
      }
    }
    const testHeading=/^(?:acceptance|success) criteria/.test(heading)
    const polarity=body.replace(/\b(?:no later than|no earlier than|no more than|no fewer than|no less than|not more than|not less than|not only|(?:must not|should not|cannot|not) exceed(?:ing)?)\b/gi,'')
    const conditional=L.tentative.test(polarity)||(!original.directRequest&&
      (quote.endsWith('?')||politePrefix.test(quote)))
    const subject=body.replace(L.requestPrefix,'')
    const testable=L.acceptance.test(body)||testHeading
    // Preserve a monetary limit independently of the items outside that limit.
    const split=/^(.{2,240}?)\s*,?\s+((?:excluding|except for|not including|but excluding|but not|without)\s+.{2,120})$/i.exec(body)
    if(split&&!excludedHeading&&!conditional&&L.budget.test(split[1]!)&&/\d/.test(split[1]!)&&
        !L.exclusion.test(split[1]!.replace(/\bno more than\b/i,''))){
      const estimate=/\b(?:around|about|approx(?:imately)?|roughly|estimate|flexible|tbd)\b/i.test(split[1]!)||!!split[1]!.match(L.vague)
      const amount=split[1]!.replace(/,$/,'')
      const cost=add('Budget','constraint',estimate?'':amount,[snippet(clause,0,amount.length)],
        estimate?'What budget limit should we plan for?':'',estimate?91:0)
      const value=split[2]!
      add('Outside budget','exclusion',title(value),[snippet(clause,body.lastIndexOf(value),value.length)])
      const price=amount.match(/(?:[₹$£€]|INR|USD)?\s*\d[\d,]*(?:\.\d+)?\s*[kK]?/)
      if(price&&!estimate)cost.comparison={key:'budget',choice:normalized(price[0]).replace(/ /g,''),label:'Budget conflict',ask:'Which budget should we use for this scope?'}
      continue
    }
    if(!excludedHeading&&!conditional&&!L.exclusion.test(polarity)&&/^.{1,70} (?:are|is|will be) (?:extra|charged separately|outside the budget)$/i.test(body)){
      add('Outside budget','exclusion',body,refs)
      continue
    }
    if(!excludedHeading&&groupContext.test(tasks.map(t=>t.value).join(' '))){
      const parts=subgroups(body)
      if(!quote.endsWith('?')&&!conditional&&!L.exclusion.test(body)&&parts.length&&!overlap.test(body)&&
        /^(?:of (?:these|those),?\s+)?(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|fifty)\s/i.test(body)){
        for(const part of parts)add('Group requirement','constraint',part.phrase,[snippet(clause,part.start,part.phrase.length)])
        continue
      }
      if(overlap.test(body)&&items.some(i=>i.label==='Group requirement')&&
        /\b(?:need|require|overlap\w*|belong|groups?|guests?|people|attendees|students|none)\b/i.test(body)){
        const known=!conditional&&/^(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|none|no (?:guests?|attendees?|students?)|no overlap)\b/i.test(body)
        add('Group overlap','constraint',known?body:'',refs,known?'':groupQuestion(items),known?0:99)
        continue
      }
    }
    if(!excludedHeading&&!conditional&&!L.exclusion.test(polarity)){
      if(included.test(body)&&sample.test(body)&&!L.action.test(subject)&&!L.requestPrefix.test(body)){
        add('Included quantity','constraint',body,refs)
        continue
      }
      if(inclusions.some(c=>sample.exec(c.quote)?.[0].toLowerCase()===sample.exec(body)?.[0].toLowerCase())&&/^(?:deliver|send|supply|provide|submit|produce|make|create)\s+(?:one|a|an|the|\d+)\s+(?:pilot|prototype|sample|proof)\b/i.test(body)){
        add('Included milestone','constraint',body,refs)
        continue
      }
      if(/^(?:reserve|book|confirm)\s+.{1,90}\bonly after\b/i.test(body)){
        add('Booking condition','constraint',body,refs)
        continue
      }
      if(/^(?:each|every|the) [\p{L}-]+ (?:must|shall|needs?|requires?|should) (?:include|have|contain|cover|support|show|pass|meet|display|carry|feature|a |an )/iu.test(body)&&!body.match(L.vague)){
        add('Acceptance criterion','acceptance',body,refs)
        continue
      }
    }
    if(!excludedHeading&&!quote.endsWith('?')&&intent.isBusinessRule(body)){
      add('Business rule','constraint',body,refs)
      continue
    }
    // An identified approver is evidence of a condition, not approval.
    const approval=!excludedHeading&&!testable&&!L.exclusion.test(polarity)&&
      /\b(?:approv\w*|sign[ -]?off)\b/i.test(body)&&intent.namedApproval(body.replace(politePrefix,''))
    if(approval){
      add('Conditional request','constraint','',refs,approval,85)
      continue
    }
    if(!excludedHeading&&!quote.endsWith('?')&&!testable&&!L.handoff.test(body)&&!L.assigned.test(body)&&!politePrefix.test(body)){
      const parts=operations(body)
      if(parts){
        for(const part of parts){
          const question=part.label==='Conditional request'&&/\b(?:approv\w*|sign[ -]?off)\b/i.test(body)?
            intent.conditionalQuestion(body):part.question
          const item=add(part.label,part.kind,title(part.value),refs,question,part.priority)
          if(part.kind==='deliverable')tasks.push(item)
          if(part.subject)conditions.push({item,subject:part.subject})
        }
        continue
      }
    }
    if(conditional&&!/^(?:pass if|we (?:will )?accept .{1,35} if)\b/i.test(body)){
      const parent=/^with optional/i.test(body)?tasks.at(-1):undefined
      const ask=politePrefix.test(body)&&!/\b(?:approv\w*|sign[ -]?off)\b/i.test(body)?
        'Which parts of this request should we commit to, and what still needs a decision?':intent.conditionalQuestion(body)
      add('Conditional request','constraint','',refs,ask,85,parent)
      continue
    }
    if(excludedHeading||L.exclusion.test(polarity)){
      add('Exclusion','exclusion',excludedHeading?'Exclude '+body:body,refs)
      continue
    }
    const terms=[...body.matchAll(L.vague)]
    for(const term of terms) {
      const name=term[0].toLowerCase()
      const timing=L.rush.test(name)
      const subjectName=timing?/^(?:the |our )?([\p{L} '-]{2,48}?) (?:should be|must be|needs? to be|is|are) (?:ready|delivered|finished|due)\b/iu.exec(body)?.[1]:undefined
      const termKey=subjectName?name+':'+normalized(subjectName):name
      if(seenTerms.has(termKey))continue
      seenTerms.add(termKey)
      if(timing)hasDeadline=true
      add(timing?'Timing':'Meaning of “'+name+'”',timing?'date':'constraint','',
        [snippet(clause,term.index,term[0].length)],subjectName
          ?'What date should we plan for the '+subjectName+' if it goes ahead?':L.question(name),timing?80:45)
    }
    // A vague quality instruction about an existing output is not another deliverable.
    if(!testHeading &&
      /^make\s+(?:the|our|it|them)\s+.{0,90}\b(?:easy|simple|clear|modern|clean|fast|intuitive|professional|responsive|minimal)(?:\s+to\s+\w+(?:\s+\w+){0,3})?$/i.test(body)){
      if(!terms.length)add('Quality criterion','acceptance','',refs,'What measurable quality should this output meet?',70)
      continue
    }
    const wording=clean(body)
    if(!hasWords(wording)||terms.length&&/\b(?:should be|must be|needs? to be|make it|should look|must look|feels?|looks?|should have|should feel|should work|be|to be|is)$/i.test(wording))continue
    const date=L.date.exec(body)??L.bareDate.exec(body)
    // “Both guides are due” can describe two units of a single output.
    const namedBatch=date&&/^(both|all)\s+([\p{L}-]+(?:\s+[\p{L}-]+){0,2}?)\s+are due\b/iu.exec(body)
    if(date&&namedBatch&&!/^(?:items|deliverables|outputs)$/i.test(namedBatch[2]!)){
      const parent=taskForDate(tasks,namedBatch[2]!)
      const count=items.find(r=>r.kind==='quantity'&&r.task===parent&&r.value)
      const sure=parent&&count&&(!/^both$/i.test(namedBatch[1]!)||/^(?:two|2)\s/i.test(count.value))&&
        !L.uncertainDate(date[0])&&!L.date.test(body.slice(date.index+date[0].length))&&!/\bor\b/i.test(body)
      if(sure){
        const item=add('Delivery date','date',date[0],refs,'',0,parent)
        deadlines.push({item,target:workName(parent.value)})
      }else add('Timing','date','',refs,'Which deliverables does this deadline cover?',94)
      hasDeadline=true
      continue
    }
    if(date&&/^(?:both|all)(?: (?:items|deliverables|outputs))? (?:are |must be )?(?:due |ready )?(?:by|on|before) /i.test(body)){
      const group=tasks.filter(t=>t.label!=='Separate quote')
      commonDates.set(refs.at(-1)!,group)
      continue
    }
    const window=!date&&intent.launchWindow.exec(body)
    if(window){
      add('Launch window','constraint',window[1]!,refs)
      continue
    }
    const taskText=clean(subject)
    const implicit=!!date&&/^(?:the )?(?:final |finished |completed )?(?:[\p{L}-]+ ){0,3}(?:drawings?|plans?|files?|documents?|reports?|artwork|posters?|designs?|mockups?|wireframes?|illustrations?|manuals?|guides?|translations?|renders?|proofs?|videos?|photographs?|photos?|deliverables?) (?:are |is )?due\b/iu.test(body)&&
      !/^(?:the )?(?:first |initial |pilot )/i.test(body)
    const isTask=!!(original.continuation||L.action.test(taskText)||migration.test(taskText)||L.requestPrefix.test(body)||/^an? /i.test(taskText)||/^deliverable/.test(heading))
    if((testable||L.metric.test(body)) && !L.budget.test(body)){
      if(!terms.length) add('Acceptance criterion','acceptance',body,refs)
      continue
    }
    const assignedWork=/^you (?:must|will|shall|need to) /i.test(body)&&L.action.test(taskText)
    if(!assignedWork&&(L.handoff.test(body)||L.assigned.test(body))){
      const own=L.handoff.test(body)
      if(/\b(?:suppl|provid|send|courier|mail|dispatch|shar|upload|give|furnish|deliver)/i.test(body))clientInputs=true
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
    if(original.inclusion&&!L.action.test(taskText)&&!L.feature.test(taskText)){
      if(/\b(?:is|are)\s+(?:allowed|fine|ok)$/i.test(wording))
        add('Scope to review','scope','',refs,'Should we include '+wording.replace(/\s+(?:is|are)\s+(?:allowed|fine|ok)$/i,'')+' in this release?',87)
      else if(hasWords(wording)&&!/\b(?:either|or)\b/i.test(wording))add('Inclusion','scope',title(wording),refs)
      else if(!terms.length)add('Scope to review','scope','',refs,'Which of these options should we include?',87)
      continue
    }
    if(/^(?:in scope|scope)\b/.test(heading)||/^scope\s*:|^(?:only|limited to)\b(?!.*\b(?:read|see|view|access|open|download)\b)/i.test(body)){
      add('Scope boundary','scope',wording,refs)
      continue
    }
    // A pilot milestone or a time relative to a prior step is not another output.
    if(date&&(timeframe.test(body)||milestone.test(body)&&!isTask)){
      const relative=timeframe.test(body)
      const candidates=tasks.filter(t=>!/\b(?:sample|proof|prototype|quote|estimate)\b/i.test(t.value))
      const parent=relative&&candidates.length===1?candidates[0]:undefined
      const uncertain=L.uncertainDate(date[0])||L.date.test(body.slice(date.index+date[0].length))||/\bor\b/i.test(body)
      const item=add(relative?'Completion window':'Milestone','date',uncertain?'':body,refs,
        uncertain?'Which date applies to this milestone?':'',uncertain?90:0,parent)
      if(parent)deadlines.push({item,target:workName(parent.value)})
      hasDeadline=true
      continue
    }
    const delivery=!!date&&(isTask||L.dateSubject.test(body)||L.feature.test(wording)||timingOnly.test(clean(body.slice(0,date.index))))
    const left=delivery?body.slice(0,date.index):''
    const right=delivery?body.slice(date.index+date[0].length):''
    const alternatives=delivery&&(L.date.test(right)||/\b(?:or|either)\b/i.test(right))
    const withoutDate=delivery?clean(left+' '+(alternatives?'':right)):wording
    if(implicit&&!isTask){
      const name=withoutDate.replace(/\s+(?:is|are)$/i,'').replace(/^the /i,'')
      if(!taskForDate(tasks,name)&&!tasks.some(t=>workName(t.value)===workName(name))){
        const work=add('Deliverable','deliverable',title(name),refs)
        tasks.push(work)
      }
    }
    let core=withoutDate.replace(L.requestPrefix,'').trim()
    if(original.directRequest)core=core.replace(/^(\S+)\s+(?:me|us)\s+/i,'$1 ')
    let task:Finding|undefined
    const onlyDate=delivery && (timingOnly.test(core)||/^(?:(?:it|this) )?(?:go live|live|launched|released)$/i.test(core)||(!isTask&&L.dateSubject.test(body)))
    if(!date&&/\b(?:deadline|delivery date|due date)\b/i.test(body)&&!terms.length){
      hasDeadline=true
      add('Timing','date','',refs,'What is the required delivery date?',80)
      if(!isTask)continue
    }
    if(!onlyDate){
      const outputs=intent.deliveryFormat.test(core)?tasks.filter(t=>/\b(?:wav|mp3)\b/i.test(core)
        ?/\b(?:audio|spots?|podcasts?|recordings?|songs?|tracks?)\b/i.test(t.value)
        :/\b(?:reports?|manuals?|guides?|documents?|handbooks?|papers?|translations?)\b/i.test(t.value)):[]
      if((tasks.length===1||outputs.length===1)&&intent.deliveryFormat.test(core)){
        task=outputs[0]??tasks[0]
        add('Constraint','constraint',core,refs,'',0,task)
      }else if(intent.platformOrder.test(core)){
        task=tasks.length===1?tasks[0]:undefined
        add('Launch platform','constraint',core,refs,'',0,task)
      }else if((/^feature/.test(heading)||L.feature.test(core))&&!/^deliverable/.test(heading)){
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
        const audience=/,?\s+including\s+(.+)$/i.exec(core)
        if(audience&&/\b(?:guests?|attendees?|people|participants?|students?)\b/i.test(core.slice(0,audience.index))&&body.includes(audience[1]!)){
          const parts=subgroups(audience[1]!)
          if(parts.length&&parts.map(p=>p.phrase).join(' and ')===audience[1]){
            for(const part of parts)add('Group requirement','constraint',part.phrase,
              [snippet(clause,body.lastIndexOf(audience[1]!)+part.start,part.phrase.length)])
            core=core.slice(0,audience.index)
          }
        }
        const within=/,?\s+(including (?:one|two|three|four|five|six|seven|eight|nine|ten|a|an|\d+) (?:pilots?|samples?|prototypes?|proofs?)(?: [\p{L}-]+)?)$/iu.exec(core)
        const includedItem=within&&L.qty.test(core.slice(0,within.index))&&body.includes(within[1]!)?within:undefined
        if(includedItem)core=core.slice(0,includedItem.index)
        // Keep an explicit requested feature separate from the principal deliverable.
        const extra=/\s+(?:with|including|that includes?)\s+((?:an? )?(?:contact form|search|gallery|newsletter|menu|online store|login|calendar|dashboard|checkout|payment|filter|portfolio|booking|registration|export|reporting|analytics)\b.*)/i.exec(core)
        if(extra && hasWords(core.slice(0,extra.index)))core=core.slice(0,extra.index)
        const amount=migration.test(core)?null:L.qty.exec(core)
        let count=amount
        if(amount&&(L.bounded.test(core.slice(0,amount.index))||/\b(?:approximately|around|roughly|about)\s+\d/i.test(body)||
          /(?:[-–]\s*|\d\s*(?:to|or)\s*)$/i.test(core.slice(0,amount.index))))count=null
        if(count)core=core.slice(0,count.index)+core.slice(count.index).replace(/^\S+\s+/,'')
        if(!hasWords(core))continue
        // A later count or delivery instruction can refine the same output.
        const prior=tasks.find(t=>(L.action.test(core)&&normalized(t.value)===normalized(core))||(count||delivery)&&workName(t.value)===workName(core))
        if(prior && prior.links.length+refs.length<=100){
          task=prior
          prior.links.push(...refs.filter(r=>!prior.links.some(e=>e.start===r.start&&e.quote===r.quote)))
        } else {
          const plus=clause.continuation&&/\bplus\s+$/i.exec(text.slice(Math.max(0,clause.start-12),clause.start))
          const links=[...refs]
          if(plus){
            // Preserve the original word that makes this unit additional.
            links.push({id:'request',start:clause.start-plus[0].length,quote:plus[0]+quote})
          }
          task=add(plus?'Additional deliverable':'Deliverable','deliverable',title(core),links)
          tasks.push(task)
        }
        if(includedItem){
          const value=includedItem[1]!
          add('Included quantity','constraint',title(value),[snippet(clause,body.indexOf(value),value.length)],'',0,task)
        }
        if(clause.shared){
          const same=commonDates.get(clause.shared)??[]
          same.push(task)
          commonDates.set(clause.shared,same)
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
          // Refer to the type of work, never echo a whole unclassified passage.
          const subject=/\b(website|dashboard|app|brochure|report|poster|course|guide|logo|catalogue|video|prototype|itinerary|manual|presentation|design)\b/i.exec(tasks.at(-1)?.value??'')?.[1]
          add('Scope to review','scope','',refs,subject?
            'What should the '+subject.toLowerCase()+' include to meet this request?':
            'What should the final deliverable include?',72)
      }
    }
    if(delivery){
      const target=task ? workName(task.value) : (timingOnly.test(core)||/^(?:(?:it|this) )?(?:go live|live|launched|released)$/i.test(core))?'':normalized(core).replace(/^(?:the|a|an) /,'').replace(/\s+(?:is|are|must be|should be|due|is due|are due)$/,'')
      const ambiguous=L.uncertainDate(date[0])
      const multiple=alternatives||ambiguous
      hasDeadline=true
      const item=add(multiple?'Timing':'Delivery date','date',multiple?'':date[0],refs,
        ambiguous?'Could you spell out the delivery date with the month and year?':multiple?'Which delivery date applies to this work?':'',multiple?90:0,task)
      deadlines.push({item,target})
    }
  }

  for(const [span,group] of commonDates){
    const date=L.date.exec(span.quote)
    const uncertain=!date||L.uncertainDate(date[0])||/\b(?:or|if|unless|subject to)\b/i.test(span.quote)||L.date.test(span.quote.slice(date.index+date[0].length))||group.length<2||(/\bboth\b/i.test(span.quote)&&group.length!==2)
    if(uncertain){
      add('Timing','date','',[span],'Which date applies to each deliverable?',94)
    }else for(const task of group){
      const item=add('Delivery date','date',date[0],[span],'',0,task)
      deadlines.push({item,target:workName(task.value)})
    }
    hasDeadline=true
  }
  linkDetails(items,tasks)
  for(const {item,subject} of conditions){
    const task=matchingTask(tasks,subject)
    if(task)item.task=task
  }
  for(const {item,target} of deadlines) {
    if(!item.task){
      const matches=tasks.filter(t=>target?workName(t.value)===target:tasks.length===1)
      if(matches.length===1)item.task=matches[0]!
      else if(target){
        const alias=taskForDate(tasks,target)
        if(alias)item.task=alias
        else if(item.value)item.value=item.links.at(-1)!.quote.replace(/[.!?]$/,'')
      }
      else if(!target&&tasks.length>1){
        item.flagged=true
        item.question='Which deliverables does this deadline cover?'
        item.priority=88
      }
    }
    const key=item.task?workName(item.task.value):target
    item.comparison={key:'deadline:'+key,choice:deadlineKey(item.value),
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
  for(const item of decisionQuestions(reviewed,liveTasks))
    gap(item.label,'constraint',item.question,item.priority,item.task)
  if(!liveTasks.length)gap('Deliverable','deliverable','What exactly should we deliver?',99)
  const window=reviewed.find(r=>r.label==='Launch window')
  if(!hasDeadline&&window)gap('Exact launch date','date','What exact date '+window.value+' should we plan for launch?',96)
  else if(!hasDeadline){
    const batch=reviewed.find(f=>f.label==='Included milestone')?.task
    if(batch)gap('Delivery date','date','When are the remaining '+(reviewed.find(f=>f.kind==='quantity'&&f.task===batch)?.value.split(' ').at(-1)??'items')+' due?',87,batch)
    else gap('Delivery date','date',travel.test(work)?'When do you need the proposed itinerary?':'When is the first delivery due?',80)
  }
  else if(liveTasks.length>1&&deadlines.some(d=>d.item.task)&&deadlines.every(d=>d.item.task)){
    for(const t of liveTasks)if(t.label!=='Separate quote'&&!reviewed.some(d=>d.kind==='date'&&d.task===t)){
      const name=t.value.replace(L.action,'').trim().replace(/^(?:an?|the) /i,'').replace(/\bper [\p{L}-]+$/iu,'').trim()
        .replace(/^[A-Z](?=[a-z])/,letter=>letter.toLowerCase())
      const shoot=/^photograph\b/i.test(t.value)
      const question=shoot?'When can we photograph the '+name+'?':
        'When should we deliver the '+name.slice(0,80)+'?'
      gap(shoot?'Shoot date':'Delivery date','date',question,80,t)
    }
  }
  const features=reviewed.filter(f=>!f.flagged&&f.kind==='feature')
  const intake=features.map(f=>intent.intakeQuestion(f.value)).find(Boolean)
  if(intake)gap('Request method','constraint',intake,95)
  const tie=reviewed.find(f=>f.label==='Business rule'&&intent.competingClaims.test(f.value))
  if(tie&&!/\b(?:while waiting|while pending|pending decision|until (?:a |the )?(?:decision|review))\b/i.test(text))
    gap('Pending claims','constraint',intent.claimQuestion(tie.value),94)
  const swap=features.find(r=>/^(?:volunteers|staff|employees|members|users) can (?:swap|exchange|trade) shifts$/i.test(r.value))
  if(swap&&!/\b(?:both agree|swap (?:rules?|process|requests?)|before (?:a )?swap|after (?:a )?swap)\b/i.test(text))
    gap('Shift swaps','constraint','What steps should people follow to swap shifts?',81,liveTasks.length===1?liveTasks[0]:undefined)
  if(/\b(website|web site|web app)\b/i.test(work)&& !/\b(?:pages? (?:include|are)|\d+[- ]pages?|single[- ]page|one[- ]page|home ?page|about us|landing page)\b/i.test(text))
    gap('Pages','constraint',intake?'Which pages should go live at launch?':'Which pages and features are needed for the first release?',intake?42:90)
  if(/\b(posters?|flyers?|brochures?|logos?|illustrations?|banners?|(?:book|album|magazine) covers?|leaflets?|postcards?)\b/i.test(work)&& !/\b(?:A[0-6]|size|dimensions?)\b|\d\s*(?:px|cm|mm|inches)\b/i.test(text))
    gap('Dimensions','constraint','What size and file format do you need?',74)
  if(/\b(?:mobile app|application|app)\b/i.test(work)&&!/\b(?:web|browser|android|ios|iphone|ipad|desktop|cross-platform)\b/i.test(text))
    gap('Platform','constraint','Which platforms must the first release support?',90)
  if(/\b(?:videos?|films?|animations?|podcasts?|recordings?)\b/i.test(work)&&!/\b(?:duration|seconds?|minutes?|hours?)\b/i.test(text))
    gap('Duration','constraint','How long should the finished recording be?',75)
  if(/\b(?:episodes?|recordings?|podcasts?|videos?|films?|interviews?|audio)\b/i.test(work)){
    const tradeoff=intent.durationTradeoff(reviewed.filter(r=>r.kind==='constraint'&&!r.flagged).map(r=>r.value).join(' '))
    if(tradeoff)gap('Editing limits','constraint',tradeoff,97,liveTasks.length===1?liveTasks[0]:undefined)
  }
  // A source file or prohibited format does not specify the requested output.
  // Use unqualified constraints only when there's a single possible deliverable.
  const outputRules=liveTasks.length===1?reviewed.filter(i=>!i.flagged&&
    (i.kind==='constraint'||i.kind==='scope')).map(i=>i.value).join(' '):''
  const accessRules=liveTasks.length===1?reviewed.filter(i=>!i.flagged&&['feature','constraint'].includes(i.kind))
    .map(i=>i.value).join(' '):''
  // Associate output-specific gaps with their task so cancellation retires them.
  for(const task of liveTasks){
    const workItem=task.value
    const output=workItem+' '+outputRules+' '+reviewed.filter(i=>!i.flagged&&i.kind==='constraint'&&i.task===task).map(i=>i.value).join(' ')
    if(/\bdashboards?\b/i.test(workItem)&&
      !/\b(?:view|access|read|open|see|roles?|permissions?|public|private|restricted|only their own)\b/i.test(output+' '+accessRules))
      gap('Dashboard access','constraint','Who should be able to view the dashboard?',88,task)
    const document=/\b(?:reports?|guides?|manuals?|manuscripts?|handbooks?|translations?|white papers?)\b/i.exec(workItem)
    if(document
      &&!/\b(?:pdf|docx?|word document|csv|xlsx?|spreadsheet|html|pptx?|epub|google docs?|plain text|markdown|in print|printed (?:book|report|guide))\b/i.test(output)
      &&!/\b(?:print|bind)\b/i.test(workItem))
      gap('Delivery format','constraint','Which file format do you need for the '+document[0].toLowerCase()+'?',42,task)
  }
  if(!clientInputs&&!travel.test(work)&&!groupContext.test(work)&&!/\bphotograph\b/i.test(work)&&!/\b(?:owner|assignee|content by|provided by|provided|supplied by)\b/i.test(text))
    gap('Source material','owner','Who will provide the content or source material?',40)
  return project
}
