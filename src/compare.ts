import type {Row} from './model.js'
import {exclusion, tentative} from './language.js'
import {countKey,when,quantity,measurementIssue} from './checks.js'

const clean=(s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
const stop=/^(?:a|an|the|for|is|it|by|to|this|that|are|we|i|will|should|must|would|of|with|need|use|include|no|not|can|want|provide|have|only|assume|there|do)$/
function words(text:string){
  return clean(text).split(' ').filter(w=>w.length>1&&!stop.test(w)).map(w=>w.replace(/s$/,''))
}
function negative(text:string){
  return exclusion.test(text.replace(/\b(?:no later than|no more than|not only|not less than|not more than)\b/gi,''))
}
function count(s:string){
  return quantity(s)?.amount??(/^\s*\d+\s*$/.test(s)?countKey(s.trim()):'')
}
const uncertain={status:'unverified',title:'Needs evidence',reason:'The quote does not establish this assumption. Ask the client before including it.'}
const possible=(reason:string)=>({status:'mismatch',title:'Possible mismatch',reason})

// Only return fixed feedback. Never pass private input to question generation or client copy.
export function compareAssumption(row:Row, note:string){
  if(!note.trim())return null
  if(!row.evidence.length)return {...uncertain,reason:'There is no client quote for this decision yet.'}
  if(row.status==='Unclear'&&row.evidence.length>1&&/conflict$|^Access rules$/i.test(row.label))
    return possible('The source statements disagree. Choosing either interpretation needs a client decision.')
  if(row.status!=='Confirmed')return {...uncertain,reason:'The source is still unclear. Check the condition or ask for a concrete answer.'}
  const statement=note.trim().replace(/^(?:i|we) (?:think|assume|expect) (?:that )?/i,'')
  const evidence=row.evidence.map(e=>e.quote)
  const mismatch=measurementIssue(evidence.join(' '),statement)
  if(mismatch)return possible(mismatch)
  // A list heading can change the meaning of a quote (e.g. "Out of scope:").
  if(evidence.length===1&&evidence[0]!.trim().toLowerCase().replace(/[.!?]$/,'')===statement.toLowerCase().replace(/[.!?]$/,'')&&clean(statement).length>1)
    return {status:'match',title:'Same wording',reason:'This matches a linked quote. You still need to check its meaning and approve the decision.'}
  const terms=new Set(words(statement))
  const relevant=evidence.filter(s=>words(s).some(w=>terms.has(w)))
  if(row.kind==='quantity'||relevant.length){
    const a=count(statement), b=evidence.map(count).find(Boolean)
    if(a&&b&&a!==b)return possible('The two quantities differ. Ask how many items are required.')
  }
  if(row.kind==='date'||row.kind==='owner'||relevant.length){
    const a=when(statement), b=evidence.map(when).find(Boolean)
    if(a&&b&&a!==b)return possible('The dates differ. Check which action each date belongs to.')
    if(row.kind==='owner'&&a&&b&&/\b(?:deadline|due|delivery|finish|launch)\b/i.test(statement)&&
      evidence.some(s=>/\b(?:send|supply|provide|share|upload)\b/i.test(s)))
      return possible('A handoff date may have been mistaken for the final delivery date.')
  }
  if(relevant.length){
    // A single quote may also contain an excluded sibling decision.
    const split=evidence.some(s=>/,\s*(?:but )?(?:not|never)\b/i.test(s))
    if((row.kind==='exclusion'||(!split&&evidence.some(negative)))!==negative(statement))
      return possible('One version excludes something the other appears to include.')
    const combined=relevant.join(' ')
    if(row.kind==='owner'&&/\b(?:we|i|client|our team)\b/i.test(combined)&&
      /\b(?:developer|designer|agency|freelancer|vendor)\b/i.test(statement))
      return possible('The client and the project team may expect different people to own this task.')
    const role=(s:string)=>/\bonly (?:the )?([\p{L} -]{2,45}?) (?:can|may|must|should|are allowed to) (\w+)/iu.exec(s)
    const original=role(combined),assumed=role(statement)
    if(original&&assumed&&clean(original[2]!)===clean(assumed[2]!)&&clean(original[1]!)!==clean(assumed[1]!))
      return possible('The named roles differ. Confirm which group has this permission.')
    if(/\bonly\b/i.test(combined)&&/\b(?:everyone|anyone|all staff|all users)\b/i.test(statement))
      return possible('The proposed audience may be broader than the client allows.')
    if(tentative.test(combined)&&!tentative.test(statement))
      return possible('The source contains a condition that the assumption may omit.')
  }
  return uncertain
}
