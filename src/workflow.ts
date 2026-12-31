import { matchEvidence, requireThat } from './model.js'
import type { Row, Evidence, Source, Suggestion, Kind, Status } from './model.js'
import { BriefProject } from './review.js'
import { draft } from './draft.js'
import { defaults } from './privacy.js'

export const titles: Record<Kind,string> = {
  deliverable:'Deliverable',feature:'Feature',constraint:'Constraint',exclusion:'Exclusion',
  owner:'Responsibility',date:'Delivery date',quantity:'Quantity',acceptance:'Acceptance criterion',scope:'Scope'
}

// If the optional suggestion engine is unavailable, keep the user's text and a usable editor.
export function createReview(text:string,shared:boolean,extract=draft) {
  const settings = {...defaults,device:shared?'shared' as const:'personal' as const}
  try {
    return {project:extract(text,settings),manual:false}
  } catch {
    return {project:new BriefProject(text, settings),manual:true}
  }
}

// Textarea offsets count a CRLF pair as one break. Convert back to original UTF-16 offsets.
export function selectEvidence(source:Source,start:number,end:number):Evidence {
  const text=source.text
  const lengths=[0]
  for(let i=0;i<text.length;i++) {
    if(text[i]==='\r' && text[i+1]==='\n') i++
    lengths.push(i+1)
  }
  const first=lengths[start], last=lengths[end]
  requireThat(first!==undefined && last!==undefined && first<last,'INVALID_EVIDENCE')
  return matchEvidence(source,{id:source.id,start:first,quote:text.slice(first,last)})
}

export interface EditorForm {
  label:string
  kind:Kind
  status:Status
  value:string
  priority:number
  question:string
  links:Evidence[]
  note:string
  parent:string|null
}

export function isConflict(row:Row) {
  return row.status==='Unclear'&&row.evidence.length>1&&
    /conflict$|^Access rules$/i.test(row.label)
}

export function reviewHint(row:Row) {
  if(row.status==='Missing')return 'To be confirmed · No supporting quote yet.'
  if(isConflict(row))return 'These statements disagree. Compare both sources before deciding.'
  if(row.status==='Unclear'){
    if(row.label==='Reference to review')return 'An example or assumption needs explicit client agreement.'
    if(row.label==='Conditional request')return 'This depends on a condition or a client decision.'
    if(row.label==='Source to review')return 'This text contains a link, sensitive wording or an instruction. Review it manually.'
    if(row.label==='Timing')return 'The timing needs a precise date or a link to the right task.'
    if(row.label.startsWith('Meaning of'))return 'This wording needs a concrete definition.'
    return 'The wording does not support a firm commitment yet.'
  }
  if(row.kind==='owner'&&/\b(?:by|before|on|within|until)\b/i.test(row.value))
    return 'This date belongs to the stated responsibility.'
  if(row.kind==='exclusion')return 'Kept out of the deliverables checklist.'
  if(row.kind==='acceptance')return 'Check that the client can verify this condition.'
  return ''
}

export function editForm(project:BriefProject, row?:Row):EditorForm {
  return {
    label:row?.label ?? 'Deliverable',kind:row?.kind ?? 'deliverable',
    status:row?.status ?? 'Confirmed',value:row?.value ?? '',
    priority:row?.priority ?? 50,question:row?.question ?? '',
    links:row?.evidence ?? [],note:row?project.assumption(row.id):'',parent:row?.parent??null
  }
}

export function saveForm(project:BriefProject, form:EditorForm, original?:Row) {
  const {label,kind,status,value,priority,question,note,parent}=form
  const links = status==='Missing'?[]:form.links
  requireThat(status==='Missing'|| links.length>0,'INVALID_EVIDENCE')
  requireThat(status!=='Confirmed'||value.trim(),'UNRESOLVED')
  requireThat(note.length<=6000,'INVALID_FIELD')
  const changes:Suggestion={
    label:label.trim(),kind,links,value:status==='Missing'?'':value.trim(),
    priority,question:question.trim(),flagged:status==='Unclear',parent
  }
  let id:string
  if (original) {
    id=original.id
    requireThat(project.rows.find(row=>row.id===id)?.revision===original.revision,'STALE_REVIEW')
    if(status==='Confirmed'&&isConflict(original)){
      if(changes.label===original.label)changes.label=titles[kind]
      const retained=links.filter(link=>original.evidence.some(e=>
        e.id===link.id&&e.start===link.start&&e.quote===link.quote))
      requireThat(retained.length<2,'INVALID_EVIDENCE')
    }
    // Editing a private note invalidates the outgoing preview, but preserves reviewed scope.
    const previous=editForm(project,original)
    if (JSON.stringify({...previous,note})!==JSON.stringify(form)) project.edit(id,changes)
  } else id=project.add(changes)
  if(project.assumption(id)!==note) project.setAssumption(id,note)
  return id
}

export async function copyReviewed(project:BriefProject,previewId:string,part:'brief'|'questions'|'checklist'|'handoff',
  clipboard?:Pick<Clipboard,'writeText'>) {
  const text=project.copyText(previewId,part)
  requireThat(text.trim(),'INVALID_FIELD')
  try {
    if (clipboard) {
      await clipboard.writeText(text)
      return {copied:true,text}
    }
  } catch { /* Allow manual selection when a browser blocks writing. */ }
  return {copied:false,text}
}
