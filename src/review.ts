import {classify,kinds,matchEvidence,requireThat,textAllowed} from './model.js'
import type {ClientCopy,Decision,Evidence,Row,Source,Suggestion} from './model.js'
import {scopeWarnings} from './conflicts.js'
import {calculations} from './relationships.js'
import {coverage} from './coverage.js'
import {clientPlan,formatCopy,instructions} from './client.js'
import {defaults,policy} from './privacy.js'
import {screen,screenClient} from './screen.js'
import {replyMatches} from './reply.js'
import {reviewSuggestions} from './ai.js'
import {clauses,isReference} from './clauses.js'
import {referenceCard} from './references.js'
import type {Reference,ReferenceInput} from './references.js'
import {describeImpact,recoveryQuestion} from './trace.js'
import type {Change,Mapping} from './trace.js'
import type {Privacy} from './privacy.js'

const uid = () => crypto.randomUUID()
const editable = ['kind','label','value','links','question','priority','flagged','parent']
const key = (link: Evidence) => JSON.stringify([link.id,link.start,link.quote])

// Allowlist the shape on every entry, including JavaScript callers and future model data.
function checkPatch(input: Partial<Suggestion>) {
  requireThat(input && typeof input === 'object' && !Array.isArray(input)
    && Object.keys(input).every(k => editable.includes(k)), 'INVALID_FIELD')
}
function source(id: string, kind: Source['kind'], text: string): Source {
  requireThat(textAllowed(text), kind === 'request' ? 'INVALID_REQUEST' : 'INVALID_SOURCE')
  return Object.freeze({id,kind,text,active:true})
}

// A project owns its approvals. No approval, evidence or preview state is shared across tabs.
export class BriefProject {
  #sources = new Map<string,Source>()
  #fields = new Map<string,Decision>()
  #approved = new Map<string,Set<string>>()
  readonly #assumptions = new Map<string,string>()
  readonly #references = new Map<string,Reference>()
  readonly #examples = new Map<string,{start:number,end:number}[]>()
  #privacy = policy(defaults)
  #closed = false
  #generation = 0
  #includedCalculations=new Set<string>()
  #preview: {id:string, approved:boolean, client:ClientCopy, sensitive:boolean, blocked:boolean,
    text:ReturnType<typeof formatCopy>&{handoff:string}} | null = null
  #consentId:string|null=null
  readonly #aiFields=new Set<string>()

  constructor(original: string, settings: Privacy = defaults) {
    this.#sources.set('request', source('request','request',original))
    this.#privacy = policy(settings)
  }

  #open() { requireThat(!this.#closed,'CLOSED') }
  #changed() { this.#includedCalculations.clear(); this.#preview = null; this.#consentId=null; this.#generation++ }

  #field(id: string): Decision {
    this.#open()
    const field = this.#fields.get(id)
    requireThat(field && !field.cancelled, 'INVALID_FIELD')
    return field
  }

  // A narrower selection inside a quoted example is still an example.
  #overlapsExample(span:{id:string,start:number,end:number}){
    let ranges=this.#examples.get(span.id)
    if(!ranges){
      ranges=[]
      for(const c of clauses(this.#sources.get(span.id)!.text)){
        if(!isReference(c.quote)&&!isReference(c.context?.quote??''))continue
        ranges.push({start:c.start,end:c.start+c.quote.length})
        if(c.context)ranges.push({start:c.context.start,end:c.context.start+c.context.quote.length})
      }
      this.#examples.set(span.id,ranges)
    }
    return ranges.some(r=>span.start<r.end&&span.end>r.start)
  }

  #validate(input: Suggestion, id: string, revision: number): Decision {
    const {label,kind,value,links,question='',priority=0,flagged=false,parent=null}=input
    requireThat(kinds.includes(kind) && textAllowed(label,120)
      && typeof value === 'string' && value.length <= 6000
      && typeof question === 'string' && question.length <= 1000
      && typeof flagged === 'boolean' && Number.isInteger(priority) && priority>=0 && priority<=100
      && Array.isArray(links) && links.length <= 100,'INVALID_FIELD')
    if (parent !== null) {
      const task=this.#fields.get(parent)
      requireThat(task && task.kind==='deliverable' && !task.parent && !task.cancelled
        && parent !== id, 'INVALID_PARENT')
    }
    if (kind !== 'deliverable' || parent !== null) {
      requireThat(![...this.#fields.values()].some(f => f.parent===id && !f.cancelled),'INVALID_PARENT')
    }
    const seen=new Set<string>()
    const refs = links.map(link => {
      requireThat(link && typeof link === 'object' && Object.keys(link).every(k =>
        ['id','quote','start','end'].includes(k)), 'INVALID_EVIDENCE')
      const span=matchEvidence(this.#sources.get(link.id),link)
      if(!flagged&&value.trim())requireThat(!this.#overlapsExample(span),'REFERENCE_ONLY')
      requireThat(!seen.has(key(span)) && (!('end' in link) || link.end===span.end),'INVALID_EVIDENCE')
      seen.add(key(span))
      return {id:span.id,quote:span.quote,start:span.start}
    })
    return {id,kind,label,value,links:refs,question,priority,flagged,parent,revision,cancelled:false}
  }

  add(input: Suggestion, restoredOrigin?:'gemini') {
    this.#open()
    checkPatch(input)
    const id=uid()
    this.#fields.set(id,this.#validate(input,id,1))
    if(restoredOrigin==='gemini')this.#aiFields.add(id)
    this.#changed()
    return id
  }

  edit(id: string, patch: Partial<Suggestion>) {
    const current=this.#field(id)
    checkPatch(patch)
    const next=this.#validate({...current,...patch},id,current.revision+1)
    this.#fields.set(id,next)
    this.#approved.delete(id)
    // An owner or deadline approved for the old task cannot silently follow a renamed task.
    if (current.kind==='deliverable' &&
        (current.value!==next.value || current.label!==next.label || current.kind!==next.kind)) {
      for (const child of this.#fields.values()) {
        if (child.parent===id) {
          child.revision++
          this.#approved.delete(child.id)
        }
      }
    }
    this.#changed()
  }

  // Only call from an explicit reviewer action on the displayed version of this field.
  approve(id: string, displayedRevision: number) {
    const f=this.#field(id)
    requireThat(displayedRevision===f.revision,'STALE_REVIEW')
    const row=this.#row(f)
    requireThat(row.status==='Confirmed','UNRESOLVED')
    this.#approved.set(id,new Set(f.links.map(key)))
    this.#changed()
  }

  unapprove(id:string, displayedRevision:number) {
    const f=this.#field(id)
    requireThat(displayedRevision===f.revision,'STALE_REVIEW')
    this.#approved.delete(id)
    this.#changed()
  }

  #row(field: Decision): Row {
    const {links,cancelled:_,...details}=field
    const evidence=links.map(link => matchEvidence(this.#sources.get(link.id),link))
    const status=classify(field.value,field.flagged,evidence)
    const reviewed=status==='Confirmed' && evidence.some(link=>this.#approved.get(field.id)?.has(key(link)))
    const ready=reviewed && (!field.parent || this.#row(this.#field(field.parent)).ready)
    return {...details,evidence,status,reviewed,ready}
  }

  get rows() {
    this.#open()
    const rows=[...this.#fields.values()].filter(f=>!f.cancelled).map(f=>this.#row(f))
    // A split count is part of the task sentence. Hold that task and its
    // dependent details together without erasing any individual approvals.
    const waitingForCount=new Set(rows.flatMap(r=>r.kind==='quantity'&&r.parent&&
      r.status==='Confirmed'&&!r.reviewed?[r.parent]:[]))
    for(const row of rows){
      if(waitingForCount.has(row.id)||(row.parent&&waitingForCount.has(row.parent)))row.ready=false
    }
    // Resolve only untouched automatic prompts. Keep them in memory in case a
    // correction is withdrawn. A handoff or eligibility date is not delivery.
    const outputs=rows.filter(r=>r.kind==='deliverable'&&r.status==='Confirmed')
    const hasWork=outputs.length>0
    const covered=new Set(outputs.flatMap(r=>r.evidence.map(key)))
    const resolvedDates=new Set(rows.filter(r=>r.kind==='date'&&r.status==='Confirmed'&&
      !/^(?:feature date|responsibility timing|eligibility)/i.test(r.label)).map(r=>r.parent))
    return rows.filter(r=>{
      if(r.revision!==1||this.#aiFields.has(r.id))return true
      if(r.status==='Unclear'&&r.label==='Scope to review'&&r.question==='What should the final deliverable include?'
          &&r.evidence.length===1&&covered.has(key(r.evidence[0]!)))return false
      if(r.status!=='Missing')return true
      if(r.label==='Deliverable'&&r.kind==='deliverable'&&r.question==='What exactly should we deliver?')return !hasWork
      if(r.label!=='Delivery date'||r.kind!=='date')return true
      if(!r.parent&&r.question==='When is the first delivery due?')return !resolvedDates.size
      return !r.parent||!r.question.startsWith('When is “')||!resolvedDates.has(r.parent)
    })
  }

  get coverage(){this.#open();return coverage(this.#sources.get('request')!.text,this.rows)}

  get calculations(){
    const rows=this.rows
    if(scopeWarnings(rows.filter(r=>r.ready)).issues.length)return []
    return calculations(rows).map(c=>({...c,included:this.#includedCalculations.has(c.id)}))
  }

  includeCalculation(id:string,include:boolean){
    requireThat(typeof include==='boolean'&&this.calculations.some(c=>c.id===id),'INVALID_FIELD')
    const next=new Set(this.#includedCalculations)
    if(include)next.add(id)
    else next.delete(id)
    this.#changed()
    this.#includedCalculations=next
  }

  get warnings(){return scopeWarnings(this.rows,this.sources)}

  get sources() { this.#open(); return [...this.#sources.values()] }

  addReply(text: string) {
    this.#open()
    const id=uid()
    this.#sources.set(id,source(id,'reply',text))
    this.#changed()
    return id
  }

  withdrawReply(id: string) {
    this.#open()
    const current=this.#sources.get(id)
    requireThat(current?.kind==='reply' && current.active,'INVALID_SOURCE')
    this.#sources.set(id,Object.freeze({...current,active:false}))
    for (const f of this.#fields.values()) {
      if(f.cancelled||!f.links.some(link=>link.id===id)) continue
      for (const link of f.links) if(link.id===id) this.#approved.get(f.id)?.delete(key(link))
      f.links=f.links.filter(link=>link.id!==id)
      f.revision++
      if(!f.links.length) {
        // Keep the historical reply in the private source list, never as an active claim.
        f.value=''
        if(!f.question.trim())f.question=recoveryQuestion(f.kind)
        this.#approved.delete(f.id)
      }
    }
    this.#changed()
  }

  #reply(id:string){
    const reply=this.#sources.get(id)
    requireThat(reply?.active&&reply.kind==='reply','INVALID_SOURCE')
    return reply
  }

  #mapReply(sourceId:string,mappings:Mapping[],retiring?:string){
    const reply=this.#reply(sourceId)
    requireThat(Array.isArray(mappings)&&mappings.length<=100,'INVALID_MAPPING')
    const targets=new Set<string>()
    for(const m of mappings){
      requireThat(m&&typeof m==='object'&&!Array.isArray(m),'INVALID_MAPPING')
      const keys=m.mode==='create'?['kind','label','parent']:['fieldId']
      requireThat(Object.keys(m).every(k=>['mode','start','quote',...keys].includes(k)),'INVALID_MAPPING')
      const link=matchEvidence(reply,{id:sourceId,start:m.start,quote:m.quote})
      if(m.mode==='create'){
        requireThat(!(m.kind==='deliverable'&&m.parent!==null),'INVALID_PARENT')
        this.add({kind:m.kind,label:m.label,value:link.quote,links:[link],parent:m.parent})
        continue
      }
      requireThat((m.mode==='answer'||m.mode==='support')&&!targets.has(m.fieldId),'INVALID_MAPPING')
      targets.add(m.fieldId)
      const field=this.#field(m.fieldId)
      if(m.mode==='support'){
        requireThat(this.#row(field).status==='Confirmed','UNRESOLVED')
        requireThat(!field.links.some(e=>e.id===sourceId)&&field.links.some(e=>e.id!==retiring),'INVALID_MAPPING')
        this.edit(field.id,{links:[...field.links,link]})
      }else{
        // A new answer replaces the old basis. Do not silently treat an old
        // ambiguous quote or a different answer as independent evidence.
        this.edit(field.id,{value:link.quote,links:[link],flagged:false})
      }
    }
  }

  // Stage on an isolated copy. A failed selection or abandoned preview leaves
  // the current decisions, source identities and approved client copy intact.
  previewChange(change:Change){
    this.#open()
    const generation=this.#generation
    const staged=new BriefProject(this.#sources.get('request')!.text,this.#privacy)
    staged.#sources=new Map(this.#sources)
    staged.#fields=structuredClone(this.#fields)
    staged.#approved=structuredClone(this.#approved)
    let replyId:string|undefined
    switch(change.type){
      case 'link':
        requireThat(Array.isArray(change.mappings)&&change.mappings.length>0,'INVALID_MAPPING')
        staged.#mapReply(change.sourceId,change.mappings)
        break
      case 'replace': {
        const previous=staged.#reply(change.sourceId)
        requireThat(previous.text!==change.text,'INVALID_SOURCE')
        replyId=staged.addReply(change.text)
        staged.#mapReply(replyId,change.mappings,change.sourceId)
        staged.withdrawReply(change.sourceId)
        break
      }
      case 'withdraw': staged.withdrawReply(change.sourceId); break
      case 'cancel': staged.cancel(change.fieldId); break
      default: requireThat(false,'INVALID_MAPPING')
    }
    const impact=describeImpact(this.rows,staged.rows)
    const affected=impact.items.filter(i=>i.effect==='review'||i.effect==='added').map(i=>i.id)
    const apply=()=>{
      this.#open()
      requireThat(this.#generation===generation,'STALE_REVIEW')
      this.#sources=staged.#sources
      this.#fields=staged.#fields
      this.#approved=staged.#approved
      for(const id of this.#assumptions.keys()){
        if(this.#fields.get(id)?.cancelled)this.#assumptions.delete(id)
      }
      this.#examples.clear()
      this.#changed()
    }
    const approveLinks=()=>{
      requireThat(change.type==='link'&&affected.length>0,'INVALID_MAPPING')
      const candidates=staged.rows.filter(r=>affected.includes(r.id))
      requireThat(candidates.length===affected.length&&candidates.every(r=>r.status==='Confirmed'),'INVALID_MAPPING')
      for(const row of candidates)staged.approve(row.id,row.revision)
      apply()
    }
    return {impact,replyId,apply,approveLinks}
  }

  cancel(id: string) {
    const target=this.#field(id)
    for(const f of this.#fields.values()) {
      if (f===target || f.parent===id) {
        f.cancelled=true
        this.#approved.delete(f.id)
        this.#assumptions.delete(f.id)
      }
    }
    this.#changed()
  }

  setAssumption(id:string, text:string) {
    this.#field(id)
    requireThat(typeof text==='string' && text.length<=6000,'INVALID_FIELD')
    if (text.trim()) this.#assumptions.set(id,text)
    else this.#assumptions.delete(id)
    this.#changed()
  }

  assumption(id:string) { this.#field(id); return this.#assumptions.get(id) ?? '' }

  get references() { this.#open(); return [...this.#references.values()] }

  saveReference(input:ReferenceInput, existing?:string){
    this.#open()
    requireThat(existing===undefined || this.#references.has(existing),'INVALID_FIELD')
    const id=existing??uid()
    this.#references.set(id,referenceCard(id,input))
    this.#changed()
    return id
  }

  removeReference(id:string){
    this.#open()
    requireThat(this.#references.delete(id),'INVALID_FIELD')
    this.#changed()
  }

  get privacy() { this.#open(); return {...this.#privacy} }

  setPrivacy(settings: Privacy) {
    this.#open()
    this.#privacy=policy(settings)
    this.#changed()
  }

  fromAI(id:string){this.#field(id);return this.#aiFields.has(id)}

  // A single-use check releases only the exact masked request. A newer preview
  // or any project mutation invalidates even an already in-flight response.
  prepareReplyReview(sourceId:string){
    this.#open()
    const source=this.#reply(sourceId)
    const id=this.#consentId=uid()
    const {masked,blocked}=screen(source.text)
    const eligible=this.#privacy.canRequestAIConsent&&!blocked&&masked.length<=6000&&
      screen(masked).count===0&&Boolean(masked.replace(/\[(EMAIL|IDENTIFIER|PHONE|LINK)\]/gi,'').trim())
    let sent=false,received=false
    const authorize=(consent:boolean)=>{
      this.#open()
      requireThat(id===this.#consentId&&!sent,'STALE_PREVIEW')
      requireThat(eligible&&this.#privacy.canRequestAIConsent,'INVALID_POLICY')
      requireThat(consent===true,'APPROVAL_REQUIRED')
      sent=true
      return Object.freeze({id:'reply' as const,text:masked})
    }
    const receive=(data:unknown)=>{
      this.#open()
      requireThat(id===this.#consentId&&sent&&!received,'STALE_PREVIEW')
      received=true
      return replyMatches(source,this.rows,data)
    }
    const discard=()=>{if(this.#consentId===id)this.#consentId=null}
    return {masked,eligible,local:replyMatches(source,this.rows),authorize,receive,discard}
  }

  prepareAIReview(){
    this.#open()
    const id=this.#consentId=uid()
    const source=this.#sources.get('request')!
    const {masked,blocked,kinds}=screen(source.text)
    let authorized=false,received=false
    const eligible=this.#privacy.canRequestAIConsent&&!blocked&&masked.length<=6000
      &&screen(masked).count===0&&Boolean(masked.replace(/\[(EMAIL|IDENTIFIER|PHONE|LINK)\]/gi,'').trim())
    const discard=()=>{if(this.#consentId===id)this.#consentId=null}
    const authorize=(consent:boolean)=>{
      this.#open()
      requireThat(this.#consentId===id&&!authorized,'STALE_PREVIEW')
      requireThat(eligible&&this.#privacy.canRequestAIConsent,'INVALID_POLICY')
      requireThat(consent===true,'APPROVAL_REQUIRED')
      authorized=true
      return Object.freeze({id:'request' as const,text:masked})
    }
    const receive=(data:unknown)=>{
      this.#open()
      requireThat(this.#consentId===id&&authorized&&!received,'STALE_PREVIEW')
      received=true
      const choices=reviewSuggestions(source,this.rows,data)
      const apply=(indices:number[])=>{
        this.#open()
        requireThat(this.#consentId===id&&this.#privacy.canRequestAIConsent,'STALE_PREVIEW')
        requireThat(Array.isArray(indices)&&indices.length>0&&new Set(indices).size===indices.length,'INVALID_FIELD')
        const pending=indices.map(i=>{
          const choice=choices[i]
          requireThat(Number.isInteger(i)&&choice&&!choice.duplicate,'INVALID_FIELD')
          if(choice.replaceId){
            const original=this.#field(choice.replaceId)
            if(choice.previousKind){
              requireThat(original.kind===choice.previousKind&&original.revision===1&&
                !this.#row(original).reviewed,'STALE_PREVIEW')
              return this.#validate({...choice.field,links:original.links},original.id,original.revision+1)
            }
            requireThat(this.#row(original).status!=='Confirmed','STALE_PREVIEW')
            return this.#validate({...original,question:choice.field.question},original.id,original.revision+1)
          }
          return this.#validate(choice.field,uid(),1)
        })
        requireThat(new Set(pending.map(f=>f.id)).size===pending.length,'INVALID_FIELD')
        for(const field of pending){
          this.#approved.delete(field.id)
          this.#fields.set(field.id,field)
          this.#aiFields.add(field.id)
        }
        this.#changed()
        return pending.length
      }
      return {choices:structuredClone(choices),apply}
    }
    return {masked,kinds,blocked,eligible,authorize,receive,discard}
  }

  preparePreview(mask=false) {
    requireThat(typeof mask==='boolean','INVALID_POLICY')
    const {client,details}=clientPlan(this.rows)
    for(const calc of this.calculations){
      if(!calc.included)continue
      details.push(client.brief.length)
      client.brief.push({label:'Reviewed calculation',value:calc.value,section:'Agreed work'})
    }
    const result=screenClient(client,mask)
    const text={...formatCopy(result.client),handoff:''}
    const notes=instructions(result.client,details)
    if(notes.length){
      const pending=result.client.brief.filter(entry=>entry.section==='Pending decisions').length
      const caution=pending?['',pending+(pending===1?' decision is':' decisions are')+
        ' still pending. Check the project brief before starting work.']:[]
      text.handoff=[text.checklist,'','Work instructions',...notes,...caution].join('\n')
    }
    // Formatting can join a sensitive label and a value on the same line.
    const categories=new Set(result.screened)
    let blocked=result.blocked
    for(const key of ['brief','questions','checklist','handoff'] as const){
      const check=screen(text[key])
      check.kinds.forEach(k=>categories.add(k))
      if(mask)text[key]=check.masked
      if((mask?screen(text[key]):check).blocked)blocked=true
    }
    const problems=[...new Set(scopeWarnings(this.rows.filter(r=>r.ready)).issues.map(i=>i.message))]
    const conflicting=problems.length>0
    const snapshot={...result,id:uid(),approved:false,text,blocked:blocked||conflicting,conflicting,problems,screened:[...categories],
      sensitive:!mask&&categories.size>0}
    this.#preview=snapshot
    return structuredClone(snapshot)
  }

  #current(id:string) {
    this.#open()
    requireThat(this.#preview && this.#preview.id===id,'STALE_PREVIEW')
    return this.#preview
  }

  approvePreview(id:string, checkedSensitiveText=false) {
    const preview=this.#current(id)
    requireThat(!preview.blocked&&(!preview.sensitive || checkedSensitiveText===true),'APPROVAL_REQUIRED')
    preview.approved=true
  }

  copyText(id:string, section:keyof ClientCopy|'handoff'): string {
    const snapshot=this.#current(id)
    requireThat(snapshot.approved,'APPROVAL_REQUIRED')
    requireThat(['brief','checklist','questions','handoff'].includes(section),'INVALID_FIELD')
    // A question-only approval cannot unlock an empty brief, even via download.
    if(section!=='questions')requireThat(snapshot.client.checklist.length>0,'APPROVAL_REQUIRED')
    return snapshot.text[section]
  }

  downloadText(id:string){
    requireThat(this.privacy.canDownload,'INVALID_POLICY')
    return (['brief','checklist','questions'] as const).map((part,index)=>{
      const value=this.copyText(id,part)
      return value?['Project brief','Deliverables checklist','Client questions'][index]+'\n'+value:''
    }).filter(Boolean).join('\n\n')
  }

  close() {
    this.#sources.clear()
    this.#fields.clear()
    this.#approved.clear()
    this.#assumptions.clear()
    this.#references.clear()
    this.#aiFields.clear()
    this.#examples.clear()
    this.#changed()
    this.#closed=true
  }
}
