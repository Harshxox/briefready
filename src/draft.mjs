import {review, preview} from './review.mjs'

export const samples = {
  'Weekly report': 'We need a short weekly report. We’ll supply the data by 10 May 2027. No charts. Only managers may read it. All staff must be able to read it.',
  'Website': 'Build a modern website for our studio. Include a portfolio and a contact form. No online payments. We will send the photos by Friday. We need it ASAP.',
  'Print design': 'Design two posters for the exhibition by 12 April 2027. Keep the layout simple. No stock images. Add a QR code if the curator approves.'
}

const vague = /\b(modern|simple|simpler|short|clean|quickly|quick|soon|asap|fast|nice|easy|professional|affordable|responsive|user[- ]friendly|intuitive|beautiful|elegant|sleek|flexible|high[- ]quality|secure|scalable|urgent(?:ly)?|minimal(?:ist)?|engaging|attractive|better|premium|small|basic)\b/gi
const hedge = /\b(unless|if|possibly|pending|subject to|optional(?:ly)?|maybe|probably|perhaps|could|might|ideally|consider|would be nice|may want|later|depending|eventually|tbd|not sure)\b/i
const negative = /\b(no|exclude|avoid|without|cannot|never|must not|does not|do not|don['’]t|should not|won['’]t|not allowed|not needed|not required)\b/i
const date = /\b(?:by|before|on|due|deadline|within|until|after)\s+(?:(?:the|next|end of|this)\s+)*(?:\d[\w/-]*|tomorrow|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday|jan\w*|feb\w*|mar\w*|apr\w*|may|jun\w*|jul\w*|aug\w*|sep\w*|oct\w*|nov\w*|dec\w*|week|month)\b|\b(?:deadline|due date)\s*(?:is|:)|\b(?:today|tomorrow)\b/i
const handoff = /\b(?:we|i|client|our team|customer)\b.{0,30}\b(supply|provide|send|give|share|write|deliver|upload|prepare)\b/i
const action = /^(?:(?:please|kindly|can you|could you|we (?:need|want|require)(?: you to)?|i (?:need|want|require)|we['’]d like|i['’]d like|looking for|we are looking for)\s+)?(?:build|design|develop|prepare|write|produce|make|create|draw|edit|implement|deliver|organise|organize|translate|redesign|set up|plan|draft|print|film|record|send|supply|provide|launch|publish|add|include|integrate|generate)\b/i
const request = /^(?:we (?:need|want|require)|i (?:need|want|require)|we['’]d like|i['’]d like|looking for|we are looking for|need|want|please provide|a[n]? |the deliverable|project\b)/i
const allowed = /\b(?:must|shall|requires?|includes?|allow|only|should|can|will|needs? to|limited to|budget|at most|exactly)\b/i
const injection = /\b(?:ignore|disregard|override)\b.{0,60}\b(instructions?|prompts?|previous|system|rules?)\b|<[^>]+>|https?:\/\/|api[_ -]?key|password\b/i

function ask(term) {
  if (/asap|quick|soon|urgent/i.test(term)) return 'What is the required delivery date?'
  if (/short/i.test(term)) return 'How long should the finished work be?'
  if (/modern|clean|simple|minimal|premium|beautiful|elegant|sleek/.test(term)) return 'What would “'+term+'” look like? Can you share an example and specify what to keep or avoid?'
  return 'What measurable result would count as “'+term+'”?'
}

// All offsets use UTF-16, like text selection in a browser. Never normalise the original.
export function draft(text) {
  if (!text.trim() || text.length > 6000) throw Error('Use 1–6,000 characters.')
  const sources = [{id:'request', kind:'request', active:true, text}]
  const fields = []
  const evidence = (quote, start) => ({quote, start, id:'request'})
  function add(label, kind, value, links, question='', priority=0) {
    const id = 'f'+fields.length
    const flagged = Boolean(question && links.length)
    fields.push({id,label,kind,value,flagged,question,priority,
      links:links.map(link => flagged ? link : {...link,approvedValue:value})})
  }
  let deliverables=0, deadline=false, timeQuestion=false, clientInputs=false
  const clauses = []
  const pattern = /[^\n;.!?]+(?:[.](?=[^\s])[^.!?;\n]*)*[.!?]?/gu
  for (const match of text.matchAll(pattern)) {
    const raw = match[0].trim().replace(/^(?:[-*•]\s+|\d+\)\s+)/,'')
    if (!raw) continue
    const start = match.index + match[0].indexOf(raw)
    // Separate exclusions from an otherwise explicit request, preserving raw spans.
    const parts=raw.split(/(?:,\s*|\s+(?:but |and )?)(?=(?:without|no |don't |do not |exclude |avoid )\b)/i)
    let offset=0
    for (const p of parts) {
      const i=raw.indexOf(p,offset)
      offset=i+p.length
      if(p.trim()) clauses.push(evidence(p,start+i))
    }
  }
  const restricted=clauses.filter(l=>/\bonly\b/i.test(l.quote) && /\b(access|read|see|view|download)\b/i.test(l.quote))
  const everyone=clauses.filter(l=>/\b(all staff|everyone|anyone|everybody|all users|all employees)\b/i.test(l.quote) && /\b(access|read|see|view|download)\b/i.test(l.quote))
  const clash=restricted.length && everyone.length ? [...new Set([...restricted,...everyone])] : []
  if (clash.length>1) add('Access rules','constraint','',clash,'What should each group receive or be allowed to see?',100)
  const terms = new Set()
  for (const link of clauses) {
    const raw=link.quote, body=raw.replace(/[.!?]$/,'').trim()
    if (clash.length>1 && clash.includes(link)) continue
    if (injection.test(raw)) {
      add('Source to review','constraint','',[link],'Which part of this text belongs in the project scope?',95)
      continue
    }
    if (hedge.test(raw.replace(/^could you /i,'')) || raw.endsWith('?') || /\bno later than\b/i.test(raw) && !date.test(raw)) {
      add('Conditional request','constraint','',[link],'Is this part of the agreed scope, and what must happen first?',85)
      continue
    }
    if (negative.test(body.replace(/\bno later than\b/gi,''))) {
      add('Exclusion','exclusion',body,[link])
      continue
    }
    const found=[...body.matchAll(vague)]
    for (const m of found) {
      const term=m[0].toLowerCase()
      if (terms.has(term)) continue
      terms.add(term)
      const timing=/asap|quick|soon|urgent/.test(term)
      if(timing) timeQuestion=true
      add(timing?'Timing':'Meaning of “'+term+'”','constraint','',[evidence(m[0],link.start+m.index)],ask(term),timing?80:45)
    }
    const clean=body.replace(vague,'').replace(/\s+/g,' ').replace(/\s+([,.])/g,'$1').trim()
    if (!clean || /^(?:(?:we|i) (?:need|want) (?:it|this|something)|make it|keep it|it should be|keep the \w+|as|please|a|an|the)$/i.test(clean)) continue
    if (handoff.test(body)) {
      clientInputs=true
      add('Client responsibility','owner',clean,[link])
    } else if ((action.test(clean)||request.test(clean)) && !/^(?:we|i) (?:need|want) (?:you to )?(?:it|this|something|an?|the)$/i.test(clean)) {
      let value=clean.replace(/^(?:we (?:need|want|require)|i (?:need|want|require)|we['’]d like|i['’]d like|need|want|please|we are looking for|looking for)\s+(?:you to )?/i,'')
      if (/^(?:it|this)\s+(?:by|before|on|within)\b/i.test(value)) {
        add('Delivery','date',value,[link]); deadline=true
      } else if(!/^(?:an?|the|something|it|this|build|make|create|design)$/i.test(value)) {
        add('Deliverable','deliverable',value.slice(0,1).toUpperCase()+value.slice(1),[link])
        deliverables++
        if(date.test(body)) deadline=true
      }
    } else if (allowed.test(clean)||date.test(clean)) {
      const finalDate=date.test(clean)&&/\b(due|deadline|launch|delivery|finish|publish|complete|release|go live)\b/i.test(clean)
      if(finalDate) deadline=true
      add(finalDate?'Delivery':'Requirement',finalDate?'date':'constraint',clean,[link])
    } else if (!found.length) add('Scope to review','constraint','',[link],'What should the final deliverable include?',72)
  }
  if(!deliverables) add('Deliverable','deliverable','',[],'What exactly should we deliver?',99)
  if(!deadline&&!timeQuestion) add('Delivery date','date','',[],'When is the first delivery due?',80)
  if(/\b(website|web site|landing page|web app)\b/i.test(text)&& !/\b(?:pages? (?:include|are)|\d+ pages?|single[- ]page|one[- ]page|home ?page|about us|landing page)\b/i.test(text))
    add('Pages','constraint','',[],'Which pages and features are needed for the first release?',90)
  if(/\b(posters?|flyers?|brochure|logo|illustration)\b/i.test(text)&& !/\b(A[0-6]|px|cm|mm|inches|size|dimensions?)\b/i.test(text))
    add('Dimensions','constraint','',[],'What size and file format do you need?',74)
  if(!clientInputs&&!/\b(owner|assignee|content by|provided by|provided|supplied by)\b/i.test(text))
    add('Source material','owner','',[],'Who will provide the content or source material?',40)
  return {sources,fields}
}

export function output(rows) {
  const p=preview(rows)
  const text=p.brief.map(item=>item.label+': '+item.value).join('\n')
  return {Brief:text||'No active decisions.',Checklist:p.checklist.map(s=>'[ ] '+s).join('\n'),
    Questions:p.questions.map((s,i)=>(i+1)+'. '+s).join('\n')}
}

export function sensitive(text) {
  return /[\w.+-]+@[\w.-]+\.\w+|(?:\+?\d[() -]?){9,}|https?:\/\/|(?:api[_ -]?key|bearer|password|secret|token)\s*[:= ]|<[^>]+>/i.test(text)
}
