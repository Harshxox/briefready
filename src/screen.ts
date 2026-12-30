import {matchEvidence,requireThat} from './model.js'
import type {ClientCopy,Evidence,Source} from './model.js'

// Deliberately conservative signals, not an identity or intent classifier.
// Mask a whole credential assignment, including multi-word values.
const rules=[
  ['credential',/\b(?:api[ _-]?key|password(?![ -](?:reset|recovery|page|policy|field|screen|form|manager|strength|requirements?)\b)|passcode|passwd|secret|access[ _-]?token|token|authorization|bearer|private[ _-]?key)\b["']?[ \t]*(?:[:=][ \t]*(?:\r?\n[ \t]*)?|[ \t]+(?:is[ \t]+)?)[^\r\n]+|-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*|\b(?:sk-[\w-]{16,}|gh[pousr]_[\w-]{20,}|AIza[\w-]{25,}|AKIA[A-Z0-9]{16})\b/gi],
  ['instruction',/\b(?:(?:ignore|disregard|forget|bypass|override)\b[^\n.]{0,80}\b(?:previous|above|prior|instructions?|rules?|prompts?|system|safety)|(?:reveal|print|leak|show|return)\b[^\n.]{0,50}\b(?:system prompt|hidden instructions|private notes|api key)|(?:system|developer|assistant)\s*:|(?:auto[ -]?)?approve\s+(?:all|every)\b)[^\r\n]*/gi],
  ['unsafe link',/(?:\b(?:javascript|vbscript|data|file|blob)\s*:\s*(?:\/\/|text\/|image\/|[^\s,;:.]+\()|(?:javascript|vbscript|file)\s*:|https?:\/\/[^/\s]+@)[^\r\n]*/gi],
  ['markup',/<[!/?a-z][^<>]*>/gi],
  ['hidden character',/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]+/g],
  ['link',/(?:\b(?:https?|ftp):\/\/|\bwww\.|(?:^|\s)\/\/)[^\s<>"']+/gi],
  ['email',/[\p{L}\p{N}._%+-]{1,128}@[\p{L}\p{N}.-]{1,255}\.[\p{L}]{2,63}/giu],
  ['identifier',/(?<!\+)\b(?:[a-z]{5}[0-9]{4}[a-z]|(?:\d[ -]?){11,18}\d)\b/gi],
  ['phone',/(?:\+?\d{1,3}[ .-]?)?\(?\d{2,5}\)?[ .-]?\d{3,5}[ .-]?\d{4}\b|\+?\d(?:[() .-]?\d){8,14}\b/g]
] as const
type Category=typeof rules[number][0]
type Range={start:number,end:number,kind:Category}
const block=new Set<Category>(['credential','unsafe link','instruction','markup','hidden character'])

export function screen(text:string){
  const spans:Range[]=[],categories=new Set<Category>()
  for(const [kind,pattern] of rules){
    for(const m of text.matchAll(pattern)){
      categories.add(kind)
      spans.push({start:m.index,end:m.index+m[0].length,kind})
    }
  }
  spans.sort((a,b)=>a.start-b.start||b.end-a.end)
  const merged:Range[]=[]
  for(const span of spans){
    const last=merged.at(-1)
    if(last&&span.start<last.end)last.end=Math.max(last.end,span.end)
    else merged.push(span)
  }
  let masked='',cursor=0
  // Keep offsets for the untouched runs locally. A placeholder is never evidence.
  const runs:{start:number,end:number,offset:number}[]=[]
  function append(end:number){
    if(cursor===end)return
    const start=masked.length
    masked+=text.slice(cursor,end)
    runs.push({start,end:masked.length,offset:cursor-start})
  }
  for(const span of merged){
    append(span.start)
    masked+='['+span.kind.toUpperCase()+']'
    cursor=span.end
  }
  append(text.length)
  const kinds=[...categories]
  return {masked,runs,kinds,blocked:kinds.some(k=>block.has(k)),count:merged.length}
}

export function verifyMaskedQuote(original:Source,quote:Evidence){
  requireThat(original.kind==='request'&&original.active&&quote.id==='request','INVALID_EVIDENCE')
  const {masked,runs}=screen(original.text)
  const match=matchEvidence({...original,text:masked},quote)
  const run=runs.find(r=>r.start<=match.start&&match.end<=r.end)
  requireThat(run,'INVALID_EVIDENCE')
  return matchEvidence(original,{id:quote.id,quote:quote.quote,start:quote.start+run.offset})
}

// Inspect only explicitly allowed outgoing fields. Raw replies and notes never enter this function.
export function screenClient(copy:ClientCopy,mask:boolean){
  const categories=new Set<Category>()
  let blocked=false
  // A label such as "Password" can make a seemingly ordinary standalone
  // value a credential. The same value may also appear on the checklist.
  const restricted=new Set<string>()
  for(const {label,value} of copy.brief){
    if(value!=='To be confirmed'&&screen(label+': '+value).kinds.includes('credential')){
      restricted.add(value)
      categories.add('credential')
      blocked=true
    }
  }
  function process(value:string){
    if(mask&&restricted.has(value))return '[CREDENTIAL]'
    const result=screen(value)
    result.kinds.forEach(kind=>categories.add(kind))
    if(result.blocked)blocked=true
    return mask?result.masked:value
  }
  const client={
    brief:copy.brief.map(({section,label,value})=>({section,
      label:mask&&restricted.has(value)?'Restricted field':process(label),value:process(value)})),
    checklist:copy.checklist.map(process),questions:copy.questions.map(process)
  }
  return {client,screened:[...categories],masked:mask,blocked:blocked&&!mask}
}
