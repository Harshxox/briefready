import React, {useState, useRef, useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {samples,BriefProject,defaults} from '../index.js'
import {createReview,copyReviewed} from '../workflow.js'
import {PrivacyButton,PrivacyPanel,RiskNote} from './privacy.jsx'
import {Icon,Help,Dialog} from './components.jsx'
import {Review} from './review.jsx'
import {model,simulated} from './gemini.jsx'
import {OrbitHero} from '../components/ui/orbit-cards-hero.tsx'

function Header({stage,help,canScrollHome=false}){
  return <header><div className="nav">
    {canScrollHome?<a href="#home" className="topLink"><Icon name="arrow" size={15}/>Back to top</a>:
      <div className="brand">BriefReady<sup>°</sup></div>}
    <ol className="progress" aria-label="Brief progress">
      {['Request','Review','Preview'].map((label,i)=>
        <li key={label} aria-current={i===stage?'step':undefined} className={i<stage?'done':''}>
          <span>{i<stage?<Icon name="check" size={15}/>:i+1}</span>{label}
        </li>)}
    </ol>
    <button className="textBtn help" onClick={help}><Icon name="help"/>{stage?'How it works':'Editor help'}</button>
  </div></header>
}

const examples=[['Website','web'],['Weekly report','report'],['Print design','pen']]
function Request({initial,create,back,settings,change,reopen,clear,help}){
  const [privacy,openPrivacy]=useState(false)
  const [manual,setManual]=useState(false)
  const [text,setText]=useState(initial)
  const [message,notify]=useState('')
  const [pending,setPending]=useState('')
  const [showExamples,setShowExamples]=useState(false)
  const input=useRef(null)
  const builder=useRef(null)
  const count=text.length
  function openEditor(){
    input.current.focus({preventScroll:true})
    builder.current.scrollIntoView({block:'start'})
  }
  function chooseExample(key){
    setShowExamples(false)
    propose(samples[key])
    requestAnimationFrame(()=>{if(input.current&&!document.querySelector('dialog[open]'))openEditor()})
  }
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
  const Heading=back?'h1':'h2'
  return <main className="entryMain" id="home">
    {!back&&<OrbitHero onStart={openEditor} onHelp={help} onPrivacy={()=>openPrivacy(true)}
      onExamples={()=>setShowExamples(true)}
      onExample={()=>text.trim()||manual?chooseExample('Website'):create(samples.Website,false)}/>}
    <section className="builder" ref={builder} aria-label="Brief editor">
    <Header stage={0} help={help} canScrollHome={!back}/>
    <div className="home">
    <div className="entryTitle">
      <Heading>{back?'Edit your ':'Paste a '}<em>client request.</em></Heading>
      <p>Use a message, an email or your project notes. You can edit every detail before sharing.</p>
    </div>
    <form className="request paper" onSubmit={submit}>
      <div className="requestTitle">
        <label htmlFor="request"><Icon name="file" size={21}/>Client request</label>
        <button type="button" className="paste" onClick={paste}><Icon name="paste" size={16}/>Paste</button>
      </div>
      <textarea id="request" ref={input} spellCheck={false} autoComplete="off" value={text}
        aria-keyshortcuts="Control+Enter Meta+Enter"
        placeholder="Paste your client’s email, message or project notes here…"
        onChange={e=>{setText(e.target.value);notify('')}} aria-describedby="feedback count"
        aria-invalid={count>6000||!!message&&!text.trim()}
        onKeyDown={e=>{if(e.key==='Enter' && !e.nativeEvent.isComposing && (e.ctrlKey || e.metaKey))submit(e)}}/>
      <div className="underInput">
        <span id="feedback" role="status">{message||<span className="shortcut">Ctrl / ⌘ + Enter to create a brief</span>}</span>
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
    </div>
    </section>
    {showExamples&&<Dialog title="Choose an example" close={()=>setShowExamples(false)}>
      <p>Pick a request to load it into the editor. Change anything before creating a brief.</p>
      <div className="exampleList">{examples.map(([key,icon])=>
        <button type="button" key={key} onClick={()=>chooseExample(key)}>
          <Icon name={icon}/><span><strong>{key}</strong>{samples[key]}</span><Icon name="arrow"/>
        </button>)}</div>
    </Dialog>}
    {pending && <Dialog title="Replace this request?" close={()=>setPending('')}>
      <p>The current text will be replaced.</p><div className="actions">
        <button className="secondary" onClick={()=>setPending('')}>Cancel</button>
        <button className="primary" onClick={()=>{enter(pending);requestAnimationFrame(openEditor)}}>Replace text</button>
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
  const rows=project.rows
  const held=rows.filter(r=>r.status==='Confirmed'&&!r.reviewed).length
  const waitingForCount=rows.some(r=>r.kind==='deliverable'&&r.reviewed&&!r.ready)
  const hasWork=!!text.checklist
  const hasQuestions=!!text.questions
  const heading=preview.blocked?'Review needed':!hasWork?
    (approved?'Questions ready to copy':waitingForCount?'Check the quantity':'No approved deliverables'):
    !approved?'Check before copying':held?'Reviewed items ready':'Ready to copy'
  const parts=[
    ['brief','Project brief','file',hasWork?'Approved work, exclusions and pending decisions.':'Approve a task and its linked quantities to unlock the brief.'],
    ['checklist','Deliverables checklist','list',text.handoff?'Copy tasks only, or include approved dates, restrictions and checks.':'Approved tasks only.'],
    ['questions','Client questions','chat','Up to three questions. Your notes and priority reasons stay private.']
  ]
  if(!hasWork&&hasQuestions)parts.unshift(parts.pop())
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
      <p>Read the exact text your client will receive. Each section copies separately.</p></div>
    </div>
    <div className="previewColumns">
      <aside className="sticky">
        <section className="paper panel release">
          <h2 aria-live="polite"><Icon name="shield"/>{heading}</h2>
          {preview.conflicting&&<p className="notice" role="alert">{preview.problems.join(' ')} Go back to review and correct or reopen the flagged decisions before copying.</p>}
          {waitingForCount&&<p>Approve the linked quantity in Review to include the whole task.</p>}
          {!hasWork&&!waitingForCount&&<p>Approve a deliverable to copy or download the brief.{hasQuestions?' You can send questions first.':''}</p>}
          {held>0&&<p className="notice">{held} confirmed {held===1?'item needs':'items need'} approval. These stay pending.</p>}
          {project.coverage.issues.length>0&&<p className="notice">Check the flagged passages against the original request.</p>}
          {(!hasWork||waitingForCount)&&<button className="secondary recover" onClick={back}><Icon name="back" size={16}/>Review decisions</button>}
          {preview.screened.length>0&&<div className="shareRisk">
            <p className="notice">{preview.masked?'Masked in this copy':'Detected'} · {preview.screened.join(', ')}.
              {preview.blocked&&!preview.conflicting&&' Mask this text or edit the draft before approving.'}</p>
            {!preview.masked&&<button className="secondary" onClick={mask}>Mask sensitive text</button>}
          </div>}
          {(hasWork||hasQuestions)&&(!approved?<><p id="approvalReason">{hasWork?
            'You approved the work. Check the final wording and privacy before unlocking Copy.':
            'Check the questions for private details. Approval unlocks only the questions.'}</p>
            {preview.sensitive&&!preview.blocked&&<label className="notice checkLine">
              <input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/>
              I checked the possible contact details, links or sensitive text in this preview.
            </label>}
            <button className="primary" aria-describedby="approvalReason" disabled={preview.blocked||(preview.sensitive&&!checked)} onClick={approve}>
              <Icon name="check"/>{hasWork?'Approve preview':'Approve questions'}
            </button></>:<p>Choose Copy beside the text you need. Edits require a new approval.</p>)}
          {approved&&hasWork&&project.privacy.canDownload&&<button className="secondary download" onClick={download}>Download reviewed text</button>}
          {project.privacy.device==='shared'&&<p className="notice">This is a shared device. Copied text may remain on the clipboard.</p>}
          <div role="status">{error||(result?.copied?result.title+' copied.':'')}</div>
        </section>
      </aside>
      <div className="paper previewText">
        {parts.map(([key,title,icon,description])=><section key={key}>
          <div className="rowHead">
            <h2><Icon name={icon} size={20}/>{title}</h2>
            {key==='checklist'&&text.handoff?null:<button className="secondary copy" aria-label={'Copy '+title.toLowerCase()} aria-describedby={key+'-help'}
              disabled={!approved||!text[key]||busy||(!hasWork&&key!=='questions')}
              onClick={()=>copy(key,title)}><Icon name={result?.key===key&&result.copied?'check':'copy'} size={16}/>
              {result?.key===key && result.copied?'Copied':'Copy'}</button>}
          </div>
          <p id={key+'-help'} className="copyHint">{description}</p>
          {key==='brief'&&!hasWork?<details className="workNotes"><summary>View draft decisions</summary><pre>{text.brief}</pre></details>:
            text[key]?<pre>{text[key]}</pre>:<p className="muted">{key==='checklist'?'Approve a task and its linked quantities to add it here.':'No open questions.'}</p>}
          {key==='checklist'&&text.handoff&&<>
            <details className="handoff">
              <summary>Checklist with work instructions</summary>
              <pre>{text.handoff}</pre>
            </details>
            {preview.client.brief.some(item=>item.section==='Pending decisions')&&
              <p className="copyHint">Instructions include a reminder about pending decisions. Questions copy separately.</p>}
            <div className="checklistActions">
              <button className="secondary copy" aria-label="Copy deliverables checklist" aria-describedby="checklist-help"
                disabled={!approved||busy} onClick={()=>copy(key,title)}>
                <Icon name="copy" size={16}/>{result?.key===key&&result.copied?'Tasks copied':'Copy tasks only'}
              </button>
              <button className="secondary copy" aria-label="Copy with instructions" aria-describedby="checklist-help"
                disabled={!approved||busy} onClick={()=>copy('handoff','Checklist with work instructions')}>
                <Icon name="copy" size={16}/>{result?.key==='handoff'&&result.copied?'Copied with instructions':'Copy with instructions'}
              </button>
            </div>
          </>}
        </section>)}
      </div>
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
    {stage!==0&&<Header stage={stage} help={()=>setModal({type:'help'})}/>}
    {stage===0&&<Request {...{settings,change,reopen,clear}} help={()=>setModal({type:'help'})}
      initial={original} create={start} back={session?()=>setStage(1):null}/>}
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
