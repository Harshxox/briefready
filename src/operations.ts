import {date,uncertainDate,exclusion,tentative,vague} from './language.js'
import type {Kind} from './model.js'

// A condition on runtime behaviour differs from a condition on the project scope.
// Keep the entire sentence as evidence even when a restriction becomes its own row.
type Part = {label:string,kind:Kind,value:string,question?:string,priority?:number,subject?:string}
const trigger=/^(?:if|when|whenever)\s+([^,?]{3,150}),\s*(?:then\s+)?((?:keep|retain|show|display|notify|alert|send|log|mark|set|use|reject|discard|block|wait|stop|route|flag|retry|hide|return|record|skip|store)\b.+)$/i
const eligibility=/^(?:import|include|accept|process|export|retain|migrate|transfer|copy|sync|load|count)\s+only\s+.{2,180}\b(?:before|after|between|since|from|until|through|on)\b/i
const splitRule=/^(.{3,350}?),\s*(?:but\s+)?(never|not)\s+(.+)$/i
const release=/^((?:publish|release|launch|ship|send|deploy|distribute|print)\s+(.{1,80}?))\s+only (?:after|once|when)\s+(.+)$/i
const separate=/^(?:leave|keep|exclude|omit|remove)\s+(.{1,85}?)\s+(?:out of|from)\s+(.{1,100}?),?\s+but\s+((?:list|put|record|export|save|send|include|write)\s+)(them|it|these|those)\s+((?:in|to|as|on)\s+(?:a |an |the )?(?:separate|different|second)\s+.{1,80})$/i
export const latency=/\b(?:near[- ]real[- ]time|real[- ]time|instantly|instantaneous(?:ly)?|low[- ]latency)\b/i
export const migration=/^(?:move|migrate|transfer|consolidate|merge|import|convert|combine)\s+.{2,200}\b(?:to|into|onto|from|across)\s+.+/i
export const milestone=/^(?:pilot|trial|rollout|roll-out|go[- ]live|beta|deployment|first release)\b/i
export const timeframe=/^(?:then\s+)?(?:finish|deliver|complete|ship|send|submit|return|provide|release)\s+(?:the\s+)?(?:rest|balance|remainder|remaining\b.{0,50})\s+(?:within|by|after)\s+/i

export const hasSeparateOutput=(sentence:string)=>separate.test(sentence.trim())

// Scope permission is unresolved even when it precedes an imperative verb.
const discretionary=/\b(?:approv\w*|authori[sz]\w*|sign[ -]?off|permits?|budget|possible|time|funding|feasible|convenient|appropriate|necessary|needed|requested|required|optional|agreed|decide|want|like|can|enough|available|permission|allowed|ready|funds|prefer\w*|resources|we choose)\b/i
function runtimeTrigger(body:string){
  const match=trigger.exec(body)
  return match && /\s/.test(match[1]!.trim()) && !discretionary.test(match[1]!)
    && !tentative.test(match[2]!) && !/\b(?:maybe|might|could|possibly|pending|unless)\b/i.test(match[1]!)
}
export function operations(body:string):Part[]|undefined{
  const fact=(label:string,value=body,kind:Kind='constraint'):Part=>({label,kind,value})
  const ask=(label:string,question:string,priority:number):Part=>({label,kind:'constraint',value:'',question,priority})
  if(/\b(?:if possible|ideally|prefer\w*|would like)\b/i.test(body)&&/\bdowntime\b/i.test(body))
    return [ask('Downtime target','How much downtime, if any, is acceptable during the switch?',95)]
  if(/\b(?:two|multiple|several|both)\s+(?:users?|people|buyers?|visitors?|customers?|guests?)\b/i.test(body)
    && /\b(?:same|last|final)\s+\w+/i.test(body)&&/\b(?:together|at once|simultaneously|same time|concurrent\w*)\b/i.test(body)
    && !/\b(?:first wins|must|shall|should win)\b/i.test(body))
    return [ask('Simultaneous requests','If two people try to reserve the '+(/\b(?:last|same|final) (?:seat|slot|room|place|item|ticket)\b/i.exec(body)?.[0]??'last available item')+' at once, who gets it and what should the other person see?',99)]
  if(eligibility.test(body)&&!tentative.test(body.replace(/\beven if\b/gi,''))&&!exclusion.test(body)){
    const cutoff=date.exec(body)
    if(cutoff&&uncertainDate(cutoff[0]))return [ask('Eligibility cutoff','What exact date applies to the eligibility rule?',96)]
    return [fact('Eligibility rule')]
  }
  const lead=/^(?:if|when|once|whenever)\s+([^,]{1,155}),/i.exec(body)
  if(lead&&discretionary.test(lead[1]!))
    return [ask('Conditional request','Is this work required, and what has to happen before it can start?',85)]
  const triggered=runtimeTrigger(body)
  if(!triggered&&tentative.test(body))return
  if(!triggered&&/^(?:when|once|if|unless)\b/i.test(body))return
  const pair=separate.exec(body)
  if(pair&&!exclusion.test(pair[3]!+pair[5]!)){
    return [fact('Exclusion',body.slice(0,body.search(/\s+but\s+/i)).replace(/,$/,''),'exclusion'),
      fact('Deliverable',pair[3]!+pair[1]+' '+pair[5],'deliverable')]
  }
  const split=splitRule.exec(body)
  if(split&&!exclusion.test(split[1]!)&&(triggered||/\b(?:must|shall|only|requires?)\b/i.test(split[1]!))){
    const value=split[1]!
    const forbidden=split[2]+' '+split[3]
    // Preserve the trigger or the subject. A detached "never" would change its scope.
    const context=triggered?value.slice(0,value.indexOf(',')):value.split(/\s+(?:must|shall|requires?)\b/i)[0]
    return [fact('Business rule',value),fact('Exclusion',context+' — '+forbidden,'exclusion')]
  }
  if(exclusion.test(body))return
  if(triggered)return [fact('Business rule')]
  if(/^(?:(?:(?:the )?(?:devices?|clients?|kiosks?|apps?|tablets?|records?|changes?) (?:must |should |will )?)?sync(?:s|hroni[sz]e[sd]?)? .{0,100}\b(?:reconnect\w*|online|connected|connection returns)|(?:merge|ignore|flag|discard|reject) duplicates?|(?:first|last) write wins)\b/i.test(body)&&!body.match(vague))
    return [fact('Sync rule')]
  if(/^(?:suppress|pause|mute|suspend|disable|silence)\s+(?:all |the )?(?:alerts?|notifications?|messages?|warnings?|alarms?|reminders?)\s+(?:during|while|until|outside)\s+.+/i.test(body)&&!body.match(vague))
    return [fact('Notification pause')]
  const gate=release.exec(body)
  if(gate)return [{...fact('Release condition'),subject:gate[2]!}]
  if(latency.test(body)&&/^(?:make it|keep it|it should|it must|it needs|we want it|we need it|updates? should)\b/i.test(body))
    return [ask('Update latency','What is the maximum delay in seconds between an event and the update appearing?',97)]
  if(/^(?:we|i|our team)\s+(?:already\s+)?(?:have|use|run|operate)\s+(?:an?|the|our|existing|current)\s+/i.test(body))
    return [fact('Existing setup',body,'scope')]
  if(/^(?:quote|price|estimate|cost)\s+.+\s+separately$/i.test(body))
    return [fact('Separate quote',body,'deliverable')]
  if(migration.test(body)&&!date.test(body)&&!body.match(vague))return [fact('Deliverable',body,'deliverable')]
  if(/^(?:hold|reserve|lock|retain|keep)\s+.+\s+for\s+[\w.-]+ (?:seconds?|minutes?|hours?|days?|weeks?|months?|years?)\b/i.test(body))
    return [fact('Hold duration')]
  if(/^(?:round|redact|mask|blur|truncate|generalise|generalize|anonymi[sz]e|obscure)\s+.+/i.test(body))
    return [fact('Data handling')]
  if(/^[\p{L}-]+s\s+(?:need|require|get|receive|must receive)\s+(?:the|their|an?)\s+.+/iu.test(body))
    return [fact('Access requirement')]
  if(!body.match(vague)&&/^(?:an?|one|each)\s+.+\s+(?:is|was|must|should|can|has|needs|requires|means|may|will|shall)\s+.+/i.test(body)&&!date.test(body))
    return [fact('Business rule')]
  const phases=/^(.{1,250}\buntil\s+.{2,95}),\s*then\s+((?:release|open|allow|send|return|remove|make)\b.+)$/i.exec(body)
  if(phases){
    const cutoff=phases[1]!.split(/\buntil\s+/i).at(-1)!
    const subject=/^(.{1,65}?)\s+(?:must|shall|should|will)\s+/i.exec(phases[1]!)?.[1]
    if(!subject)return [fact('Release rule')]
    const release=phases[2]!.replace(/\bones\b/i,()=>subject.toLowerCase())
    return [fact('Availability',phases[1]),fact('Release rule','At '+cutoff+', '+release)]
  }
}

export function matchingTask<T extends {value:string}>(tasks:T[],subject:string){
  const terms=(s:string)=>s.toLowerCase().match(/[\p{L}\d]+/gu)?.filter(t=>!['the','a','an','our','their','for','in','to','of','on','with','by','is','due'].includes(t))??[]
  const names=terms(subject)
  if(!names.length)return
  const candidates=tasks.filter(t=>names.every(n=>terms(t.value).includes(n)))
  return candidates.length===1?candidates[0]:undefined
}
