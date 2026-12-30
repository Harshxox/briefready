import React,{useEffect,useRef,useState} from 'react'
import {Dialog,Icon} from './components.jsx'
import {RiskNote} from './privacy.jsx'
import {kinds} from '../index.js'
import {groupDecisions,sourceName} from '../trace.js'
import {selectEvidence,titles} from '../workflow.js'

const effects={
  reopened:'Reopens',retained:'Still supported',removed:'Removed',review:'Needs review',
  held:'On hold',updated:'Evidence changed',added:'New decision'
}
const effectText={
  reopened:'No active quote remains. The answer will be cleared.',
  retained:'Another approved source supports this decision.',
  removed:'This decision and its question leave the draft.',
  review:'Check and approve the updated field before sharing.',
  held:'The evidence stays, but the deliverable needs approval.',
  updated:'The remaining quotes stay attached.',
  added:'Check this answer before approving it.'
}
const labelFor=r=>r.label+(r.value?' · '+r.value:r.question?' · '+r.question:'')
const short=s=>s.length>90?s.slice(0,88)+'…':s

function Impact({impact}){
  return <div className="changeImpact">
    <div className="impactCounts" role="status">
      <strong>{impact.items.length} affected</strong>
      <span>{impact.unchanged} unchanged</span>
    </div>
    {impact.items.length===0&&<p>No active decisions depend on this reply.</p>}
    {impact.items.map(item=><article className="impactRow" key={item.id}>
      <div className="rowHead"><strong>{item.name}</strong>
        <span className={'effect '+item.effect}>{effects[item.effect]}</span></div>
      {item.parent&&<p className="belongs">For {item.parent}</p>}
      {item.previous&&item.previous!==item.next&&<div className="beforeValue">{item.previous}</div>}
      {item.next&&<div className="afterValue">{item.next}</div>}
      {item.addedQuotes.filter(q=>q!==item.next).map((q,i)=>
        <blockquote className="newText" key={i}>New evidence · “{q}”</blockquote>)}
      <p>{effectText[item.effect]}</p>
      {item.oldQuotes>0&&item.effect!=='removed'&&<small>Linked quotes {item.oldQuotes} → {item.newQuotes}</small>}
      {item.question&&item.effect==='reopened'&&<p>{item.question}</p>}
      {item.question&&item.effect==='removed'&&<p>Retired question · {item.question}</p>}
    </article>)}
    {[[impact.checklist,'Deliverables checklist'],[impact.questions,'Top client questions']].map(([delta,title])=>
      delta.leaving.length+delta.entering.length>0&&<section className="delta" key={title}>
        <h3>{title}</h3>
        {delta.leaving.map((text,i)=><p key={'out'+i}><b>Leaves</b> {text}</p>)}
        {delta.entering.map((text,i)=><p key={'in'+i}><b>Enters</b> {text}</p>)}
      </section>)}
    <p className="subtle">Applying this change requires a fresh client preview.</p>
  </div>
}

function ConfirmChange({plan,heading,action,intro,back,close,onApplied}){
  const [error,notice]=useState('')
  function apply(){
    try{
      plan.apply()
      onApplied(plan.impact)
    }catch{notice('The draft changed. Close this window and review the change again.')}
  }
  return <Dialog title={heading} close={close}>
    {intro}
    <Impact impact={plan.impact}/>
    {error&&<p role="alert" className="notice">{error}</p>}
    <div className="actions">
      <button className="secondary" onClick={back||close}>{back?'Back':'Keep draft'}</button>
      <button className="primary" disabled={!!error} onClick={apply}>{action}</button>
    </div>
  </Dialog>
}

export function Removal({project,row,source,close,onApplied}){
  const task=row?.kind==='deliverable'
  const [plan]=useState(()=>project.previewChange(source?{type:'withdraw',sourceId:source.id}:{type:'cancel',fieldId:row.id}))
  const name=source?sourceName(project.sources,source.id):row.value||row.label
  return <ConfirmChange {...{plan,close,onApplied}}
    heading={source?'Withdraw this reply?':task?'Cancel this deliverable?':'Remove this decision?'}
    action={source?'Withdraw reply':task?'Cancel deliverable':'Remove decision'}
    intro={<p>{source?name+' will stop supporting the brief. Other active evidence stays in place.':
      'Removing “'+short(name)+'” will also remove any decisions linked to it.'}</p>}/>
}

function FieldTrace({row,project,edit,locate,remove,detail}){
  const status=row.ready?'Approved':row.reviewed?'On hold':row.status==='Confirmed'?'Needs review':row.status
  const task=row.kind==='deliverable'&&!row.parent
  return <article className={'traceRow'+(task?' traceTask':'')}>
    <div className="rowHead"><strong>{row.label}</strong>
      <span className={'effect '+(row.ready?'retained':row.status)}>{status}</span></div>
    {row.value&&<p className="traceValue">{row.value}</p>}
    {row.status!=='Confirmed'&&row.question&&<p>{row.question}</p>}
    {row.evidence.length===0?<p className="hint">No active source</p>:
      row.evidence.map((e,i)=><button key={i} type="button" className="traceSource" onClick={()=>locate(e,row.status)}>
        <Icon name="quote" size={15}/><span><b>{sourceName(project.sources,e.id)}</b>{short(e.quote)}</span>
      </button>)}
    <div className="traceActions">
      <button className="textBtn accent" onClick={()=>edit(row)} aria-label={'Edit mapped '+row.label}>Edit</button>
      {task&&<>
        <button className="textBtn accent" onClick={()=>detail(row)}>Add detail</button>
        <button className="textBtn danger" onClick={()=>remove(row)}>Cancel deliverable</button>
      </>}
    </div>
  </article>
}

export function DecisionMap({project,close,locate,edit,remove,detail}){
  const {tasks,general}=groupDecisions(project.rows)
  const entry=row=><FieldTrace key={row.id} {...{row,project,edit,locate,remove,detail}}/>
  return <Dialog title="Decision map" close={close}>
    <p>See which details depend on each deliverable. Select a quote to find it in the original message.</p>
    {tasks.map(({task,details})=><section key={task.id} className="traceGroup">
      {entry(task)}
      {details.length>0&&<div className="traceChildren">{details.map(entry)}</div>}
    </section>)}
    {general.length>0&&<section className="traceGroup">
      <h3>Whole project</h3>
      {general.map(entry)}
    </section>}
    <div className="actions"><button className="secondary" onClick={close}>Done</button></div>
  </Dialog>
}

const modes={answer:'Answer a decision',support:'Add independent support',create:'Create a decision'}
const errors={
  INVALID_MAPPING:'Choose each field once. Independent support needs a different reply.',
  INVALID_EVIDENCE:'Select an exact phrase from this reply.',
  INVALID_FIELD:'Check the field name and the selected wording.',
  INVALID_SOURCE:'Enter a changed reply of 1 to 6,000 characters.',
  REFERENCE_ONLY:'A reference is not an answer. Select the client’s explicit instruction.',
  INVALID_PARENT:'Choose an active deliverable.',
  UNRESOLVED:'Only a confirmed decision can receive independent support.'
}

export function ReplyLinks({project,source,replace,close,onApplied}){
  const [plan,setPlan]=useState(null)
  const [text,update]=useState(source.text)
  const [pending,queue]=useState([])
  const [selection,select]=useState(null)
  const [mode,chooseMode]=useState('answer')
  const [fieldId,chooseField]=useState('')
  const [kind,chooseKind]=useState('deliverable')
  const [label,setLabel]=useState('')
  const [parent,chooseParent]=useState('')
  const [error,notice]=useState('')
  const input=useRef(null)
  const rows=project.rows
  const index=new Map(rows.map(r=>[r.id,r]))
  const targets=rows.filter(r=>!pending.some(m=>m.fieldId===r.id)&&
    (mode!=='support'||(r.status==='Confirmed'&&(replace?r.evidence.some(e=>e.id!==source.id):!r.evidence.some(e=>e.id===source.id)))))
    .sort((a,b)=>Number(a.status==='Confirmed')-Number(b.status==='Confirmed')||b.priority-a.priority)
  const tasks=rows.filter(r=>r.kind==='deliverable'&&!r.parent)
  const create=mode==='create'
  const name=sourceName(project.sources,source.id)
  const current=index.get(fieldId)
  const readyText=!!text.trim()&&text.length<=6000&&(!replace||text!==source.text)
  const ready=readyText&&selection&&(create?label.trim():fieldId)
  function chooseQuote(){
    const area=input.current
    if(!area||area.selectionStart===area.selectionEnd){select(null);return}
    try{
      const e=selectEvidence({...source,text},area.selectionStart,area.selectionEnd)
      select({quote:e.quote,start:e.start})
      notice('')
    }catch{select(null)}
  }
  // Some browser and assistive selection tools dispatch a native select event
  // without a pointer release or keystroke for React's onSelect handler.
  useEffect(()=>{
    const area=input.current
    if(!area)return
    area.addEventListener('select',chooseQuote)
    return ()=>area.removeEventListener('select',chooseQuote)
  },[source,text,plan])
  function mapping(){
    return create?{...selection,mode,kind,label:label.trim(),parent:parent||null}:{...selection,mode,fieldId}
  }
  function addMore(){
    queue([...pending,mapping()])
    reset()
  }
  function reset(){
    select(null);chooseField('');chooseMode('answer');setLabel('');chooseKind('deliverable');chooseParent('')
    notice('')
    input.current?.setSelectionRange(0,0)
  }
  function preview(){
    const mappings=ready?[...pending,mapping()]:pending
    try{
      setPlan(project.previewChange(replace?{type:'replace',sourceId:source.id,text,mappings}:
        {type:'link',sourceId:source.id,mappings}))
    }catch(err){notice(errors[err.code]||'Check the selection and target decision.')}
  }
  if(plan)return <ConfirmChange {...{plan,close,onApplied}} back={()=>setPlan(null)}
    heading={replace?'Review replacement':'Review linked decisions'} action={replace?'Replace reply':'Apply links'}
    intro={<>
      <p>{replace?name+' will be retired. The replacement gets its own source number.':name+' will support the selected decisions.'}</p>
      {replace&&<blockquote className="newText">{text}</blockquote>}
    </>}/>
  const hasInput=!!selection||!!fieldId||create
  return <Dialog title={replace?'Replace client reply':'Link decisions'} close={close}>
    <div className="editor linkEditor">
      <p>{replace?'Enter the corrected reply. Link its exact words below or leave it unlinked to reopen unsupported decisions.':
        'Select the exact words that support one decision. Use a separate selection for each answer.'}</p>
      <label>{replace?'Corrected reply':name}
        <textarea ref={input} className="replyText" aria-label="Reply evidence" value={text} rows={3}
          readOnly={!replace||pending.length>0} onSelect={chooseQuote}
          onChange={e=>{update(e.target.value);select(null);notice('')}}/>
      </label>
      {replace&&pending.length>0&&<p className="hint">Remove the queued quotes to edit this text.</p>}
      {text.length<=6000&&<RiskNote text={text}/>}
      {text.length>6000&&<p role="alert" className="notice">Use up to 6,000 characters.</p>}
      <button className="textBtn accent" disabled={!readyText} onClick={()=>{
        input.current.select()
        chooseQuote()
      }}>Use whole reply</button>
      {selection&&<blockquote className="newText">“{selection.quote}”</blockquote>}
      <label>How to use the quote
        <select value={mode} aria-label="Link type" onChange={e=>{chooseMode(e.target.value);chooseField('');setLabel(titles[kind]);notice('')}}>
          {Object.entries(modes).map(([key,name])=><option key={key} value={key}>{name}</option>)}
        </select>
      </label>
      {create?<div>
        <div className="two newFields">
          <label>Type<select value={kind} aria-label="New decision type" onChange={e=>{
            chooseKind(e.target.value);setLabel(titles[e.target.value]);if(e.target.value==='deliverable')chooseParent('')
          }}>{kinds.map(k=><option key={k} value={k}>{titles[k]}</option>)}</select></label>
          <label>Field name<input value={label} maxLength="120" onChange={e=>setLabel(e.target.value)}/></label>
        </div>
        {kind!=='deliverable'&&<label>Applies to<select value={parent} aria-label="Link to deliverable" onChange={e=>chooseParent(e.target.value)}>
          <option value="">Whole project</option>
          {tasks.map(r=><option key={r.id} value={r.id}>{short(r.value||r.label)}</option>)}
        </select></label>}
      </div>:<label>Decision<select aria-label="Target decision" value={fieldId}
        onChange={e=>{chooseField(e.target.value);notice('')}}>
        <option value="">{targets.length?'Choose a decision':'No eligible decisions'}</option>
        {targets.map(r=><option key={r.id} value={r.id}>
          {r.parent?short(index.get(r.parent)?.value||'Deliverable')+' / ':''}{short(labelFor(r))}
        </option>)}
      </select></label>}
      {mode==='support'?<p className="hint">{targets.length?
        'Use only if this quote independently confirms the same wording. Check every source before approving.':
        'There is no other source to keep. Choose Answer a decision to use this quote as the new answer.'}</p>:
        <p className="hint">The selected words become draft wording. {current?.evidence.length?'This replaces the previous quotes for this field. ':''}Review before approving.</p>}
      {pending.map((m,i)=><div key={i} className="linked">
        <span><strong>{m.label||index.get(m.fieldId)?.label}</strong> · “{short(m.quote)}”</span>
        <button className="icon" aria-label={'Remove queued quote '+(i+1)} onClick={()=>{queue(pending.filter((_,j)=>j!==i));notice('')}}><Icon name="close"/></button>
      </div>)}
      {error&&<p className="notice" role="alert">{error}</p>}
      <div className="actions">
        {hasInput&&<button className="textBtn" onClick={reset}>Clear selection</button>}
        <button className="secondary" disabled={!ready||pending.length>=99} onClick={addMore}>Link another</button>
        <button className="primary" disabled={!readyText||(hasInput?!ready:!replace&&!pending.length)}
          onClick={preview}>Review changes</button>
      </div>
    </div>
  </Dialog>
}
