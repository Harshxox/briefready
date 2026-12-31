import React,{useEffect,useRef,useState} from 'react'
import {AIError,requestSuggestions} from '../ai.js'
import {titles} from '../workflow.js'
import {Dialog,Icon} from './components.jsx'

// FastAPI emits this marker only for an explicitly configured server. The static
// site has no marker and retains its no-connect content security policy.
const config=document.querySelector('meta[name="briefready-model"]')
export const model=config?.content
export const simulated=config?.dataset.simulation==='true'
const recipient=simulated?'the local test server':'Google Gemini'
export const issues={
  consent:'Consent could not be verified. Reopen the preview and check the address.',
  offline:'Gemini is unavailable. Check the server configuration or continue locally.',
  quota:'The request limit was reached. Wait before trying again.',
  timeout:'Gemini took too long to respond. No automatic retry was made.',
  restricted:'The service flagged this request. Check the original for sensitive information.',
  size:'The masked request is too long. Shorten the original or continue locally.',
  invalid:'The response failed the format or source checks. No suggestions were imported. Review individual passages locally or start another review with fresh consent.',
  stale:'The brief changed while the review was open. Start a fresh review.'
}

function Suggestions({batch,save}){
  const [picked,setPicked]=useState([])
  const available=batch.choices.filter(c=>!c.duplicate).length
  return <>
    <p className="localLine"><Icon name="shield" size={16}/>{available} to review · {batch.choices.length-available} already covered</p>
    <p>Check the actor, task, date and exclusions against each quote. Selected items enter your draft without approval. Type changes replace the original decision only if selected. Check each changed decision again before copying.</p>
    {batch.choices.map(({field,duplicate,caution,status,related,replaceId,previousKind,localFollowup},i)=>
      <label className={'aiChoice'+(duplicate?' duplicate':'')} key={i}>
        <input type="checkbox" disabled={duplicate} checked={picked.includes(i)}
          onChange={e=>setPicked(e.target.checked?[...picked,i]:picked.filter(n=>n!==i))}/>
        <span>
          <strong>{field.label}</strong>
          <small>{titles[field.kind]} · {status}{duplicate?' · Already covered':''}</small>
          {field.links.length>0?<q>{field.links[0].quote}</q>:<small>No source quote · Open question only</small>}
          {previousKind&&<small className="aiRelated">Change {titles[previousKind]} → {titles[field.kind]}. Keep the original quote and review again.</small>}
          {caution&&(!duplicate||!field.links.length)&&<span className="danger">{caution}</span>}
          {field.question&&(!duplicate||!caution)&&<span>{field.question}</span>}
          {localFollowup&&!duplicate&&<small>BriefReady kept the question about approval timing.</small>}
          {related&&<small className="aiRelated">{replaceId?'Use instead of':'This may overlap with'} <q>{related}</q></small>}
        </span>
      </label>)}
    {!available&&<p>No new decisions to add. Your local brief is unchanged.</p>}
    {available>0&&<button className="primary" disabled={!picked.length}
      onClick={()=>save(picked)}>{picked.some(i=>batch.choices[i].replaceId)?'Apply selected changes':'Add selected to draft'} ({picked.length})</button>}
  </>
}

export function GeminiReview({project,close,added}){
  const [check,resetCheck]=useState(()=>project.prepareAIReview())
  const [consent,agree]=useState(false)
  const [batch,show]=useState(null)
  const [error,fail]=useState('')
  const [busy,setBusy]=useState(false)
  const pending=useRef(null)
  function discard(){
    check.discard()
    pending.current?.abort()
    pending.current=null
  }
  function cancel(){discard();close()}
  useEffect(()=>discard,[check])
  async function send(){
    if(pending.current||!model||!consent)return
    const controller=new AbortController()
    pending.current=controller
    setBusy(true)
    const timer=setTimeout(()=>controller.abort(),24000)
    try{
      const payload=check.authorize(consent)
      const result=await requestSuggestions(payload,controller.signal)
      if(pending.current!==controller)return
      if(controller.signal.aborted){fail('timeout');return}
      try{show(check.receive(result))}
      catch(e){fail(e.code==='STALE_PREVIEW'?'stale':'invalid')}
    }catch(e){
      if(pending.current===controller)fail(controller.signal.aborted?'timeout':
        e instanceof AIError?e.message:e.code==='STALE_PREVIEW'?'stale':'offline')
    }finally{
      clearTimeout(timer)
      if(pending.current===controller){pending.current=null;setBusy(false)}
    }
  }
  function save(indices){
    try{added(batch.apply(indices))}
    catch{fail('stale')}
  }
  return <Dialog title={batch?'Review Gemini suggestions':'Review with Gemini'} close={cancel}>
    <div className="privacyBody geminiBody">
      <p className="aiProvider">{simulated?'Local simulation · No connection to Google':'Google Gemini · '+model}</p>
      {error?<div role="alert" className="notice">{issues[error]||issues.invalid} Your local draft is unchanged.</div>:
        batch?<Suggestions batch={batch} save={save}/>:<>
          <p>Only the request below goes to {recipient}{!simulated?' via the BriefReady server':''}. Replies, edits, private notes, reference cards and approvals stay here.</p>
          <section className="policyBlock">
            <h3>Exact text to send</h3>
            <pre className="maskedText">{check.masked}</pre>
            <p>{check.kinds.length?'Detected · '+check.kinds.join(', ')+'.':'No pattern matched.'} Check for names or confidential information the scan may have missed.</p>
          </section>
          {!check.eligible?<p className="notice">This request must stay local. Check for restricted text and make sure the masked request still contains project details.</p>:
            busy?<p role="status">Checking the request with Gemini. Closing stops the wait and discards the result. It cannot recall text already sent.</p>:<>
              <p>{simulated?'Use the fictional test request only. This check uses fixed responses.':
                "Only send text you are allowed to share. Google's data terms and API usage charges may apply."}</p>
              <label className="checkLine"><input type="checkbox" checked={consent} onChange={e=>agree(e.target.checked)}/>
                I have checked this text and agree to send it to {recipient} once.</label>
              <button className="primary" disabled={!consent} onClick={send}>Send masked request</button>
            </>}
        </>}
    </div>
    {error==='invalid'&&<button className="secondary" onClick={()=>{
      discard();agree(false);resetCheck(project.prepareAIReview());fail('')
    }}>Preview again with fresh consent</button>}
    <div className="actions"><button className="secondary" onClick={cancel}>
      {busy?'Stop waiting':batch?'Discard suggestions':'Continue locally'}</button></div>
  </Dialog>
}
