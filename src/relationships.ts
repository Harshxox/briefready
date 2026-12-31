import type {Finding} from './conflicts.js'
import type {Row} from './model.js'
import {countKey,quantity} from './checks.js'
import {matchingTask} from './operations.js'

const wordCount='(?:\\d{1,4}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|fifty)'
const sub=new RegExp('\\b('+wordCount+')\\s+(?:guests? |people |students? |attendees? |participants? )?(?:need|require|want|get|will need)\\s+(.{1,64}?)(?=,?\\s+(?:and\\s+)?'+wordCount+'\\s+|$)','gi')
export const overlap=/\b(?:both|overlap\w*)\b/i
export const groupContext=/\b(?:guests?|attendees?|participants?|people|students?|meals?|catering|lunch|dinner)\b/i
export const travel=/\b(?:trip|itinerary|tour|vacation|travel plan|excursion)\b/i
export const included=/\b(?:including|counts? (?:towards?|as (?:one|part) of)|included in|part of (?:the |our )?(?:total|\d+)|one of the)\b/i
export const sample=/\b(?:pilot|sample|prototype|proof|trial unit)\b/i
const baseUnit=(s:string)=>s.trim().toLowerCase().split(' ').at(-1)!.replace(/s$/,'')
const number=(s:string)=>Number(countKey(s))
const rate=(s:string)=>/\b(?:per|for each)\s+([\p{L}-]+)\b/iu.exec(s)?.[1]?.toLowerCase()
const cost=(s:string)=>{
  const price=/([₹$€£]|INR|USD|EUR|GBP)\s*([\d,]+(?:\.\d+)?)(\s*k\b)?/i.exec(s)
  if(!price)return
  const currencies:Record<string,string>={'₹':'INR','$':'USD','€':'EUR','£':'GBP'}
  return (currencies[price[1]!]??price[1]!.toUpperCase())+' '+Number(price[2]!.replace(/,/g,''))*(price[3]?1000:1)
}
function overlapCount(s:string){
  if(/^(?:none|no (?:guests?|attendees?|students?|overlap))\b/i.test(s))return 0
  return number(s.trim().split(/\s+/)[0]!)
}

const mealGroup=new RegExp('\\b'+wordCount+'\\s+((?:vegan|vegetarian|gluten[- ]free|nut[- ]free|dairy[- ]free|halal|kosher|allergen[- ]free)\\s+(?:meals?|portions?|options?))\\b','gi')
export function subgroups(body:string){
  const direct=Array.from(body.matchAll(sub),match=>({start:match.index,phrase:match[0],description:match[2]!}))
  return direct.length?direct:Array.from(body.matchAll(mealGroup),match=>({start:match.index,phrase:match[0],description:match[1]!}))
}

// Only infer a parent when there is a single matching output. Explicit rules
// apply to a unit even if the task uses a plural ("each stand" / "stands").
export function linkDetails(items:Finding[],tasks:Finding[]){
  const outputs=tasks.filter(t=>t.label!=='Separate quote')
  const main=outputs.filter(t=>!sample.test(t.value))
  const one=main.length===1?main[0]:undefined
  for(const item of items){
    if(item.task||item.kind==='deliverable'||(!item.value&&item.label!=='Group overlap'))continue
    if(['Group requirement','Group overlap','Included quantity','Included milestone','Booking condition'].includes(item.label)){
      if(one)item.task=one
      continue
    }
    if(item.kind==='exclusion'){
      const verb=/^(?:do not|don['’]t|never)\s+([\p{L}-]+)\b/iu.exec(item.value)?.[1]?.toLowerCase()
      const matches=outputs.filter(t=>t.value.split(' ')[0]!.toLowerCase()===verb)
      if(matches.length===1)item.task=matches[0]!
      continue
    }
    if(item.kind!=='acceptance'&&item.label!=='Business rule')continue
    const target=/^(?:the |every |each )?([\p{L}-]+) (?:must|shall|needs?|requires?|should|passes?|is accepted)\b/iu.exec(item.value)
    if(target){
      const unit=baseUnit(target[1]!)
      const matches=outputs.filter(t=>t.value.replace(/\s+(?:per|for each)\s+.*$/i,'').split(/\s+/).some(w=>baseUnit(w)===unit))
      const parent=matches.length===1?matches[0]:undefined
      if(parent)item.task=parent
    }
    if(!item.task&&item.kind==='acceptance'&&outputs.length===1)item.task=outputs[0]!
  }
}

export function taskForDate(tasks:Finding[],target:string){
  return matchingTask(tasks,target)??matchingTask(tasks,target.replace(/^(?:final|finished|completed) /i,''))
}

// Do not silently turn incidental numbers (areas, IDs, dates) into output counts.
// Arithmetic uses explicit units and only reviewed inputs.
export function calculations(rows:Row[]){
  const ready=rows.filter(r=>r.ready)
  const outputs=ready.filter(r=>r.kind==='deliverable')
  const counts=ready.filter(r=>r.kind==='quantity'&&r.parent).flatMap(row=>{
    const task=outputs.find(t=>t.id===row.parent)
    const q=quantity(row.value)
    if(!task||!q||!Number.isSafeInteger(+q.amount)||+q.amount<1||
      !task.value.toLowerCase().includes(q.noun)||!row.evidence.some(e=>quantity(e.quote)?.amount===q.amount))return []
    const name=row.value.replace(/^\S+\s+/,'')
    return [{row,task,unit:baseUnit(q.noun),amount:+q.amount,name}]
  })
  const proposals:{id:string,value:string}[]=[]
  for(const current of counts){
    const {row,task,amount,unit}=current
    const per=/\b(?:per|for each)\s+([\p{L}-]+)\b/iu.exec(task.value)
    if(per&&task.evidence.some(e=>e.quote.toLowerCase().includes(per[0].toLowerCase()))){
      const bases=counts.filter(c=>c.task!==task&&c.unit===baseUnit(per[1]!))
      if(bases.length===1&&/^[a-z-]{2,24}$/.test(unit)){
        const base=bases[0]!
        const total=base.amount*amount
        const plural=amount===1&&total!==1&&!/s$/i.test(current.name)?current.name+'s':current.name
        proposals.push({id:base.row.id+'/'+row.id,value:base.amount+' '+base.name+' × '+amount+' '+current.name+' per '+base.unit+' = '+total+' '+plural})
      }
    }
    if(per)continue
    const isExtra=(c:typeof current)=>/\b(?:extra|additional)\b/i.test(c.row.value)||c.task.evidence.some(e=>/^plus\s/i.test(e.quote))
    const extra=counts.filter(c=>c.task!==task&&c.unit===unit&&!rate(c.task.value)&&isExtra(c))
    if(extra.length===1&&!isExtra(current)&&counts.filter(c=>c.unit===unit).length===2)
      proposals.push({id:row.id+'/'+extra[0]!.row.id,value:amount+' + '+extra[0]!.amount+' additional = '+(amount+extra[0]!.amount)+' '+unit+'s in total'})
    // "Plus one pilot" identifies another output but does not name a
    // unit. Only total it with lessons when the source says "pilot lesson".
    const part=ready.find(r=>r.parent===task.id&&r.label==='Included milestone')
      ??ready.find(r=>r.parent===task.id&&r.label==='Included quantity'&&/^including /i.test(r.value))
    if(part&&ready.some(r=>r.parent===task.id&&r.label==='Included quantity'&&included.test(r.value))){
      const count=quantity(part.value.replace(/^(including|deliver|send|submit|supply|provide) (?:an?|the) /i,'$1 one '))
      if(count&&+count.amount<amount)
        proposals.push({id:row.id+'/'+part.id,value:amount+' '+unit+'s − '+count.amount+' included = '+(amount-Number(count.amount))+' remaining'})
    }
  }
  return proposals
}

export function groupQuestion(items:Finding[]){
  const groups=items.filter(r=>r.label==='Group requirement'&&r.value)
  if(groups.length!==2)return 'How many people belong to more than one group?'
  const party=items.some(r=>/\bguests?\b/i.test(r.value))?'guests':'people'
  const names=groups.map(g=>subgroups(g.value)[0]?.description)
  if(!names[0]||!names[1])return 'How many people belong to more than one group?'
  return 'How many '+party+', if any, need both '+names[0]+' and '+names[1]+'?'
}

export function relationshipWarnings(rows:Row[]){
  const issues:{ids:string[],message:string}[]=[]
  function report(message:string,...items:Row[]){issues.push({message,ids:items.map(x=>x.id)})}
  for(const row of rows){
    const quotes=row.evidence.map(e=>e.quote)
    if(row.kind==='deliverable'||row.label==='Budget'){
      const rates=quotes.map(rate)
      if((rate(row.value)||rates.every(Boolean))&&!rates.includes(rate(row.value)))
        report('Check the unit rate. The per-unit wording differs from the source.',row)
    }
    if(row.label==='Budget'&&quotes.some(q=>cost(q))&&!quotes.some(q=>!!cost(q)&&cost(q)===cost(row.value)))
      report('The budget amount or currency differs from the source.',row)
    if(row.label==='Budget'){
      const limit=(s:string)=>/\b(?:under|below|less than)\b/i.test(s)?'<':
        /\b(?:at most|no more than|up to|must not exceed|not more than|within)\b/i.test(s)?'<=':''
      if(quotes.every(q=>limit(q))&&!quotes.some(q=>limit(q)===limit(row.value)))
        report('Check the budget limit. The upper bound has changed.',row)
    }
    if(row.kind==='exclusion'&&row.label==='Outside budget'&&!/\b(?:extra|separately|outside|exclude\w*|excluding|except|not|without)\b/i.test(row.value))
      report('Keep the budget exception explicit.',row)
    if(row.label==='Included milestone'&&quantity(row.value)&&
      !quotes.some(q=>quantity(q)?.amount===quantity(row.value)?.amount))
      report('The milestone count differs from its source.',row)
  }
  const groups=rows.filter(r=>r.label==='Group requirement')
  const caps=rows.filter(r=>r.kind==='quantity'&&/\b(?:people|guests?|students?|attendees?|participants?)\b/i.test(r.value))
  const counts=groups.map(g=>number(g.value.split(' ')[0]!))
  const total=caps.length===1?Number(quantity(caps[0]!.value)?.amount):NaN
  for(const [i,g] of groups.entries()){
    if(counts[i]!>total)report('A subgroup exceeds the stated headcount.',caps[0]!,g)
    if(!g.evidence.some(e=>subgroups(e.quote).some(part=>number(part.phrase.split(' ')[0]!)===counts[i])))
      report('The subgroup count does not match its source.',g)
  }
  if(groups.length===2){
    const common=rows.find(r=>r.label==='Group overlap'&&r.status==='Confirmed')
    if(common){
      const n=overlapCount(common.value)
      if(Number.isFinite(n)&&!common.evidence.some(e=>overlapCount(e.quote)===n))
        report('The overlap count differs from its source.',common)
      if(n>Math.min(...counts)||counts[0]!+counts[1]!-n>total)
        report('The group counts and overlap cannot fit the stated headcount.',common,...groups)
    }
  }
  for(const rule of rows.filter(r=>r.label==='Included quantity'&&r.parent)){
    const total=rows.find(r=>r.kind==='quantity'&&r.parent===rule.parent)
    const part=rows.find(r=>r.label==='Included milestone'&&r.parent===rule.parent)
    const declared=quantity(rule.value),count=total&&quantity(total.value)
    if(total&&count&&declared&&!/^including /i.test(rule.value)&&baseUnit(declared.noun)===baseUnit(count.noun)&&count.amount!==declared.amount)
      report('The stated total disagrees with the included quantity.',rule,total)
    const includedPart=part??(/^including /i.test(rule.value)?rule:undefined)
    if(total&&count&&includedPart){
      const n=Number(quantity(includedPart.value.replace(/^including an? /i,'including one '))?.amount)
      if(n>Number(count.amount))report('The included milestone exceeds the stated total.',includedPart,total)
      const rest=rows.find(r=>r.parent===rule.parent&&r.label==='Completion window'&&/\bremaining\b/i.test(r.value))
      const remaining=rest&&quantity(rest.value)
      if(rest&&remaining&&baseUnit(remaining.noun)===baseUnit(count.noun)&&Number.isFinite(n)&&n+Number(remaining.amount)!==Number(count.amount))
        report('The included and remaining quantities do not add up to the agreed total.',total,includedPart,rest)
    }
  }
  return issues
}
