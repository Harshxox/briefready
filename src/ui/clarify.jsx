import React,{useState} from 'react'
import {Dialog,Icon} from './components.jsx'
import {compareAssumption} from '../compare.js'
import {priorityName,scenarioFor,suggestedFocus,saveQuestion} from '../clarify.js'
import {askForExamples,preferences,preferenceQuestion} from '../references.js'

export function Comparison({row,note}){
  const result=compareAssumption(row,note)
  if(!result)return null
  return <div className={'comparison '+result.status} role="status">
    <strong>{result.title}</strong> {result.reason}
  </div>
}

export function QuestionImpact({row}){
  const plan=scenarioFor(row)
  return <span className="impact"><b className={priorityName(row.priority)}>{priorityName(row.priority)}</b>
    <span>{plan.label}</span></span>
}

function Ask({project,row,suggestion,weight,onSaved,back}){
  const [question,setQuestion]=useState(suggestion)
  const [score,setScore]=useState(String(weight))
  const [error,showError]=useState('')
  const replace=row&&row.status!=='Confirmed'
  function save(e){
    e.preventDefault()
    try{
      const result=saveQuestion(project,{question,priority:Number(score)},row)
      onSaved(result.shortlisted?'Question saved in the client list.':'Question saved below the top three. Edit its priority to move it up.')
    }catch(e){
      showError(e.code==='DUPLICATE_QUESTION'?'That question is already in your draft. Edit the existing decision instead.':
        e.code==='STALE_REVIEW'?'The decision changed. Reopen it to try again.':'Check the question and priority.')
    }
  }
  return <form className="editor ask" onSubmit={save}>
    {replace&&row.question&&<p className="subtle"><strong>Current question</strong> {row.question}</p>}
    <label>Question for the client<textarea aria-label="Proposed question" rows={2} required maxLength={1000} value={question}
      onChange={e=>{setQuestion(e.target.value);showError('')}}/></label>
    <div className="askFooter">
      <label>Priority <input aria-label="Question priority" type="number" required min="0" max="100" value={score}
        onChange={e=>setScore(e.target.value)}/></label>
      <p className="subtle">{score&&<b>{priorityName(Number(score))} · </b>}The three highest scores appear in the preview.</p>
    </div>
    <p className="subtle">{replace?'Saving updates only this open question.':'This adds a missing decision. It makes no commitment.'}</p>
    {error&&<p className="notice" role="alert">{error}</p>}
    <div className="actions">
      <button type="button" className="secondary" onClick={back}>{row?'Done':'Back'}</button>
      <button type="submit" className="primary" disabled={!question.trim()||!score||!!(replace&&question.trim()===row.question&&Number(score)===row.priority)}>
        {replace?'Update question':'Add question'}</button>
    </div>
  </form>
}

function ScenarioDetail({project,row,plan,weight,refresh,close,onSaved}){
  const note=project.assumption(row.id)
  const changeNote=text=>{project.setAssumption(row.id,text);refresh()}
  return <>
    <div className="checkEvidence">
      <strong>Client evidence</strong>
      {row.evidence.length?row.evidence.map((e,i)=><blockquote key={i}>“{e.quote}”</blockquote>):<p>No supporting quote yet.</p>}
    </div>
    <div className="editor privateCheck">
      <label><Icon name="lock" size={15}/> Private assumption
        <textarea autoComplete="off" spellCheck={false} rows={2} maxLength={6000} value={note}
          placeholder="What do you expect the client means?" onChange={e=>changeNote(e.target.value)}/>
      </label>
      <div className="rowHead"><p className="subtle">Saved only in this tab. Kept out of client copy.</p>
        {note&&<button className="textBtn danger" onClick={()=>changeNote('')}>Clear note</button>}</div>
      <Comparison row={row} note={note}/>
    </div>
    <section className="scenario">
      <h3>{plan.situation}</h3>
      <p className="subtle">Two possible interpretations to check</p>
      <div className="options">
        <div><b>A</b><span>{plan.first}</span></div>
        <div><b>B</b><span>{plan.second}</span></div>
      </div>
      <p><strong>Why it matters</strong> {plan.impact}</p>
    </section>
    <Ask {...{project,row,weight,onSaved}} suggestion={plan.question} back={close}/>
  </>
}

export function Clarify({project,focus,refresh,close,onSaved}){
  const choices=suggestedFocus(project.rows)
  const [id,choose]=useState(focus?.id??choices[0].row.id)
  const current=choices.find(c=>c.row.id===id)
  return <Dialog title="Clarify scope" close={close}>
    <div className="editor toolSelect">
      <label>Compare a decision
        <select aria-label="Decision to explore" value={id} onChange={e=>choose(e.target.value)}>
          {choices.map(({row})=><option key={row.id} value={row.id}>
            {row.label} · {row.value||row.evidence[0]?.quote||row.question||row.status}
          </option>)}
        </select>
      </label>
    </div>
    <ScenarioDetail key={id} {...current} {...{project,refresh,close,onSaved}}/>
  </Dialog>
}

const blank={source:'',element:'',reason:'',preference:'Clarify'}
function ReferenceEditor({card,project,finish}){
  const [values,update]=useState(()=>card?{source:card.source,element:card.element,reason:card.reason,preference:card.preference}:blank)
  const [error,showError]=useState('')
  function change(key,value){update({...values,[key]:value});showError('')}
  function save(e){
    e.preventDefault()
    try{
      project.saveReference(values,card?.id)
      finish()
    } catch(e) {
      showError(e.code==='INVALID_SOURCE'?'Use a source name or a full HTTP or HTTPS address without sign-in details.':'Enter a source and one specific element.')
    }
  }
  return <form className="editor refEditor" onSubmit={save}>
    <p>Record one element at a time. Source details and preferences stay in this tab.</p>
    <label>Source name or link<input required autoComplete="off" maxLength={500} placeholder="Client sample, style guide or URL"
      value={values.source} onChange={e=>change('source',e.target.value)}/></label>
    <p className="subtle">Links stay as text. BriefReady never opens them.</p>
    <label>Specific element<input required maxLength={120} placeholder="e.g. Calendar layout" value={values.element}
      onChange={e=>change('element',e.target.value)}/></label>
    <fieldset><legend>Client preference</legend><div className="segmented">
      {preferences.map(pref=><button type="button" key={pref} className={'pref '+pref}
        aria-pressed={values.preference===pref} onClick={()=>change('preference',pref)}>{pref}</button>)}
    </div></fieldset>
    <label>Why it matters (optional)<textarea rows={2} maxLength={500} value={values.reason}
      placeholder="What should we learn from this example?" onChange={e=>change('reason',e.target.value)}/></label>
    {error&&<p role="alert" className="notice">{error}</p>}
    <div className="actions">
      <button type="button" className="secondary" onClick={finish}>Cancel</button>
      <button type="submit" className="primary" disabled={!values.source.trim()||!values.element.trim()}>Save reference</button>
    </div>
  </form>
}

export function References({project,close,refresh,onSaved}){
  const [view,setView]=useState('list')
  const [card,choose]=useState()
  const cards=project.references
  function go(next,card){choose(card);setView(next)}
  function finish(){refresh();go('list')}
  const titles={list:'Reference materials',edit:card?'Edit reference':'Add reference',remove:'Remove reference?',ask:'Ask about a reference'}
  return <Dialog key={view} title={titles[view]} close={close}>
    {view==='list'&&<>
      <p>Keep a record of what the client likes or wants to avoid. A reference never confirms work by itself.</p>
      <div className="refActions">
        <button className="secondary" onClick={()=>go('edit')}><Icon name="plus" size={16}/>Add reference</button>
        <button className="textBtn accent" onClick={()=>go('ask')}>Ask for examples</button>
      </div>
      {cards.length===0&&<div className="refEmpty"><Icon name="list" size={24}/><strong>No references yet</strong>
        <p>For example, a client might like a calendar layout but want to avoid its checkout process.</p></div>}
      {cards.map(c=><article className="refCard" key={c.id}>
        <div className="rowHead"><h3>{c.element}</h3><strong className={'pref '+c.preference}>{c.preference}</strong></div>
        <p className="refSource"><Icon name="file" size={15}/> {c.source}</p>
        {c.reason&&<p>{c.reason}</p>}
        <div className="rowHead"><button className="textBtn accent" onClick={()=>go('ask',c)}>Draft question</button>
          <div><button className="icon" aria-label={'Edit reference '+c.element} onClick={()=>go('edit',c)}><Icon name="edit" size={16}/></button>
          <button className="icon" aria-label={'Remove reference '+c.element} onClick={()=>go('remove',c)}><Icon name="trash" size={16}/></button></div>
        </div>
      </article>)}
      <p className="subtle">To confirm scope, add the client’s reply and link their exact words to a decision.</p>
      <div className="actions"><button className="secondary" onClick={close}>Done</button></div>
    </>}
    {view==='edit'&&<ReferenceEditor {...{card,project,finish}}/>}
    {view==='remove'&&<>
      <p>Remove “{card.element}” from your private references? Separately added questions stay in the draft.</p>
      <div className="actions"><button className="secondary" onClick={finish}>Cancel</button>
        <button className="primary" onClick={()=>{project.removeReference(card.id);finish()}}>Remove reference</button>
      </div>
    </>}
    {view==='ask'&&<>
      <p>Check the wording before adding it. Only this question can appear in client copy.</p>
      <Ask {...{project,onSaved}} suggestion={card?preferenceQuestion(card.element):askForExamples} weight={card?70:55} back={finish}/>
    </>}
  </Dialog>
}
