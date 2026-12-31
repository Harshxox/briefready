// Bounded patterns for the initial request. Never infer a client decision from a question.
export function isBusinessRule(text:string):boolean{
  const rule=/^(?:if|when)\s+([^,?]{3,160}),\s*(?:then\s+)?(.{1,100}?)\s+(?:must|shall|has to|is required to)\s+([^?]+)$/i.exec(text.trim())
  if(!rule){
    const instruction=/^(?:if|when)\s+([^,?]{3,160}),\s*(?:then\s+)?((?:combine|skip|block|show|hide|reject|route|notify|display|assign|retain|count|record|flag|prevent|allow|ignore|send)\s+[^?]+)$/i.exec(text.trim())
    return !!instruction&&isBusinessRule('If '+instruction[1]+', the system must '+instruction[2])
  }
  // Approval, feasibility and optional scope still require a client answer.
  return !/\b(?:approv\w*|authori[sz]\w*|sign[ -]?off|permitted|permission|budget|funding|time (?:allows|permits)|time left|we have time|permits?|possible|feasible|needed|required|optional|maybe|might|could|pending|unless|agreed|decide to|we want|we need|we choose|available funds)\b/i.test(rule[1]!)&&
    !/\b(?:if|unless|maybe|optional|pending|might|subject to|only after approval)\b/i.test(rule[3]!)&&
    /\s/.test(rule[1]!.trim())
}

export const competingClaims=/\b(?:same|last|single)\s+(?:shift|slot|appointment|seat|place|reservation)\b/i
export function claimQuestion(text:string){
  const item=competingClaims.exec(text)?.[0].split(/\s+/).at(-1)?.toLowerCase()??'slot'
  const reviewer=/\b(?:a |the )?(coordinator|manager|supervisor|reviewer|admin|dispatcher) must (?:choose|decide|select)\b/i.exec(text)?.[1]??'reviewer'
  return 'What should both applicants see while the '+reviewer+' decides who gets the '+item+'?'
}

export const approvalTiming='If approval is pending, when can we expect a decision?'
// Convert the speaker in a client message to the addressee in the outgoing question.
// Ask about approval status without assuming it has been granted.
function approvalQuestion(subject:string,actor:string,verb?:string){
  const name=actor.trim().replace(/^(?:we|i|me|us)$/i,'you').replace(/^(?:our|my)\s+/i,'your ')
  const plural=/^(?:you|they)$/i.test(name)||/\b(?:and|both)\b/i.test(name)||
    (verb?/^(?:approve|sign)\b/i.test(verb):/s$/i.test(name)&&!/(?:ss|us)$/i.test(name))
  return (plural?'Have ':'Has ')+name+' approved '+subject+'? '+approvalTiming
}

export function namedApproval(text:string){
  const leading=/^(?:only )?(?:if|once|when)\s+([^,]{2,70}),\s*(.+)$/i.exec(text)
  const normalized=leading?leading[2]+' if '+leading[1]:
    text.replace(/,?\s+(?:but\s+)?only\s+if\b/i,' if').replace(/,\s+if\b/i,' if')
  const request=/^(?:please )?(?:add|include|use|enable|provide|offer|create|design|build|deliver|prepare|produce|print|publish)\s+([\p{L}\d][\p{L}\d &’'-]{0,70}?)\s+(?:only )?(?:if|when|once|after|subject to|pending)\s+(.+)$/iu.exec(normalized)
  if(request){
    const [,subject,condition]=request
    const active=/^([\p{L}][\p{L} ’'-]{0,47}?)\s+(approves?|signs?[ -]off(?: on)?)(?: (?:it|this|them))?$/iu.exec(condition!)
    const passive=/^(?:(?:it is )?approved by|(?:written )?(?:approval|sign[ -]off) (?:from|by))\s+([\p{L}][\p{L} ’'-]{0,47})$/iu.exec(condition!)
    const possessive=/^(our|my|your|(?:the |our |my )?[\p{L} -]{1,38}['’]s)\s+(?:written )?(?:approval|sign[ -]off)$/iu.exec(condition!)
    const owner=possessive?.[1]?.replace(/['’]s$/i,'')
    const actor=active?.[1]??passive?.[1]??(owner&&(/^(our|my)$/i.test(owner)?'you':owner))
    if(actor&&!/\b(?:if|not|unless|might|maybe|may|can|will|either|or|to|is|needs?)\b/i.test(actor))
      return approvalQuestion(subject!.replace(/^.*\band (?:include|add|offer|enable|use)\s+/i,''),actor,active?.[2])
  }
}

export function conditionalQuestion(text:string){
  const question=namedApproval(text)
  if(question)return question
  const optionalStatement=/^(.{1,100}?)\s+(?:is|are|would be|will be|remains?)\s+optional$/i.exec(text)
  if(optionalStatement)return 'Should we include '+optionalStatement[1]+' in the agreed scope?'
  const optional=/^(?:maybe|possibly|optionally|perhaps)\s+(?:add|include|use|enable|provide|offer)\s+(.{1,60}?)(?:\s+later)?$/i.exec(text)
  if(optional)return 'Should we include '+optional[1]+' now or leave it for later?'
  const depends=/^(?:please )?(?:add|include|use|enable|provide|offer|create|design|build|deliver)\s+([\p{L}\d][\p{L}\d -]{1,60}?)\s+(?:only )?(?:if|when|unless|subject to)\b/iu.exec(text)
  if(depends)return /\b(?:approv\w*|sign[ -]?off)\b/i.test(text)?
    'Who needs to approve '+depends[1]+', and when do you expect their decision?':
    'What needs to happen before we include '+depends[1]+', and what should we do if it does not happen?'
  if(/\b(?:approv\w*|sign[ -]?off)\b/i.test(text))
    return 'Who must approve this request, and what should happen if approval is late?'
  return 'Is this part of the agreed scope, and what must happen first?'
}

// A relative milestone is useful, but it supplies no calendar day or year.
export const launchWindow=/^(?:(?:we|i) (?:need|want) (?:it|this|the (?:site|website|app)) (?:to )?(?:be )?|(?:it|this|the (?:site|website|app)) (?:must|should|needs to) (?:be )?)?(?:go[ -]?live|live|launch|launched|ready|released?|publish(?:ed)?)\s+((?:by|before|after)\s+([\p{L}][\p{L}'’ -]{1,49}))$/iu
export const deliveryFormat=/^(?:send|deliver|submit|provide|export|supply)\s+(?:(?:it|this|the|as|in|final|a|an|print[- ]ready|high[- ]resolution|edited|the final)\s+)*(?:PDFs?|WAVs?|MP[34]s?|PNGs?|JPEGs?|JPGs?|SVGs?|DOCX?|CSV|XLSX?|PPTX?|EPUB|HTML)(?:\s+(?:files?|format|versions?|copies))?(?: only)?$/i
export const platformOrder=/^(?:launch|release|ship|start)(?: it)? (?:on|for|with) (?:android|ios|web|desktop|windows|macos)(?: first| only)?$/i
export const deferred=/^(.{1,42}?) (?:(?:can wait|is deferred)(?: (?:until|to|for) (?:the )?(?:phase (?:two|three|\d+)|(?:next|later|future) (?:release|phase)))?|is for a later release|is for phase (?:two|three|[2-9]))$/i
export const intake=/^(?:let|allow) (customers|clients|users|visitors|members|volunteers|guests) (?:to )?(request|order|book|reserve) (.{1,55})$/i
export function intakeQuestion(text:string){
  const m=intake.exec(text)
  if(!m||/\b(?:using|with|through|online|via|over|form|email|by|app|phone|whatsapp)\b/i.test(m[3]!))return ''
  return 'How should '+m[1]+' '+m[2]+' '+m[3]+', and which details should they provide?'
}
export function durationTradeoff(constraints:string){
  const cap=/\b(?:under|below|less than|at most|no more than|within|up to|maximum(?: of)?)\s+(\d+(?:\.\d+)?\s+(?:minutes?|seconds?|hours?))\b/i.exec(constraints)
  if(!cap||!/\b(?:keep|retain|preserve)\b.{0,65}\b(?:words?|wording|speech|dialogue|answers?|quotes?|content)\b/i.test(constraints))return ''
  const cut=/\bpauses?\b/i.test(constraints)?' after removing pauses':''
  return 'If the recording still exceeds '+cap[1]+cut+', should we keep the full wording or request approval for cuts?'
}
