import React,{useEffect,useRef,useState} from 'react'
import {Dialog} from './components.jsx'
import {issues,model,simulated} from './gemini.jsx'
import {AIError,requestSuggestions} from '../ai.js'
import {kinds} from '../model.js'
import {titles} from '../workflow.js'

export function ReplyReview({project,source,close,manual,saved}){
  const [check]=useState(()=>project.prepareReplyReview(source.id))
  const [matches,setMatches]=useState(check.local)
  const [stage,setStage]=useState('local')
  const [consent,setConsent]=useState(false)
  const [error,setError]=useState('')
  const pending=useRef(null)
  useEffect(()=>()=>{pending.current?.abort()},[])
  function leave(action){
    pending.current?.abort()
    check.discard()
    action()
  }
  async function analyse(){
    if(pending.current)return
    const controller=pending.current=new AbortController()
    const timer=setTimeout(()=>{controller.abort();setError(issues.timeout);setStage('failed')},24000)
    try{
      setStage('waiting')
      const response=await requestSuggestions(check.authorize(consent),controller.signal)
      if(controller.signal.aborted)return
      setMatches(check.receive(response))
      setStage('done')
    }catch(e){
      if(!controller.signal.aborted){
        setError((e instanceof AIError&&issues[e.message]||issues.invalid)+' Local matches are still available.')
        setStage('failed')
      }
    }finally{clearTimeout(timer);pending.current=null}
  }
  const rows=project.rows
  const selected=matches.filter(m=>m.checked)
  const targets=selected.map(m=>m.target).filter(Boolean)
  const repeated=new Set(targets).size!==targets.length
  function change(i,fields){
    setMatches(matches.map((m,j)=>i===j?{...m,...fields}:m))
    if(stage==='local')setStage('edited')
  }
  function approve(){
    try{
      const mappings=selected.map(({target,kind,label,start,quote})=>target?
        {mode:'answer',fieldId:target,start,quote}:{mode:'create',kind,label,parent:null,start,quote})
      const plan=project.previewChange({type:'link',sourceId:source.id,mappings})
      plan.approveLinks()
      saved(selected.length+' approved from the reply. Check the updated brief before copying.')
    }catch{setError('Could not apply these links. Reopen the reply or choose Link manually.')}
  }
  const name=r=>r.label+' · '+(r.value||r.question)+(r.parent?' · '+rows.find(x=>x.id===r.parent)?.value:'')
  return <Dialog title="Review reply matches" close={()=>leave(close)}>
    <p>The reply is saved in this tab. Only selected changes will be approved. Check the wording and the decision it answers.</p>
    <blockquote className="replyOriginal">{source.text}</blockquote>
    {stage==='local'&&model&&check.eligible&&<button className="secondary" onClick={()=>setStage('consent')}>Analyse reply with Gemini</button>}
    {stage==='consent'||stage==='waiting'?<>
      <p>Only this masked reply goes to {simulated?'the local simulator':'Google Gemini via BriefReady'}. Matching to your brief happens on this device. Private notes stay here.</p>
      <pre className="replyOriginal">{check.masked}</pre>
      <label className="aiChoice"><input type="checkbox" checked={consent} disabled={stage==='waiting'}
        onChange={e=>setConsent(e.target.checked)}/>I have checked this reply and allow it to be sent once.</label>
      <div className="actions">{stage==='waiting'?<button className="secondary" onClick={()=>{
        pending.current?.abort();check.discard();setStage('failed')
      }}>Stop waiting</button>:<>
        <button className="secondary" onClick={()=>setStage('local')}>Keep local matches</button>
        <button className="primary" disabled={!consent} onClick={analyse}>Send masked reply</button></>}</div>
    </>:<>
      <p className="hint">{stage==='done'?'Gemini review complete. Check each source.':'Local matching · No reply is sent automatically.'} Unmatched sentences stay in the reply for manual linking.</p>
      {error&&<p className="notice" role="alert">{error}</p>}
      {!matches.length&&<p role="status">No clear match. Link a precise quote manually or ask the client to clarify.</p>}
      {matches.map((m,i)=>{
        const before=rows.find(r=>r.id===m.target)
        return <article className="matchRow" key={m.start}>
          <label><input type="checkbox" checked={m.checked} onChange={e=>change(i,{checked:e.target.checked})}/>
            <strong>{m.origin} · {before?'Update':'New'} {before?.label||m.label}</strong></label>
          {m.warning&&<p className="notice">{m.warning}</p>}
          {before&&<p>Before · {before.value||before.question}</p>}
          {before?.parent&&<p>For · {rows.find(r=>r.id===before.parent)?.value}</p>}
          <p>After · <q>{m.quote}</q></p>
          <label>Apply to<select value={m.target} onChange={e=>change(i,{target:e.target.value})}>
            <option value="">Create a new decision</option>
            {rows.map(r=><option key={r.id} value={r.id}>{name(r)}</option>)}
          </select></label>
          {before?.status==='Confirmed'&&<p className="notice">This replaces the current evidence for this decision.</p>}
          {!before&&<label>Type<select value={m.kind} onChange={e=>change(i,{kind:e.target.value,label:titles[e.target.value]})}>
            {kinds.map(k=><option key={k} value={k}>{titles[k]}</option>)}
          </select></label>}
        </article>
      })}
      {repeated&&<p role="alert">Choose only one answer for each decision.</p>}
      <div className="actions">
        <button className="secondary" onClick={()=>leave(close)}>Keep reply only</button>
        <button className="secondary" onClick={()=>leave(manual)}>Link manually</button>
        <button className="primary" disabled={!selected.length||repeated} onClick={approve}>Approve selected ({selected.length})</button>
      </div>
    </>}
  </Dialog>
}
