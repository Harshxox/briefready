import type { Evidence } from './model.js'
import {hasSeparateOutput} from './operations.js'
import {screen} from './screen.js'
import {action,requestPrefix,tentative,date} from './language.js'

export type Clause = Evidence & { heading: string, context?: Evidence, continuation?: boolean, shared?: Evidence }
export function snippet(source:Evidence, start:number, length:number): Evidence {
  return {id:source.id,start:source.start+start,quote:source.quote.slice(start,start+length)}
}

const heading = /^(out of scope|not included|exclusions?|in scope|deliverables?|features?|requirements?|constraints?|acceptance criteria|success criteria|references?|examples?|inspiration|assumptions?)\s*:\s*/i
const unsafe = /https?:\/\/|www\.|<[^>]+>|\b(?:ignore|disregard|override)\b.{0,60}\b(?:instructions?|prompts?|previous|system|rules?)\b|\b(?:api[_ -]?key|bearer|secret)\b/i
export function untrusted(s:string){return unsafe.test(s)||screen(s).blocked}

export function isReference(s:string){
  if(/^\s*the sample (?:counts? (?:towards?|as (?:one|part) of)|is (?:included in|part of)) (?:the |our )?(?:total|\d|one\b|two\b|three\b|four\b|five\b|six\b|seven\b|eight\b|nine\b|ten\b)/i.test(s))return false
  return /^\s*(?:references?|examples?|inspiration|assumptions?)\s*:/i.test(s)||
    /\b(?:reference (?:site|design|example)|for (?:example|inspiration)|the (?:example|sample)|(?:we|i) assume)\b/i.test(s)
}

// Keep exact offsets in the original. A heading can be necessary evidence for list items.
export function clauses(text:string):Clause[] {
  const result:Clause[]=[]
  let context:Evidence|undefined
  const nextAction = /,\s*then\s+(?=(?:finish|deliver|complete|ship|send|submit|return|provide|produce|create|design|build)\b)|(?:,\s*(?:(?:and|but)\s+)?|\s+(?:(?:and|but|however)\s+)?)(?=(?:(?:with )?(?:optional(?:ly)?|maybe|possibly)\b|without\b|no (?!later than|more than|less than|fewer than)|don['’]t |do not |exclude |omit |leave out |avoid |we(?:['’]ll| will) |i(?:['’]ll| will) |(?:the )?client will |(?:our|my) team will |(?:you|they) (?:will|must) |(?:the )?(?:deadline|budget)(?:\s+(?:is|should|must)|\s*[:=]|\s+[$₹£€\d])|(?:we|you) (?:should|must) not ))|(?:,\s*|\s+)(?:and|but)\s+(?=(?:show|display|let|list|build|create|deliver|add|include|design|produce|provide|support|send|make|allow|print|write|publish|implement|maybe|possibly|optionally|only if)\b)|,\s*(?=(?:add|include|maybe|optionally)\b)/gi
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
      if(hasSeparateOutput(sentence)||untrusted(sentence) || isReference(sentence) || /^(?:if|unless|provided that|subject to|depending on|maybe|possibly|optional(?:ly)?)\b/i.test(sentence.trim()) ||
        (!/\bbut\s+(?:include|add|support|build|allow|create|design|deliver)\b/i.test(sentence) &&
        /^(?:please (?:do not|don['’]t)|do not|no|without|don['’]t|exclude|omit|leave out|avoid)\b/i.test(sentence.trim()))) {
        emit(sentence,m.index)
        continue
      }
      // "Both due by ..." applies only to outputs from this sentence. Keep
      // the original location of the qualifier, even after the list is split.
      const suffix=/,\s*(?=(?:excluding|not including|but not|without|no |do not |omit |avoid |exclude )\b)/i.exec(sentence)
      const main=suffix&&/,\s*(?:all|both)\s+(?:due\s+)?(?:by|on|before)\s+/i.test(sentence.slice(0,suffix.index))?sentence.slice(0,suffix.index):sentence
      const shared=/,\s*((?:all|both)\s+(?:due\s+)?(?:by|on|before)\s+[^.!?;]{3,75})[.!]?$/i.exec(main)
      const first=result.length
      const list=shared?sentence.slice(0,shared.index):sentence
      let cursor=0
      function part(value:string,index:number) {
        const task=value.trim().replace(requestPrefix,'')
        const positive=action.test(task)&&!tentative.test(value)&&!value.trim().endsWith('?')
        const budget=/\s+(?=(?:under|below|within|up to|for less than|for at most|for about)\s+(?:[₹$€£]|INR|USD)\s*\d)/i.exec(value)
        if(positive&&budget&&budget.index>5){
          part(value.slice(0,budget.index),index)
          emit(value.slice(budget.index),index+budget.index)
          return
        }
        const restriction=/(?:,\s*|\s+)(?=(?:excluding|but not|not including)\b)/i.exec(value)
        if(restriction&&(positive||/^\s*(?:we|i) need\b/i.test(value)&&!tentative.test(value)&&!value.trim().endsWith('?'))
          &&!/\b(?:if|unless|maybe|without|optional|no|budget|price|cost)\b|[₹$€£]|\b(?:INR|USD)\b/i.test(value.slice(0,restriction.index))){
          const tail=restriction.index+restriction[0].length
          part(value.slice(0,restriction.index),index)
          emit(value.slice(tail),index+tail)
          return
        }
        // A shared verb can introduce separately counted or dated outputs.
        const more=/(?:,\s+(?:and\s+)?|\s+(?:and|plus)\s+)(?=(?:an?|the|[0-9]+|one|two|three|four|five|six|seven|eight|nine|ten)\s+[a-z-]+)/ig
        if(!/^\s*(?:we (?:need|want)|i (?:need|want)|need|deliver|supply|produce|design|write|print|create|make|build|draft|prepare)\s+/i.test(value)
          || /\b(?:with|including|between|maybe|if|unless|optional|no|without|either|must|should|can|will)\b/i.test(value))return emit(value,index)
        let last=0
        for(const cut of value.matchAll(more)){
          if(!/\b(?:an?|the|\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+[a-z-]+/i.test(value.slice(0,cut.index)))continue
          emit(value.slice(last,cut.index),index+last,last>0)
          last=cut.index+cut[0].length
        }
        emit(value.slice(last),index+last,last>0)
      }
      for(const split of list.matchAll(nextAction)){
        const left=sentence.slice(cursor,split.index)
        // Do not detach a condition from the work it qualifies.
        if(/^(?:if|when|unless|once|provided that|subject to|depending on)\b/i.test(left.trim()) ||
          /^(?:only )?if\b/i.test(sentence.slice(split.index+split[0].length))) continue
        if(!left.trim()||/^(?:with|but|and|no)$/i.test(left.trim())||/^(?:(?:the|our|my|users?|employees?|staff|customers?|we|i|you|it|please)|there (?:must|will|should) be|it (?:must|will|should)|(?:it|the \w+|we|you|users?) (?:must|should|will) (?:have|include))$/i.test(left.trim()))continue
        part(left,m.index+cursor)
        cursor=split.index+split[0].length
      }
      part(list.slice(cursor),m.index+cursor)
      if(shared){
        const start=offset+m.index+sentence.lastIndexOf(shared[1]!)
        const rawDate=shared[1]!
        const match=date.exec(rawDate)
        const tail=match&&rawDate.slice(match.index+match[0].length)
        const span={id:'request',start,quote:rawDate}
        for(let j=first;j<result.length;j++)result[j]!.shared=span
        if(tail&&tail.trim()&&!/^\s*or\s/i.test(tail))emit(tail,start-offset+rawDate.length-tail.length)
        if(suffix&&main!==sentence)emit(sentence.slice(suffix.index+suffix[0].length),m.index+suffix.index+suffix[0].length)
      }
    }
  }
  return result
}
export function evidenceFor(c:Clause):Evidence[] {
  const phrase=snippet(c,0,c.quote.length)
  return c.context?[c.context,phrase]:[phrase]
}
