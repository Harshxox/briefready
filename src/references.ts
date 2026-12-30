import {requireThat,textAllowed} from './model.js'
import {sensitive} from './privacy.js'

export const preferences=['Include','Avoid','Clarify'] as const
export interface ReferenceInput {
  source:string
  element:string
  preference:typeof preferences[number]
  reason:string
}
export type Reference=Readonly<ReferenceInput & {id:string}>

// A reference is a private description. It never becomes a Source or a hyperlink.
export function referenceCard(id:string,input:ReferenceInput):Reference {
  requireThat(input&&Object.keys(input).every(k=>['source','element','preference','reason'].includes(k))
    &&textAllowed(input.source,500)&&textAllowed(input.element,120)
    &&preferences.includes(input.preference)&&typeof input.reason==='string'&&input.reason.length<=500,
    'INVALID_FIELD')
  const source=input.source.trim()
  requireThat(!/[\u0000-\u001f\u007f\u200b\u202a-\u202e\u2066-\u2069]/.test(source),'INVALID_SOURCE')
  if(/^[\w+.-]+:|^[/\\]{2}/.test(source)){
    let url:URL|undefined
    try{url=new URL(source)}catch{ /* reject below without echoing the input */ }
    requireThat(url&&/^https?:\/\//i.test(source)&&!url.username&&!url.password
      &&!/[\\\s]/.test(source),'INVALID_SOURCE')
  }
  return Object.freeze({id,source,element:input.element.trim(),preference:input.preference,reason:input.reason.trim()})
}

export const askForExamples='Can you share a reference and point out what to include, change or avoid?'

// Only suggest short, ordinary element names. Source, URL, rationale and preference stay local.
export function preferenceQuestion(element:string){
  const name=element.trim()
  if(!/^[\p{L}\p{N}][\p{L}\p{N} ’'-]{0,59}$/u.test(name)||sensitive(name))
    return 'Which parts of the example should we include, change or leave out?'
  return 'For “'+name+'” in the example, what should we keep, change or leave out?'
}
