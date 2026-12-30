import React, {useState, useRef, useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {samples,BriefProject,defaults} from '../index.js'
import {createReview,copyReviewed} from '../workflow.js'
import {PrivacyButton,PrivacyPanel,RiskNote} from './privacy.jsx'
import {Icon,Help,Dialog} from './components.jsx'
import {Review} from './review.jsx'
import {model,simulated} from './gemini.jsx'

function Header({stage,help}){
  return <header><div className="nav">
    <div className="brand"><img src="./mark.svg" alt="" width="35" height="35"/>BriefReady</div>
    <ol className="progress" aria-label="Brief progress">
      {['Request','Review','Preview'].map((label,i)=>
        <li key={label} aria-current={i===stage?'step':undefined} className={i<stage?'done':''}>
          <span>{i<stage?<Icon name="check" size={15}/>:i+1}</span>{label}
        </li>)}
    </ol>
    <button className="textBtn help" onClick={help}><Icon name="help"/>How it works</button>
  </div></header>
}

const examples=[['Website','web'],['Weekly report','report'],['Print design','pen']]
function Request({initial,create,back,settings,change,reopen,clear}){
  const [privacy,openPrivacy]=useState(false)
  const [manual,setManual]=useState(false)
  const [text,setText]=useState(initial)
  const [message,notify]=useState('')
  const [pending,setPending]=useState('')
  const input=useRef(null)
  const count=text.length
  function enter(next) {
    setText(next)
    notify('')
    setPending('')
    input.current.focus()
  }
  function propose(next){
    if(text.trim() && text!==next && !Object.values(samples).includes(text)) setPending(next)
    else enter(next)
  }
  async function paste(){
    try {
      const next=await navigator.clipboard.readText()
      if(!next.trim()) throw Error()
      if(input.current) propose(next)
    } catch {
      notify('Paste directly in the box using Ctrl+V, ⌘V or your device’s Paste option.')
      input.current?.focus()
    }
  }
  function submit(e){
    e.preventDefault()
    if(!text.trim()||count>6000) {
      notify(count>6000?'Shorten the request to 6,000 characters or fewer.':'Paste a request or choose an example first.')
      input.current.focus()
      return
    }
    create(text,manual)
  }
  return <main className="home">
    <div className="hero">
      <div><h1>Turn client requests<br/>into <em>clear briefs.</em></h1>
        <p>See what’s confirmed, what’s unclear and what to ask next.</p>
      </div>
      <img src="./illustration.svg" className="heroArt" alt="" width="410" height="228"/>
    </div>
    <form className="request paper" onSubmit={submit}>
      <div className="requestTitle">
        <label htmlFor="request"><Icon name="file" size={21}/>Client request</label>
        <button type="button" className="paste" onClick={paste}><Icon name="paste" size={16}/>Paste</button>
      </div>
      <textarea id="request" ref={input} spellCheck={false} autoComplete="off" value={text}
        placeholder="Paste your client’s email, message or project notes here…"
        onChange={e=>{setText(e.target.value);notify('')}} aria-describedby="feedback count"
        aria-invalid={count>6000||!!message&&!text.trim()}
        onKeyDown={e=>{if(e.key==='Enter' && (e.ctrlKey || e.metaKey))submit(e)}}/>
      <div className="underInput">
        <span id="feedback" role="status">{message}</span>
        {count>0 && <button type="button" className="textBtn small" onClick={()=>enter('')}>Clear</button>}
        <span id="count" className={count>6000?'danger':''}>{count.toLocaleString('en-US')} / 6,000</span>
      </div>
      {text&&count<=6000&&<RiskNote text={text}/>}
      <div className="requestActions">
        <div className="examples"><span>Try an example</span>
          {examples.map(([key,icon])=><button type="button" key={key} className="pill"
            aria-pressed={text===samples[key]} onClick={()=>propose(samples[key])}><Icon name={icon} size={16}/>{key}</button>)}
        </div>
        <button className="primary create" type="submit">Create brief <Icon name="arrow" size={21}/></button>
      </div>
    </form>
    <div className="private">
      <PrivacyButton settings={settings} onClick={()=>openPrivacy(true)}/>
      <span>{manual?'Manual review':settings.device==='shared'?'Clear this tab when finished.':
        model?'Local by default. Optional Gemini review after you create a brief.':'Your request stays in this tab by default.'}</span>
    </div>
    {privacy&&<PrivacyPanel {...{settings,change,reopen,manual,setManual}} canOpen={!back&&!text}
      clear={back?()=>{openPrivacy(false);clear()}:null} close={()=>openPrivacy(false)}/>}

    {back && <button className="textBtn backReview" onClick={back}><Icon name="back"/>Return to existing brief</button>}
    {pending && <Dialog title="Replace this request?" close={()=>setPending('')}>
      <p>The current text will be replaced.</p><div className="actions">
        <button className="secondary" onClick={()=>setPending('')}>Cancel</button>
        <button className="primary" onClick={()=>enter(pending)}>Replace text</button>
      </div>
    </Dialog>}
  </main>
}

function Preview({project,preview,back,mask,clear}){
  const [approved,setApproved]=useState(false)
  const [checked,setChecked]=useState(false)
  const [result,setResult]=useState(null)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const manual=useRef(null)
  useEffect(()=>{if(result && !result.copied){manual.current?.focus(); manual.current?.select()}},[result])
  const text=preview.text
  function download(){
    try{
      const blob=new Blob([project.downloadText(preview.id)],{type:'text/plain;charset=utf-8'})
      const address=URL.createObjectURL(blob)
      const link=document.createElement('a')
      link.href=address
      link.download='briefready.txt'
      try{link.click()}finally{setTimeout(()=>URL.revokeObjectURL(address),1000)}
    }catch{setError('Download unavailable. Return to review and check the preview.')}
  }
  const held=project.rows.filter(r=>r.status==='Confirmed'&&!r.ready).length
  const parts=[['brief','Project brief','file'],['checklist','Deliverables checklist','list'],['questions','Client questions','chat']]
  function approve(){
    try{project.approvePreview(preview.id,checked);setApproved(true)}
    catch{setError('Review the flagged text or return to your brief for a fresh preview.')}
  }
  async function copy(key,title){
    setBusy(true)
    try{setResult({...await copyReviewed(project,preview.id,key,navigator.clipboard),key,title})}
    catch{setError('Return to review and open a new preview.')}
    finally{setBusy(false)}
  }
  return <main className="workspace preview">
    <div className="rowHead">
      <button className="textBtn back" onClick={back}><Icon name="back"/>Back to review</button>
      <button className="textBtn danger" onClick={clear}>Clear session</button>
    </div>
    <div className="workspaceTitle"><div><h1>Client <em>preview</em></h1>
      <p>Only the text below is shared when you copy a section.</p></div>
    </div>
    <div className="previewColumns">
      <div className="paper previewText">
        {parts.map(([key,title,icon])=><section key={key}>
          <div className="rowHead">
            <h2><Icon name={icon} size={20}/>{title}</h2>
            <button className="secondary copy" aria-label={'Copy '+title.toLowerCase()} disabled={!approved||!text[key]||busy}
              onClick={()=>copy(key,title)}><Icon name={result?.key===key&&result.copied?'check':'copy'} size={16}/>
              {result?.key===key && result.copied?'Copied':'Copy'}</button>
          </div>
          {text[key]?<pre>{text[key]}</pre>:<p className="muted">{key==='checklist'?'Approve a confirmed deliverable to add it here.':'No open questions.'}</p>}
        </section>)}
      </div>
      <aside className="sticky">
        <section className="paper panel release">
          <h2><Icon name="shield"/>{approved?'Ready to copy':'Check before copying'}</h2>
          {held>0 && <p className="notice">{held} confirmed {held===1?'item needs':'items need'} approval. Until then, the brief says “To be confirmed”.</p>}
          {preview.screened.length>0&&<div className="shareRisk">
            <p className="notice">{preview.masked?'Masked in this copy':'Detected'} · {preview.screened.join(', ')}.
              {preview.blocked&&' Mask this text or edit the draft before approving.'}</p>
            {!preview.masked&&<button className="secondary" onClick={mask}>Mask sensitive text</button>}
          </div>}
          {!approved?<><p>Review the wording and check that private details are left out.</p>
            {preview.sensitive&&!preview.blocked&&<label className="notice checkLine">
              <input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/>
              I checked the possible contact details, links or sensitive text in this preview.
            </label>}
            <button className="primary" disabled={preview.blocked||(preview.sensitive&&!checked)} onClick={approve}><Icon name="check"/>Approve preview</button></>
            :<p>Choose Copy beside the section you need. Editing the draft requires a fresh approval.</p>}
          {approved&&project.privacy.canDownload&&<button className="secondary download" onClick={download}>Download reviewed text</button>}
          {project.privacy.device==='shared'&&<p className="notice">This is a shared device. Copied text may remain on the clipboard.</p>}
          <div role="status">{error||(result?.copied?result.title+' copied.':'')}</div>
        </section>
      </aside>
    </div>
    {result && !result.copied && <Dialog title={'Copy '+result.title.toLowerCase()} close={()=>setResult(null)}>
      <p>Clipboard access is unavailable. Select the text and press Ctrl+C, ⌘C or use Copy on your device.</p>
      <textarea readOnly ref={manual} aria-label="Reviewed text to copy" className="manualText" value={result.text} onFocus={e=>e.target.select()}/>
      <div className="actions"><button className="primary" onClick={()=>setResult(null)}>Done</button></div>
    </Dialog>}
  </main>
}

function App(){
  const [session,setSession]=useState(null)
  const [preview,setPreview]=useState(null)
  const [stage,setStage]=useState(0)
  const [modal,setModal]=useState(null)
  const [settings,setSettings]=useState(defaults)
  const shared=settings.device==='shared'
  function change(next){
    if(session)session.project.setPrivacy(next)
    setSettings(next);setPreview(null)
  }
  function reopen(project){
    const {mode,device}=project.privacy
    setSettings({mode,device})
    setSession({project,restored:true});setStage(1)
  }
  const clear=()=>setModal({type:'clear'})
  function makeSession(text,manual){
    if(manual)return {project:new BriefProject(text,settings),manual:'chosen'}
    const next=createReview(text,shared)
    next.project.setPrivacy(settings)
    return next
  }
  const original=session?.project.sources[0].text??''
  useEffect(()=>{
    window.scrollTo(0,0)
    const title=document.querySelector('main h1')
    title.tabIndex=-1
    if (stage>0) title.focus({preventScroll:true})
  },[stage])
  function start(text,manual){
    if(session && text===original&&!manual){setStage(1);return}
    if(session){setModal({type:'replace',text,manual});return}
    setSession(makeSession(text,manual))
    setStage(1)
  }
  function reset(){
    const next=modal.text?makeSession(modal.text,modal.manual):null
    session.project.close()
    if(!next)setSettings(shared?{mode:'Confidential',device:'shared'}:defaults)
    setPreview(null)
    setSession(next)
    setStage(next?1:0)
    setModal(null)
  }
  return <>
    {simulated&&<div className="simulationNote">Local test only · Simulated Gemini replies · No Google connection</div>}
    <Header stage={stage} help={()=>setModal({type:'help'})}/>
    {stage===0&&<Request {...{settings,change,reopen,clear}} initial={original} create={start} back={session?()=>setStage(1):null}/>}
    {stage===1&&<Review {...session} back={()=>setStage(0)} newProject={()=>setModal({type:'clear'})}
      changePrivacy={change} next={()=>{setPreview(session.project.preparePreview());setStage(2)}}/>}
    {stage===2&&<Preview key={preview.id} clear={clear} mask={()=>setPreview(session.project.preparePreview(true))} project={session.project} preview={preview} back={()=>{setPreview(null);setStage(1)}}/>}
    {modal?.type==='help'&&<Help close={()=>setModal(null)}/>}
    {(modal?.type==='clear'||modal?.type==='replace')&&<Dialog title={modal.text?'Rebuild your brief?':'Start a new request?'} close={()=>setModal(null)}>
      <p>This clears the brief, edits, replies, private notes and references from this tab. A saved draft, downloaded files and copied text may remain on the device.</p>
      <div className="actions"><button className="secondary" onClick={()=>setModal(null)}>Cancel</button>
        <button className="primary" onClick={reset}>{modal.text?'Rebuild brief':'Clear and start over'}</button></div>
    </Dialog>}
  </>
}
createRoot(document.getElementById('root')).render(<App/>)
