import React,{useState,useRef,useEffect} from 'react'
import {Icon,Dialog} from './components.jsx'
import {kinds} from '../index.js'
import {editForm,saveForm,selectEvidence,titles} from '../workflow.js'
import {topQuestions} from '../client.js'

const states=['Confirmed','Unclear','Missing']
const details={
  Confirmed:'Check each quote and approve the wording for the client.',
  Unclear:'The request has more than one possible meaning.',
  Missing:'The client hasn’t specified these details.'
}
function FieldEditor({row,project,close,onSave,onDelete}){
  const [fields,setFields]=useState(()=>editForm(project,row))
  const [sourceId,setSource]=useState('request')
  const [error,notice]=useState('')
  const input=useRef(null)
  const sources=project.sources.filter(s=>s.active)
  const source=sources.find(s=>s.id===sourceId)
  const missing=fields.status==='Missing'
  function change(patch){setFields({...fields,...patch});notice('')}
  function link(){
    try{
      const evidence=selectEvidence(source,input.current.selectionStart,input.current.selectionEnd)
      if(fields.links.some(e=>e.id===source.id && e.start===evidence.start && e.quote===evidence.quote)){
        notice('That exact quote is already linked.');return
      }
      const patch={links:[...fields.links,evidence]}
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
        INVALID_EVIDENCE:'Link an exact quote or mark the item as Missing.',
        UNRESOLVED:'Enter the confirmed wording before saving.',
        INVALID_PARENT:'Change or remove the dependent fields first.',
        INVALID_FIELD:'Check the title, priority and field lengths.',
        STALE_REVIEW:'The item has changed. Reopen it before editing.'
      })[err.code]||'Check this item before saving.')
    }
  }
  return <Dialog title={row?'Edit decision':'Add a decision'} close={close}>
    <form onSubmit={save} className="editor">
      <div className="two">
        <label>Field name<input maxLength="120" required value={fields.label} onChange={e=>change({label:e.target.value})}/></label>
        <label>Type<select value={fields.kind} onChange={e=>change({kind:e.target.value,
          label:fields.label===titles[fields.kind]?titles[e.target.value]:fields.label})}>
          {kinds.map(k=><option value={k} key={k}>{titles[k]}</option>)}</select></label>
      </div>
      <fieldset><legend>Status</legend><div className="segmented">
        {states.map(s=><button key={s} type="button" className={s} aria-pressed={s===fields.status} onClick={()=>change({status:s})}>{s}</button>)}
      </div></fieldset>
      {!missing&&<label>{fields.status==='Confirmed'?'Brief wording':'Possible wording (kept out of client copy)'}
        <textarea maxLength="6000" rows="2" value={fields.value} onChange={e=>change({value:e.target.value})} placeholder="Describe one requirement"/></label>}
      {!missing?<div className="evidenceInput">
        <div className="rowHead"><strong>Source evidence</strong>
          {sources.length>1&&<select aria-label="Evidence source" value={sourceId} onChange={e=>setSource(e.target.value)}>
            {sources.map((s,i)=><option key={s.id} value={s.id}>{i?'Client reply '+i:'Original request'}</option>)}
          </select>}
        </div>
        {fields.links.map((link,i)=><div className="linked" key={i}><span>“{link.quote}”</span>
          <button className="icon" type="button" aria-label={'Remove quote '+(i+1)} onClick={()=>change({links:fields.links.filter((_,n)=>n!==i)})}>
            <Icon name="close" size={16}/></button></div>)}
        <label>Select the exact words, then choose Link selection. Each confirmed quote must support the wording on its own.
          <textarea readOnly aria-label="Select source text" ref={input} rows="3" value={source.text}/>
        </label>
        <button type="button" className="secondary" onClick={link}><Icon name="plus" size={16}/>Link selection</button>
      </div>:<p className="subtle">Missing items have no quote. Saving clears the value and its evidence. To link an answer, choose Confirmed or Unclear above.</p>}
      {fields.status!=='Confirmed'&&<>
        <label>Question for the client<textarea rows="2" maxLength="1000" value={fields.question}
          placeholder="What should the client decide?" onChange={e=>change({question:e.target.value})}/></label>
        <label>Priority (0–100, highest first)<input type="number" min="0" max="100" value={fields.priority}
          onChange={e=>change({priority:Number(e.target.value)})}/></label>
      </>}
      <details open={!!fields.note||undefined}><summary><Icon name="lock" size={15}/>Private assumption</summary>
        <label>Only visible in this editor<textarea maxLength="6000" rows="2" value={fields.note}
          onChange={e=>change({note:e.target.value})} placeholder="What are you assuming about this item?"/></label></details>
      {!!error && <p className="notice" role="alert">{error}</p>}
      <div className="actions">
        {row&&<button type="button" className="textBtn danger remove" onClick={onDelete}><Icon name="trash" size={16}/>Remove</button>}
        <button type="button" className="secondary" onClick={close}>Cancel</button>
        <button className="primary" type="submit">{row?'Save changes':'Add decision'}</button>
      </div>
    </form>
  </Dialog>
}

function Highlight({source,selected}){
  if(!selected || selected.id!==source.id) return source.text
  return <>{source.text.slice(0,selected.start)}<mark>{selected.quote}</mark>{source.text.slice(selected.end)}</>
}

function Item({row,project,edit,refresh,focus,selected}){
  const confirmed=row.status==='Confirmed'
  return <article className={'item '+row.status}>
    <div className="rowHead">
      <div className="itemName"><h3>{row.label}</h3>
        {project.assumption(row.id)&&<span title="Has private notes" aria-label="Private note"><Icon name="lock" size={14}/></span>}
      </div>
      <button className="icon" onClick={edit} aria-label={'Edit '+row.label}><Icon name="edit" size={17}/></button>
    </div>
    {confirmed?<div className="value">{row.value}</div>:<div className="value">{row.question||'To be confirmed'}</div>}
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

export function Review({project,manual,back,newProject,next,setShared}){
  const [,setRevision]=useState(0)
  const [dialog,open]=useState(null)
  const [selected,select]=useState(null)
  const [reply,setReply]=useState('')
  const [notice,notify]=useState('')
  const aside=useRef(null)
  const rows=project.rows
  const sources=project.sources.filter(s=>s.active)
  const pending=rows.filter(r=>r.status==='Confirmed'&&!r.reviewed)
  const checklist=rows.filter(r=>r.kind==='deliverable'&&r.ready)
  const questions=topQuestions(rows)
  const close=()=>open(null)
  const refresh=()=>setRevision(v=>v+1)
  function changed(){select(null);refresh();close()}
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
  function approveVisible(){
    for(const r of pending) project.approve(r.id,r.revision)
    refresh();close()
  }
  return <main className="workspace">
    <div className="rowHead">
      <button className="textBtn back" onClick={back}><Icon name="back"/>Edit request</button>
      <button className="textBtn" onClick={newProject}><Icon name="plus" size={17}/>New request</button>
    </div>
    <div className="workspaceTitle">
      <div><h1>Review your <em>brief</em></h1>
        <p>Check the client’s words, edit the draft and approve the agreed work.</p></div>
      <button className="primary" disabled={!rows.length} onClick={next}>Preview &amp; copy <Icon name="arrow"/></button>
    </div>
    {manual&&<p role="status" className="notice">Automatic suggestions are unavailable. Your text is safe here. Add decisions and link quotes manually.</p>}
    <div className="reviewColumns">
      <aside ref={aside}>
        <section className="paper panel original">
          <h2><Icon name="file"/>Original request</h2>
          <blockquote className={selected?.status}><Highlight source={sources[0]} selected={selected}/></blockquote>
          {sources.slice(1).map((source,i)=><div key={source.id} className="reply">
            <div className="rowHead"><strong>Client reply {i+1}</strong>
              <button className="textBtn danger" onClick={()=>open({type:'withdraw',source})}>Withdraw</button></div>
            <blockquote className={selected?.status}><Highlight source={source} selected={selected}/></blockquote>
          </div>)}
          <button className="textBtn accent" onClick={()=>{setReply('');open({type:'reply'})}}><Icon name="plus" size={16}/>Add client reply</button>
          {notice&&<p className="subtle" role="status">{notice}</p>}
        </section>
        <section className="paper panel summary">
          <h2><Icon name="list"/>Deliverables checklist</h2>
          {checklist.length?<ul>{checklist.map(r=><li key={r.id}><Icon name="check" size={16}/>{r.value}</li>)}</ul>:
            <p>Approve a confirmed deliverable to include it here.</p>}
          <hr/>
          <h2><Icon name="chat"/>Client questions</h2>
          {questions.length?<ol>{questions.map(r=><li key={r.id}><button className="asLink" onClick={()=>edit(r)}>{r.question}</button></li>)}</ol>
            :<p>No open questions.</p>}
          {!!questions.length&&<p className="subtle">Up to three, in priority order. Select one to edit it.</p>}
        </section>
        <label className="checkLine device"><input type="checkbox" checked={project.privacy.device==='shared'}
          onChange={e=>{const shared=e.target.checked;project.setPrivacy({mode:'Confidential',device:shared?'shared':'personal'});setShared(shared);refresh()}}/>
          Shared device</label>
      </aside>
      <div className="groups">
        <div className="rowHead draftTitle"><h2>Draft decisions</h2>
          <button className="textBtn accent" onClick={()=>edit(undefined)}><Icon name="plus" size={16}/>Add decision</button></div>
        {!rows.length&&<div className="paper panel">Add your first decision and link a phrase from the original.</div>}
        {states.map(s=>{
          const group=rows.filter(r=>r.status===s)
          return <section className={'paper group '+s} key={s}>
            <div className="groupHead">
              <div className="rowHead"><h2><span className="dot"/>{s} <span className="count">{group.length}</span></h2>
                {s==='Confirmed'&&pending.length>1&&<button className="textBtn accent" onClick={()=>open({type:'batch'})}>Review all ({pending.length})</button>}
              </div>
              <p>{group.length?details[s]:'No items in this section.'}</p>
            </div>
            {group.map(row=><Item key={row.id} {...{row,project,refresh,selected}} edit={()=>edit(row)}
              focus={(link,status)=>select({...link,status})}/>)}
          </section>
        })}
        <div className="endActions"><button className="primary" disabled={!rows.length} onClick={next}>Preview &amp; copy <Icon name="arrow"/></button></div>
      </div>
    </div>
    {dialog?.type==='batch'&&<Dialog title="Review confirmed items" close={close}>
      <p>Check each statement against the quoted words. If one is wrong, go back to edit or approve items individually.</p>
      <div className="batch">{pending.map(r=><div key={r.id}>
        <strong>{r.label}</strong><p>{r.value}</p>{r.evidence.map((e,i)=><blockquote key={i}>“{e.quote}”</blockquote>)}
      </div>)}</div>
      <div className="actions"><button className="secondary" onClick={close}>Go back</button>
        <button className="primary" onClick={approveVisible}>Approve {pending.length} items</button></div>
    </Dialog>}
    {dialog?.type==='edit'&&<FieldEditor row={dialog.row} project={project} close={close} onSave={changed}
      onDelete={()=>open({type:'remove',row:dialog.row})}/>}
    {dialog?.type==='remove'&&<Dialog title="Remove this decision?" close={close}>
      <p>“{dialog.row.label}” and any fields that depend on it will leave the draft and checklist.</p>
      <div className="actions"><button className="secondary" onClick={close}>Cancel</button>
        <button className="primary" onClick={()=>{project.cancel(dialog.row.id);changed()}}>Remove decision</button></div>
    </Dialog>}
    {dialog?.type==='reply'&&<Dialog title="Add a client reply" close={close}>
      <p>Paste the client’s exact words. Then edit the relevant decision and link the reply as evidence.</p>
      <textarea className="manualText" value={reply} aria-label="Client reply" onChange={e=>setReply(e.target.value)}/>
      {reply.length>6000&&<p role="alert" className="notice">Use up to 6,000 characters.</p>}
      <div className="actions"><button className="secondary" onClick={close}>Cancel</button>
        <button className="primary" disabled={!reply.trim()||reply.length>6000} onClick={()=>{
          project.addReply(reply);setReply('');changed()
          notify('Edit a decision, choose Confirmed or Unclear, then select the reply under Source evidence.')
        }}>Add reply</button></div>
    </Dialog>}
    {dialog?.type==='withdraw'&&<Dialog title="Withdraw this reply?" close={close}>
      <p>Any decision supported only by this reply will reopen. Decisions with independent evidence stay in the brief.</p>
      <div className="actions"><button className="secondary" onClick={close}>Cancel</button>
        <button className="primary" onClick={()=>{project.withdrawReply(dialog.source.id);notify('Reply withdrawn. Check the affected decisions.');changed()}}>Withdraw reply</button></div>
    </Dialog>}
  </main>
}
