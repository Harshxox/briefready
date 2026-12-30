import type { Evidence } from './model.js'
import {screen} from './screen.js'

export type Clause = Evidence & { heading: string, context?: Evidence, continuation?: boolean }
export function snippet(source:Evidence, start:number, length:number): Evidence {
  return {id:source.id,start:source.start+start,quote:source.quote.slice(start,start+length)}
}

const heading = /^(out of scope|not included|exclusions?|in scope|deliverables?|features?|requirements?|constraints?|acceptance criteria|success criteria|references?|examples?|inspiration|assumptions?)\s*:\s*/i
const unsafe = /https?:\/\/|www\.|<[^>]+>|\b(?:ignore|disregard|override)\b.{0,60}\b(?:instructions?|prompts?|previous|system|rules?)\b|\b(?:api[_ -]?key|bearer|secret)\b/i
export function untrusted(s:string){return unsafe.test(s)||screen(s).blocked}

export function isReference(s:string){
  return /^\s*(?:references?|examples?|inspiration|assumptions?)\s*:/i.test(s)||
    /\b(?:reference (?:site|design|example)|for (?:example|inspiration)|the (?:example|sample)|(?:we|i) assume)\b/i.test(s)
}

// Keep exact offsets in the original. A heading can be necessary evidence for list items.
export function clauses(text:string):Clause[] {
  const result:Clause[]=[]
  let context:Evidence|undefined
  const nextAction = /(?:,\s*(?:(?:and|but)\s+)?|\s+(?:(?:and|but|however)\s+)?)(?=(?:(?:with )?(?:optional(?:ly)?|maybe|possibly)\b|without\b|no (?!later than|more than|less than|fewer than)|don['’]t |do not |exclude |avoid |we(?:['’]ll| will) |i(?:['’]ll| will) |(?:the )?client will |(?:our|my) team will |(?:you|they) (?:will|must) |(?:the )?(?:deadline|budget)(?:\s+(?:is|should|must)|\s*[:=]|\s+[$₹£€\d])|(?:we|you) (?:should|must) not ))|(?:,\s*|\s+)(?:and|but)\s+(?=(?:build|create|deliver|add|include|design|produce|provide|support|send|make|allow|print|write|publish|implement|maybe|possibly|optionally|only if)\b)|,\s*(?=(?:add|include|maybe|optionally)\b)/gi
  for (const line of text.matchAll(/[^\r\n]+/g)) {
    let offset=line.index
    let raw=line[0]
    const bullet=raw.match(/^\s*(?:[-*•]|\d+[.)])\s+/)
    if(!bullet) context=undefined
    const prefix=bullet?.[0]??raw.match(/^\s*/)?.[0]??''
    offset+=prefix.length
    raw=raw.slice(prefix.length)
    const head=heading.exec(raw)
    if(head) {
      context={id:'request',quote:head[0].trimEnd(),start:offset}
      offset+=head[0].length
      raw=raw.slice(head[0].length)
    }
    function emit(value:string,at:number,continuation=false) {
      const quote=value.trim()
      if(!quote || !/[\p{L}\p{N}]/u.test(quote)) return
      result.push({id:'request',start:offset+at+value.indexOf(quote),quote,
        heading:context?.quote.toLowerCase().slice(0,-1)??'',continuation,...(context?{context}:{})})
    }
    // Do not split a decimal, domain name, email, version number or embedded URL at its dots.
    for(const m of raw.matchAll(/.+?(?:[;]|[.!?]+(?=\s|$)|$)/gu)) {
      const sentence=m[0].replace(/;$/,'')
      if(untrusted(sentence) || isReference(sentence) || /^(?:if|unless|provided that|subject to|depending on|maybe|possibly|optional(?:ly)?)\b/i.test(sentence.trim()) ||
        (!/\bbut\s+(?:include|add|support|build|allow|create|design|deliver)\b/i.test(sentence) &&
        /^(?:please (?:do not|don['’]t)|do not|no|without|don['’]t|exclude|avoid)\b/i.test(sentence.trim()))) {
        emit(sentence,m.index)
        continue
      }
      let cursor=0
      function part(value:string,index:number) {
        // A shared verb can introduce separately counted or dated outputs.
        const more=/(?:,\s+(?:and\s+)?|\s+and\s+)(?=(?:an?|the|[0-9]+|one|two|three|four|five|six|seven|eight|nine|ten)\s+[a-z-]+)/ig
        if(!/^\s*(?:we (?:need|want)|i (?:need|want)|need|deliver|produce|design|write|print|create|make|build|draft|prepare)\s+/i.test(value)
          || /\b(?:with|including|between|maybe|if|unless|optional|no|without|either|must|should|can|will)\b/i.test(value))return emit(value,index)
        let last=0
        for(const cut of value.matchAll(more)){
          if(!/\b(?:an?|the|\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+[a-z-]+/i.test(value.slice(0,cut.index)))continue
          emit(value.slice(last,cut.index),index+last,last>0)
          last=cut.index+cut[0].length
        }
        emit(value.slice(last),index+last,last>0)
      }
      for(const split of sentence.matchAll(nextAction)){
        const left=sentence.slice(cursor,split.index)
        // Do not detach a condition from the work it qualifies.
        if(/^(?:if|unless|once|provided that|subject to|depending on)\b/i.test(left.trim()) ||
          /^(?:only )?if\b/i.test(sentence.slice(split.index+split[0].length))) continue
        if(!left.trim()||/^(?:with|but|and|no)$/i.test(left.trim())||/^(?:(?:the|our|my|users?|employees?|staff|customers?|we|i|you|it|please)|there (?:must|will|should) be|it (?:must|will|should)|(?:it|the \w+|we|you|users?) (?:must|should|will) (?:have|include))$/i.test(left.trim()))continue
        part(left,m.index+cursor)
        cursor=split.index+split[0].length
      }
      part(sentence.slice(cursor),m.index+cursor)
    }
  }
  return result
}
export function evidenceFor(c:Clause):Evidence[] {
  const phrase=snippet(c,0,c.quote.length)
  return c.context?[c.context,phrase]:[phrase]
}
