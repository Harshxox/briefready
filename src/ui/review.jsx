import React,{useState,useRef,useEffect} from 'react'
import {Icon,Dialog} from './components.jsx'
import {Clarify,References,Comparison,QuestionImpact} from './clarify.jsx'
import {scenarioFor} from '../clarify.js'
import {kinds} from '../index.js'
import {DecisionMap,ReplyLinks,Removal} from './trace.jsx'
import {PrivacyButton,PrivacyPanel,RiskNote} from './privacy.jsx'
import {ReplyReview} from './reply.jsx'
import {GeminiReview,model} from './gemini.jsx'
import {sourceName} from '../trace.js'
import {editForm,saveForm,selectEvidence,titles,reviewHint,isConflict} from '../workflow.js'
import {topQuestions,clientPlan,decisionName,instructions,draftTaskNames,groupRelated} from '../client.js'

const states=['Confirmed','Unclear','Missing']
const details={
  Confirmed:'Check each quote and approve the wording for the client.',
  Unclear:'The request has more than one possible meaning.',
  Missing:'The client hasn’t specified these details.'
}
function UseQuote({link,onUse}){
  return <button type="button" className="textBtn accent useQuote" onClick={()=>onUse(link.quote)}>
    Use original wording
  </button>
}

function FieldEditor({row,project,close,onSave,onDelete,parent,names,asTask}){
  const [fields,setFields]=useState(()=>{
    if(parent)return {...editForm(project),label:'Responsibility',kind:'owner',parent:parent.id,status:'Missing'}
    const form=editForm(project,row)
    return asTask?{...form,label:titles.deliverable,kind:'deliverable',parent:null,value:''}:form
  })
  const [sourceId,setSource]=useState('request')
  const [error,notice]=useState('')
  const input=useRef(null)
  const sources=project.sources.filter(s=>s.active)
  const source=sources.find(s=>s.id===sourceId)
  const missing=fields.status==='Missing'
  const tasks=project.rows.filter(r=>r.kind==='deliverable'&&!r.parent&&r.id!==row?.id)
  const conflict=!!row&&isConflict(row)
  function change(patch){setFields({...fields,...patch});notice('')}
  function link(replace=false){
    try{
      const evidence=selectEvidence(source,input.current.selectionStart,input.current.selectionEnd)
      if(!replace&&fields.links.some(e=>e.id===source.id && e.start===evidence.start && e.quote===evidence.quote)){
        notice('That exact quote is already linked.');return
      }
      const patch={links:replace?[evidence]:[...fields.links,evidence]}
      if(!fields.value&&fields.status==='Confirmed') patch.value=evidence.quote
      change(patch)
    }catch{notice('Select the words that support this decision in the source box.')}
  }
  function save(e){
    e.preventDefault()
    try{
      saveForm(project,fields,row)
      onSave()
    } catch(err) {
      notice(({
        INVALID_EVIDENCE:conflict?'Remove the conflicting quotes and link the statement that supports your decision.':'Link an exact quote or mark the item as Missing.',
        REFERENCE_ONLY:'A reference alone cannot confirm scope. Replace it with the client’s explicit instruction or leave this open.',
        UNRESOLVED:'Enter the confirmed wording before saving.',
        INVALID_PARENT:'Change or remove the dependent fields first.',
        INVALID_FIELD:'Check the title, priority and field lengths.',
        STALE_REVIEW:'The item has changed. Reopen it before editing.'
      })[err.code]||'Check this item before saving.')
    }
  }
  return <Dialog title={asTask?'Review as a deliverable':row?'Edit decision':'Add a decision'} close={close}>
    <form onSubmit={save} className="editor">
      {asTask&&<p className="notice">Only proceed if the reply confirms new work. Enter the task in Brief wording, check the quote, then save and approve the new checklist item.</p>}
      <div className="two">
        <label>Field name<input maxLength="120" required value={fields.label} onChange={e=>change({label:e.target.value})}/></label>
        <label>Type<select value={fields.kind} onChange={e=>change({kind:e.target.value,parent:e.target.value==='deliverable'?null:fields.parent,
          label:fields.label===titles[fields.kind]?titles[e.target.value]:fields.label})}>
          {kinds.map(k=><option value={k} key={k}>{titles[k]}</option>)}</select></label>
      </div>
      {tasks.length>0 && fields.kind!=='deliverable'&&<label>Applies to
        <select value={fields.parent??''} onChange={e=>change({parent:e.target.value||null})}>
          <option value="">Whole project</option>
          {tasks.map(t=><option key={t.id} value={t.id}>{names.get(t.id)||t.value||t.label}</option>)}
        </select>
      </label>}
      <fieldset><legend>Status</legend><div className="segmented">
        {states.map(s=><button key={s} type="button" className={s} aria-pressed={s===fields.status}
          onClick={()=>change({status:s,...(s==='Confirmed'&&['Scope to review','Conditional request'].includes(fields.label)?{label:titles[fields.kind]}:{})})}>{s}</button>)}
      </div></fieldset>
      {!missing&&<label>{fields.status==='Confirmed'?'Brief wording':'Possible wording (kept out of client copy)'}
        <textarea maxLength="6000" rows="2" required={fields.status==='Confirmed'} value={fields.value} onChange={e=>change({value:e.target.value})} placeholder="Describe one requirement"/></label>}
      {!missing?<div className="evidenceInput">
        <div className="rowHead"><strong>Source evidence</strong>
          {sources.length>1&&<select aria-label="Evidence source" value={sourceId} onChange={e=>setSource(e.target.value)}>
            {sources.map(s=><option key={s.id} value={s.id}>{sourceName(project.sources,s.id)}</option>)}
          </select>}
        </div>
        {fields.links.map((link,i)=><div className="linked" key={i}><span><b>{sourceName(project.sources,link.id)}</b> · “{link.quote}”
          <UseQuote link={link} onUse={value=>change({value})}/></span>
          <button className="icon" type="button" aria-label={'Remove quote '+(i+1)} onClick={()=>change({links:fields.links.filter((_,n)=>n!==i)})}>
            <Icon name="close" size={16}/></button></div>)}
        {fields.links.length>0&&<p className="hint">Use only the part that supports this decision. Reusing text leaves the status unchanged.</p>}
        <label>Select the exact words, then choose Link selection. Each confirmed quote must support the wording on its own.
          <textarea readOnly aria-label="Select source text" ref={input} rows="3" value={source.text}/>
        </label>
        <div className="sourceTools">
          <button type="button" className="secondary" onClick={()=>link()}><Icon name="plus" size={16}/>Link selection</button>
          {fields.links.length>0&&<button type="button" className="secondary" onClick={()=>link(true)}>Replace quotes</button>}
        </div>
      </div>:<p className="subtle">Missing items have no quote. Saving clears the value and its evidence. To link an answer, choose Confirmed or Unclear above.</p>}
      {fields.status!=='Confirmed'&&<>
        <label>Question for the client<textarea rows="2" maxLength="1000" value={fields.question}
          placeholder="What should the client decide?" onChange={e=>change({question:e.target.value})}/></label>
        <div className="pendingExample"><strong>Pending decision</strong>
          <p>{decisionName({...fields,evidence:fields.links})} · To be confirmed</p>
          <small>The brief includes priority questions here. Disputed alternatives stay in the question list.</small>
        </div>
        <label>Priority (0–100, highest first)<input type="number" min="0" max="100" value={fields.priority}
          onChange={e=>change({priority:Number(e.target.value)})}/></label>
      </>}
      {row&&fields.status!=='Confirmed'&&<p className="hint"><strong>Impact</strong> {scenarioFor(row).impact}</p>}
      <RiskNote text={[fields.label,missing?'':fields.value,fields.status==='Confirmed'?'':fields.question].join('\n')}/>
      <details open={!!fields.note||undefined}><summary><Icon name="lock" size={15}/>Private assumption</summary>
        <label>Only visible in this editor<textarea maxLength="6000" rows="2" value={fields.note}
          onChange={e=>change({note:e.target.value})} autoComplete="off" spellCheck={false} placeholder="What are you assuming about this item?"/></label>
        {row&&<Comparison row={{...row,evidence:fields.status==='Missing'?[]:fields.links,status:fields.status,value:fields.value,kind:fields.kind}} note={fields.note}/>}
      </details>
      {!!error && <p className="notice" role="alert">{error}</p>}
      <div className="actions">
        {row&&<button type="button" className="textBtn danger remove" onClick={onDelete}><Icon name="trash" size={16}/>Remove</button>}
        <button type="button" className="secondary" onClick={close}>Cancel</button>
        <button className="primary" type="submit">{row?'Save changes':'Add decision'}</button>
      </div>
    </form>
  </Dialog>
}

function QuestionEditor({project,row,close,onSaved}){
  const [question,setQuestion]=useState(row.question)
  const [error,setError]=useState('')
  const resetsTotals=project.calculations.some(c=>c.included)&&question.trim()!==row.question
  const input=useRef(null)
  useEffect(()=>{input.current?.focus()},[])
  function save(event){
    event.preventDefault()
    try{
      const value=question.trim()
      const before=topQuestions(project.rows)
      const proposed=topQuestions(project.rows.map(r=>r.id===row.id?{...r,question:value}:r))
      if(before.some(r=>!proposed.some(item=>item.id===r.id))){
        setError('This overlaps another priority question. Keep each question distinct.');return
      }
      saveForm(project,{...editForm(project,row),question:value},row)
      onSaved(resetsTotals?'Question saved. Recheck the totals you want to include.':
        'Question saved. The decision stays open until you confirm an answer.')
    }catch{setError('Reopen the question and check the wording before saving.')}
  }
  return <Dialog title="Edit client question" close={close}>
    <form className="editor" onSubmit={save}>
      <p className="pendingExample">Pending decision · <strong>{decisionName(row)}</strong></p>
      <label>Question for the client<textarea ref={input} rows="4" required maxLength="1000" value={question}
        onChange={e=>{setQuestion(e.target.value);setError('')}}/></label>
      <p className="hint">This edits the question only. Use the pencil beside the decision to change its status or priority.</p>
      {resetsTotals&&<p className="notice" role="status">Saving this edit clears selected totals. Select them again under Check calculated totals before copying.</p>}
      <RiskNote text={question}/>
      {error&&<p role="alert" className="notice">{error}</p>}
      <div className="actions">
        <button type="button" className="secondary" onClick={close}>Cancel</button>
        <button type="submit" className="primary" disabled={!question.trim()}>Save changes</button>
      </div>
    </form>
  </Dialog>
}

function canReviewAsTask(row){
  return row.status==='Confirmed'&&row.kind==='constraint'&&row.label==='Conditional request'&&
    row.evidence.some(e=>e.id!=='request')
}

function BatchReview({project,close,pending,byId,names,refresh,approveVisible,reviewAsTask}){
  const [editing,setEditing]=useState(null)
  const [value,setValue]=useState('')
  const [message,setMessage]=useState('')
  const editor=useRef(null)
  const trigger=useRef(null)
  useEffect(()=>{
    if(editing)editor.current?.focus()
    else trigger.current?.focus()
  },[editing])
  function finish(){
    setEditing(null)
    setMessage('')
  }
  function save(event){
    event.preventDefault()
    try{
      saveForm(project,{...editForm(project,editing),value},editing)
      finish()
      refresh()
    }catch{
      setMessage('Check the wording and original quote. Reopen review if the item changed.')
    }
  }
  const count=pending.length
  return <Dialog title="Review confirmed items" close={editing?finish:close}>
    <p>Compare each line with its source. Save corrections here, then approve the list. Go back to approve individual items.</p>
    <div className="batch">{pending.map(r=><div key={r.id} className={r.parent?'linkedItem':''}>
      {r.parent&&<div className="belongs">Linked to “{names.get(r.parent)||byId.get(r.parent)?.label}”</div>}
      <div className="rowHead">
        <strong>{r.label}</strong>
        <button className="textBtn accent" disabled={!!editing} aria-label={'Edit wording for '+r.label}
          onClick={event=>{trigger.current=event.currentTarget;setValue(r.value);setEditing(r)}}>
          <Icon name="edit" size={15}/>Edit
        </button>
      </div>
      {editing?.id===r.id?<form onSubmit={save} className="inlineEdit">
        <label>Brief wording<textarea ref={editor} required maxLength="6000" rows="3" value={value}
          onChange={event=>setValue(event.target.value)}/></label>
        {names.has(r.id)&&names.get(r.id)!==r.value&&<p className="hint">Edit the task here. Its quantity has a separate line below.</p>}
        {r.evidence.map((e,i)=><blockquote key={i}>“{e.quote}”<UseQuote link={e} onUse={text=>{setValue(text);editor.current.focus()}}/></blockquote>)}
        <p className="hint">Keep only the words for this decision. Check the linked details before approving.</p>
        <RiskNote text={value}/>
        {message&&<p role="alert" className="notice">{message}</p>}
        <div className="actions">
          <button type="button" className="secondary" onClick={finish}>Cancel</button>
          <button type="submit" className="primary" disabled={!value.trim()}>Save wording</button>
        </div>
      </form>:<>
        <p className="batchValue">{names.get(r.id)??r.value}</p>
        {r.evidence.map((e,i)=><blockquote key={i}>“{e.quote}”</blockquote>)}
        {canReviewAsTask(r)&&<button className="textBtn accent" disabled={!!editing}
          onClick={()=>reviewAsTask(r)}>Review as a deliverable</button>}
      </>}
    </div>)}</div>
    <div className="actions batchActions">
      <button className="secondary" disabled={!!editing} onClick={close}>Go back</button>
      <button className="primary" disabled={!!editing||!count} onClick={approveVisible}>
        Approve {count} {count===1?'item':'items'}
      </button>
    </div>
  </Dialog>
}

function Highlight({source,selected}){
  if(!selected || selected.id!==source.id) return source.text
  return <>{source.text.slice(0,selected.start)}<mark>{selected.quote}</mark>{source.text.slice(selected.end)}</>
}

function Item({row,project,edit,refresh,focus,selected,parent,explore,names,asTask}){
  const confirmed=row.status==='Confirmed'
  const hint=reviewHint(row)
  const wording=names.get(row.id)??row.value
  return <article id={'decision-'+row.id} className={'item '+row.status+(parent?' linkedItem':'')}>
    <div className="rowHead">
      <div className="itemName"><h3>{decisionName(row)}</h3>
        {project.fromAI(row.id)&&<small className="aiBadge">Gemini draft</small>}
        {project.assumption(row.id)&&<span title="Has private notes" aria-label="Private note"><Icon name="lock" size={14}/></span>}
      </div>
      <div className="rowTools">
        <button className="textBtn explore" aria-label={'Explore '+row.label} onClick={explore}>Explore</button>
        <button className="icon" onClick={edit} aria-label={'Edit '+row.label}><Icon name="edit" size={17}/></button>
      </div>
    </div>
    {parent&&<div className="belongs">Linked to “{names.get(parent.id)||parent.value||parent.label}”</div>}
    {confirmed?<div className="value">{wording}</div>:<div className="value">{row.question||'To be confirmed'}</div>}
    {canReviewAsTask(row)&&
      <p className="hint">This reply is a condition. Did the client agree to new work?{' '}
        <button className="textBtn accent taskChoice" onClick={asTask}>Review as a deliverable</button></p>}
    {wording!==row.value&&!row.reviewed&&<p className="hint">Includes a linked quantity. Review both items to include the count.</p>}
    {row.reviewed&&!row.ready?<p className="hint">{row.kind==='deliverable'||parent?.reviewed?
      'Waiting for approval of the linked quantity.':'Waiting for approval of the deliverable.'}</p>:hint&&<p className="hint">{hint}</p>}
    <div className="itemTools">
      {!!row.evidence.length && <div className="quotes">
        {row.evidence.map(e=><button className="quote" key={e.id+':'+e.start+':'+e.end}
          aria-pressed={selected?.id===e.id && selected.start===e.start && selected.end===e.end}
          onClick={()=>focus(e,row.status)}><Icon name="quote" size={15}/><span>{e.quote}</span></button>)}
      </div>}
      {confirmed&&<button className="approve" aria-pressed={row.reviewed}
        aria-label={(row.reviewed?'Undo approval for ':'Approve ')+row.label}
        onClick={()=>{
          if(row.reviewed) project.unapprove(row.id,row.revision)
          else project.approve(row.id,row.revision)
          refresh()
        }}><Icon name="check" size={16}/>{row.reviewed?'Approved':'Approve'}</button>}
    </div>
  </article>
}

export function Review({project,manual,restored,back,newProject,next,changePrivacy}){
  const [,setRevision]=useState(0)
  const [dialog,open]=useState(null)
  const previewButton=useRef(null)
  const [selected,select]=useState(null)
  const [reply,setReply]=useState('')
  const [notice,notify]=useState('')
  const [feedback,report]=useState('')
  const [filter,setFilter]=useState('All')
  const aside=useRef(null)
  const rows=project.rows
  const sources=project.sources.filter(s=>s.active)
  const warnings=project.warnings
  const names=draftTaskNames(rows)
  const pending=groupRelated(rows.filter(r=>r.status==='Confirmed'&&!r.reviewed))
  const confirmedCount=rows.filter(r=>r.status==='Confirmed').length
  const {client,details:indices}=clientPlan(rows)
  const {checklist}=client
  const notes=instructions(client,indices)
  const coverage=project.coverage
  const calculations=project.calculations
  const byId=new Map(rows.map(r=>[r.id,r]))
  const questions=topQuestions(rows)
  const close=()=>open(null)
  const openPrivacy=()=>open({type:'privacy'})
  function refresh(){setRevision(v=>v+1);report('');notify('')}
  function changed(){setFilter('All');select(null);refresh();close()}
  function focusDecision(id,selector){
    requestAnimationFrame(()=>{
      const button=document.getElementById('decision-'+id)?.querySelector(selector)
      button?.focus({preventScroll:true})
      button?.scrollIntoView({block:'center'})
    })
  }
  function onApplied(impact){
    changed()
    const answered=project.rows.find(row=>canReviewAsTask(row)&&impact.items.some(item=>item.id===row.id&&item.effect==='review'))
    if(answered)focusDecision(answered.id,'.taskChoice')
    const count=type=>impact.items.filter(i=>i.effect===type).length
    const message=[count('reopened')+' reopened',count('review')+count('added')+' to review',
      count('retained')+' still supported',count('held')+' on hold',count('removed')+' removed',count('updated')+' updated']
    const affected=message.filter(m=>!m.startsWith('0 '))
    report((affected.length?affected.join(' · '):'No linked decisions changed')+' · '+impact.unchanged+' unchanged')
  }
  function savedQuestion(message){changed();report(message)}
  useEffect(()=>{
    if(!selected) return
    const mark=aside.current.querySelector('mark')
    if(!mark) return
    const rect=mark.getBoundingClientRect()
    if(rect.top<0||rect.bottom>window.innerHeight || mark.parentElement.scrollHeight>mark.parentElement.clientHeight){
      mark.scrollIntoView({block:'center',behavior:'instant'})
    }
  },[selected])
  function edit(row){open({type:'edit',row})}
  function reviewAsTask(row){open({type:'edit',row,asTask:true})}
  function approveVisible(){
    for(const r of pending) project.approve(r.id,r.revision)
    refresh();close()
    report('Review saved. Check the client preview before copying.')
    requestAnimationFrame(()=>{
      previewButton.current?.focus({preventScroll:true})
      previewButton.current?.scrollIntoView({block:'nearest'})
    })
  }
  return <main className="workspace">
    <div className="rowHead">
      <button className="textBtn back" onClick={back}><Icon name="back"/>Edit request</button>
      <button className="textBtn" onClick={newProject}><Icon name="plus" size={17}/>New request</button>
    </div>
    <div className="workspaceTitle reviewHeading">
      <div><h1>Review your <em>brief</em></h1>
        <p>{pending.length?'Check the wording against each quote. Approve only what the client asked for.':
          checklist.length?'Your approved work is ready for a final check. Open questions can stay pending.':
          'Add a supported deliverable or prepare questions for the client.'}</p></div>
      <div className="nextActions">
        {pending.length>0&&<button className="primary" onClick={()=>open({type:'batch'})}>
          <Icon name="list"/>Review all ({pending.length})</button>}
        <button ref={previewButton} className={pending.length?'secondary':'primary'} disabled={!rows.length} onClick={next}>Preview &amp; copy <Icon name="arrow"/></button>
      </div>
    </div>
    {confirmedCount>0&&<div className={'reviewProgress'+(rows.length>=6?' longReview':'')}>
      <progress aria-label="Confirmed items approved" value={confirmedCount-pending.length} max={confirmedCount}/>
      <strong>{confirmedCount-pending.length} of {confirmedCount} approved</strong>
      {!!questions.length&&<button className="textBtn accent" aria-label={questions.length+' client '+(questions.length===1?'question':'questions')}
        onClick={()=>document.querySelector('.rankedQuestions .asLink')?.focus()}>
        {questions.length} <span className="clientWord">client</span> {questions.length===1?'question':'questions'} <Icon name="arrow" size={15}/></button>}
      {rows.length>=6&&<button className="textBtn accent mobileJump"
        aria-label={pending.length?'Review pending items':'Open preview'}
        onClick={pending.length?()=>open({type:'batch'}):next}>{pending.length?'Review':'Preview'}</button>}
    </div>}
    {warnings.issues.length>0&&<section className="notice consistency" role="alert">
      <strong>Check before copying</strong>
      <p>Review the linked evidence. Correct the item or leave it pending.</p>
      {warnings.issues.map(({message,ids},i)=><div key={i}>
        <b>{message}</b>
        {ids.map(id=><button key={id} className="asLink" onClick={()=>edit(byId.get(id))}>
          Review {byId.get(id).label} — {byId.get(id).value}
        </button>)}
      </div>)}
    </section>}
    {warnings.pending&&<p className="notice" role="status">A client reply may contradict an exclusion. Compare the two before linking it. The brief has not changed.</p>}
    {restored&&<p role="status" className="notice">Reopened from this browser. Source quotes were rechecked. Review each decision again before sharing.</p>}
    {manual==='chosen'&&<p role="status" className="notice">Manual review · Add decisions and select exact words from the original request.</p>}
    {manual===true&&<p role="status" className="notice">Automatic suggestions are unavailable. Your text is safe here. Add decisions and link quotes manually.</p>}
    <div className="reviewColumns">
      <aside ref={aside}>
        <section className="paper panel original">
          <h2><Icon name="file"/>Original request</h2>
          <blockquote className={selected?.status}><Highlight source={sources[0]} selected={selected}/></blockquote>
          <RiskNote text={sources[0].text}/>
          {coverage.total>0&&<div className={'coverage'+(coverage.issues.length?' coverageAlert':'')}>
            <strong>Source check · {coverage.covered} of {coverage.total} passages matched</strong>
            {coverage.issues.length?<p>Review possible omissions. Select a passage to highlight it above.</p>:
              <p>Links and numbers checked. Verify the meaning before you approve.</p>}
            {coverage.issues.map(({span,reason,rowId})=><div key={span.start}>
              <button className="asLink" onClick={()=>select({...span,status:'Unclear'})}>“{span.quote}”</button>
              <p>{reason}</p>
              <button className="textBtn accent" onClick={()=>edit(byId.get(rowId))}>{rowId?'Review decision':'Add a decision'}</button>
            </div>)}
          </div>}
          {sources.slice(1).map(source=>{
            const linked=rows.filter(r=>r.evidence.some(e=>e.id===source.id))
            const name=sourceName(project.sources,source.id)
            return <section key={source.id} className="reply" aria-label={name}>
              <div className="rowHead"><strong>{name}</strong><span className="sourceCount">{linked.length} linked</span></div>
              <blockquote className={selected?.status}><Highlight source={source} selected={selected}/></blockquote>
              <RiskNote text={source.text}/>
              {linked.length>0&&<div className="replyLinks">
                {linked.map(r=><button key={r.id} className="quote" onClick={()=>edit(r)}>{r.label}</button>)}
              </div>}
              <div className="traceActions">
                <button className="textBtn accent" onClick={()=>open({type:'match',source})}>Suggest links</button>
                <button className="textBtn accent" onClick={()=>open({type:'link',source})}>Link decisions</button>
                <button className="textBtn" onClick={()=>open({type:'replace',source})}>Replace</button>
                <button className="textBtn danger" onClick={()=>open({type:'withdraw',source})}>Withdraw</button>
              </div>
            </section>
          })}
          <button className="textBtn accent" onClick={()=>{setReply('');open({type:'reply'})}}><Icon name="plus" size={16}/>Add client reply</button>
          {notice&&<p className="subtle" role="status">{notice}</p>}
        </section>
        <section className="paper panel summary">
          <div className="workSummary">
          <h2><Icon name="list"/>Deliverables checklist</h2>
          {checklist.length?<ul>{checklist.map((value,i)=><li key={i}><Icon name="check" size={16}/>{value}</li>)}</ul>:
            <p>Approve a deliverable and any linked quantities to include it here.</p>}
          {!!notes.length&&<details className="workNotes" open>
            <summary>Work instructions ({notes.length})</summary>
            {notes.map((note,i)=><p key={i}>{note}</p>)}
          </details>}
          {!!calculations.length&&<div className="mathCheck">
            <strong>Check calculated totals</strong>
            <p>These are estimates from approved counts. Tick a result to include it in the brief. Edits reset this choice.</p>
            {calculations.map(calc=><label key={calc.id} className="checkLine">
              <input type="checkbox" checked={calc.included} onChange={event=>{project.includeCalculation(calc.id,event.target.checked);refresh()}}/>
              {calc.value}
            </label>)}
          </div>}
          </div>
          <hr/>
          <div className="rankedQuestions">
          <h2><Icon name="chat"/>Client questions</h2>
          {questions.length?<ol>{questions.map(r=><li key={r.id}><QuestionImpact row={r}/><button className="asLink" onClick={()=>open({type:'question',row:r})}>{r.question}</button>
            <small className="whyRanked">{scenarioFor(r).impact}</small></li>)}</ol>
            :<p>No open questions.</p>}
          {!!questions.length&&<p className="subtle">Up to three, highest priority first. Select a question to edit it. Reasons stay private.</p>}
          </div>
        </section>
        <section className="device">
          <PrivacyButton settings={project.privacy} onClick={openPrivacy}/>
          <label className="checkLine"><input type="checkbox" checked={project.privacy.device==='shared'}
            onChange={e=>changePrivacy({mode:'Confidential',device:e.target.checked?'shared':'personal'})}/>
            Shared device</label>
          {project.privacy.device==='shared'&&<p>Local only. Clear the session when finished. Check your clipboard.</p>}
        </section>
      </aside>
      <div className="groups">
        {model&&project.privacy.device!=='shared'&&<section className="aiOffer">
          <div><h3>Optional Gemini review</h3>
            <p>{project.privacy.localOnly?'Confidential mode keeps processing in this tab.':
              'Check for overlooked decisions. Preview the exact text before sending.'}</p>
          </div>
          {project.privacy.localOnly?
            <button className="secondary" onClick={openPrivacy}>Privacy options</button>:
            <button className="secondary" onClick={()=>open({type:'gemini'})}>Review with Gemini</button>}
        </section>}
        <div className="reviewTools">
          <button type="button" className="tool" aria-label="Clarify scope" disabled={!rows.length} onClick={()=>open({type:'clarify'})}>
            <span className="toolIcon"><Icon name="compare" size={19}/></span>
            <span><b>Clarify scope</b><small>Scenarios &amp; private assumptions</small></span>
          </button>
          <button type="button" className="tool" aria-label="References" onClick={()=>open({type:'references'})}>
            <span className="toolIcon"><Icon name="book" size={19}/></span>
            <span><b>References{project.references.length?' ('+project.references.length+')':''}</b><small>Examples &amp; preferences</small></span>
          </button>
        </div>
        {feedback&&<div className="savedQuestion" role="status"><Icon name="check" size={16}/>{feedback}</div>}
        <div className="rowHead draftTitle"><h2>Draft decisions</h2>
          <div className="traceActions">
            {rows.length>0&&<button className="textBtn accent" onClick={()=>open({type:'map'})}><Icon name="tree" size={16}/>Decision map</button>}
            <button className="textBtn accent" onClick={()=>edit(undefined)}><Icon name="plus" size={16}/>Add decision</button>
          </div></div>
        {!!rows.length&&<div className="filters" role="group" aria-label="Filter decisions">
          {['All',...states].map(status=><button key={status} type="button" aria-pressed={filter===status}
            aria-label={'Show '+status.toLowerCase()+' decisions'} onClick={()=>{setFilter(status);select(null)}}>
            {status} <span>{status==='All'?rows.length:rows.filter(r=>r.status===status).length}</span>
          </button>)}
        </div>}
        <span className="srOnly" role="status">
          {filter==='All'?rows.length+' decisions':rows.filter(r=>r.status===filter).length+' '+filter.toLowerCase()+' decisions'}.
          {' '}{pending.length} confirmed {pending.length===1?'item':'items'} awaiting approval.
        </span>
        {!rows.length&&<div className="paper panel">Add your first decision and link a phrase from the original.</div>}
        {states.filter(s=>filter==='All'||s===filter).map(s=>{
          const group=groupRelated(rows.filter(r=>r.status===s))
          return <section className={'paper group '+s} key={s}>
            <div className="groupHead">
              <div className="rowHead"><h2><span className="dot"/>{s} <span className="count">{group.length}</span></h2>
                {s==='Confirmed'&&pending.length>0&&<button className="textBtn accent" onClick={()=>open({type:'batch'})}>Review together</button>}
              </div>
              <p>{group.length?details[s]:'No items in this section.'}</p>
            </div>
            {group.map(row=><Item key={row.id} {...{row,project,refresh,selected,names}} parent={byId.get(row.parent)} edit={()=>edit(row)}
              asTask={()=>reviewAsTask(row)}
              explore={()=>open({type:'clarify',row})} focus={(link,status)=>select({...link,status})}/>)}
          </section>
        })}
        <div className="endActions">
          {pending.length>0&&<button className="primary" onClick={()=>open({type:'batch'})}>Review remaining ({pending.length})</button>}
          <button className={pending.length?'secondary':'primary'} disabled={!rows.length} onClick={next}>Preview &amp; copy <Icon name="arrow"/></button>
        </div>
      </div>
    </div>
    {dialog?.type==='privacy'&&<PrivacyPanel settings={project.privacy} change={changePrivacy} {...{project,close}}
      clear={()=>{close();newProject()}} review={()=>open({type:'gemini'})}/>}
    {dialog?.type==='gemini'&&<GeminiReview {...{project,close}} added={count=>
      savedQuestion(count+' Gemini '+(count===1?'suggestion':'suggestions')+' applied. Check the changes before sharing.')}/>}
    {dialog?.type==='clarify'&&<Clarify {...{project,refresh,close}} focus={dialog.row} onSaved={savedQuestion}/>}
    {dialog?.type==='references'&&<References {...{project,refresh,close}} onSaved={savedQuestion}/>}
    {dialog?.type==='batch'&&<BatchReview {...{project,close,pending,byId,names,refresh,approveVisible,reviewAsTask}}/>}
    {dialog?.type==='question'&&<QuestionEditor {...{project,close}} row={dialog.row} onSaved={savedQuestion}/>}
    {dialog?.type==='edit'&&<FieldEditor names={names} parent={dialog.parent} row={dialog.row} asTask={dialog.asTask} project={project} close={close} onSave={()=>{
      changed()
      if(dialog.asTask)focusDecision(dialog.row.id,'.approve')
    }}
      onDelete={()=>open({type:'remove',row:dialog.row})}/>}
    {dialog?.type==='map'&&<DecisionMap {...{project,edit,close}}
      locate={(link,status)=>{close();select({...link,status})}}
      detail={parent=>open({type:'edit',parent})} remove={row=>open({type:'remove',row})}/>}
    {(dialog?.type==='link'||dialog?.type==='replace')&&<ReplyLinks {...{project,close,onApplied}} source={dialog.source}
      replace={dialog.type==='replace'}/>}
    {(dialog?.type==='remove'||dialog?.type==='withdraw')&&<Removal {...{project,close,onApplied}} source={dialog.source} row={dialog.row}/>}
    {dialog?.type==='match'&&<ReplyReview project={project} source={dialog.source} close={close} saved={savedQuestion}
      manual={()=>open({type:'link',source:dialog.source})}/>}
    {dialog?.type==='reply'&&<Dialog title="Add a client reply" close={close}>
      <p>Paste the client’s exact words. Review suggested links locally or save the reply for later. Gemini is optional and needs separate permission.</p>
      <textarea className="manualText" value={reply} aria-label="Client reply" onChange={e=>setReply(e.target.value)}/>
      {reply.length<=6000&&<RiskNote text={reply}/>}
      {reply.length>6000&&<p role="alert" className="notice">Use up to 6,000 characters.</p>}
      <div className="actions"><button className="secondary" onClick={close}>Cancel</button>
        <button className="secondary" disabled={!reply.trim()||reply.length>6000} onClick={()=>{
          project.addReply(reply);setReply('');changed()
          notify('Reply saved. Choose Link decisions to use it as evidence.')
        }}>Add reply</button>
        <button className="primary" disabled={!reply.trim()||reply.length>6000} onClick={()=>{
          const id=project.addReply(reply)
          setReply('');changed()
          open({type:'match',source:project.sources.find(s=>s.id===id)})
        }}>Add &amp; match</button></div>
    </Dialog>}
  </main>
}
