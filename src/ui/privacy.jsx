import React,{useEffect,useState} from 'react'
import {Dialog,Icon} from './components.jsx'
import {policy} from '../privacy.js'
import {screen} from '../screen.js'
import {model} from './gemini.jsx'
import {localDraft} from '../vault.js'

export function RiskNote({text}){
  const {kinds,blocked}=screen(text)
  if(!kinds.length)return null
  return <p className="riskNote" role="status"><Icon name="shield" size={16}/>
    <span><b>Check this text</b> · {kinds.join(', ')}. {blocked?
      'Keep this local. Remove credentials or suspicious instructions before sharing.':
      'Review detected details before sharing.'}</span></p>
}

export function PrivacyButton({settings,onClick}){
  const shared=settings.device==='shared'
  return <button className="textBtn privacyButton" aria-label="Privacy settings" onClick={onClick} type="button">
    <Icon name="shield" size={17}/>{shared?'Shared device':settings.mode}<span>Privacy settings</span>
  </button>
}

function ConsentCheck({project,close}){
  const [check]=useState(()=>project.prepareAIReview())
  const [consent,setConsent]=useState(false)
  const [status,show]=useState('')
  useEffect(()=>check.discard,[check])
  return <Dialog title="Masked request preview" close={close}>
    <div className="privacyBody">
      <p>AI review sends only the masked request or individual reply you preview and consent to. Private notes, references and approvals stay out.</p>
      <section className="policyBlock">
        <h3>Proposed request text</h3>
        <pre className="maskedText">{check.masked}</pre>
        <p>{check.kinds.length?'Detected · '+check.kinds.join(', ')+'.':'No pattern matched.'} Check names and other personal details yourself.</p>
      </section>
      <p className="localLine"><Icon name="lock" size={16}/>Local check only. No AI service is connected.</p>
      {!check.eligible?<p className="notice">{check.blocked?
        'This text is restricted. Remove secrets, markup or instructions in the original request.':
        'This request is ineligible. Check privacy settings and the masked text.'}</p>:
        status?<p role="status" className="localLine">{status}</p>:<>
          <label className="checkLine"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>
            I reviewed this exact text and approve a one-time local consent check.</label>
          <button className="primary" disabled={!consent} onClick={()=>{
            try{check.authorize(consent);show('Consent check passed. Nothing was sent. A future request needs fresh approval.')}
            catch{show('The request changed. Close and review it again.')}
          }}>Check consent</button>
        </>}
    </div>
    <div className="actions"><button className="secondary" onClick={close}>Done</button></div>
  </Dialog>
}

const modes={Confidential:'No AI or saved drafts. You control copies and downloads.',Internal:'Remove secrets first. Review a masked copy before sharing.',
  Public:'Public requests still go through masking and consent.'}

export function PrivacyPanel({settings,change,project,manual,setManual,canOpen,reopen,clear,close,review}){
  const rules=policy(settings)
  const shared=rules.device==='shared'
  const [busy,setBusy]=useState(false)
  const [message,show]=useState('')
  const [check,openCheck]=useState(false)
  const [confirm,ask]=useState('')
  function update(next){
    show('');ask('');change(next)
  }
  async function work(action){
    setBusy(true);show('');ask('')
    try{
      const draft=await localDraft(action,settings,project)
      if(draft){reopen(draft);return}
      show(action==='save'?'Draft saved on this device.':action==='delete'?'Saved draft deleted.':'No valid draft found. Expired or invalid drafts are removed.')
    }catch{
      show(action==='save'?'Cannot save. Check for sensitive details or linked replies. Browser storage may also be unavailable.':
        'Browser storage is unavailable. You can continue in this tab.')
    }finally{setBusy(false)}
  }
  if(check)return <ConsentCheck project={project} close={()=>openCheck(false)}/>
  return <Dialog title="Privacy settings" close={()=>{if(!busy)close()}}>
    <div className="privacyBody">
      <p className="localLine"><Icon name="lock" size={17}/>{model&&!rules.localOnly?'Local by default · Gemini only with consent':'Local processing · No AI calls or analytics'}</p>
      <fieldset className="privacyFields" disabled={busy}>
        <label className="checkLine"><input type="checkbox" checked={shared} onChange={e=>
          update({device:e.target.checked?'shared':'personal',mode:'Confidential'})}/>Shared device</label>
        {shared?<p className="notice">Confidential mode is locked. Saving, reopening, downloads and AI are off. Copied text may remain on the clipboard.</p>:<>
          <label className="modeLabel">Request privacy
            <select value={rules.mode} onChange={e=>update({device:'personal',mode:e.target.value})}>
              {Object.keys(modes).map(mode=><option key={mode}>{mode}</option>)}
            </select>
          </label>
          <p>{modes[rules.mode]}</p>
        </>}
        {setManual&&<label className="checkLine"><input type="checkbox" checked={manual} onChange={e=>setManual(e.target.checked)}/>
          Start manually without local suggestions</label>}
        {rules.canRequestAIConsent&&(project?
          <button className="secondary" onClick={model?review:()=>openCheck(true)}>{model?'Review with Gemini':'Preview masked request'}</button>:
          <p>{model?'Create your local brief first, then choose Review with Gemini.':'After creating a brief, open Privacy settings to check the masked request.'}</p>)}
        {!rules.localOnly&&<label className="checkLine"><input type="checkbox" checked={rules.device==='trusted'}
          onChange={e=>update({...settings,device:e.target.checked?'trusted':'personal'})}/>
          I trust this device for local storage</label>}
      </fieldset>
      {rules.canOfferSave&&<section className="policyBlock">
        <h3>One saved draft · 7 days</h3>
        <p>Anyone using this browser profile can read it. Saving replaces the previous draft. It includes the original request and decisions. Private notes, references, replies and approvals are excluded.</p>
        <p>Drafts with linked replies or detected sensitive data cannot be saved. Expired drafts are rejected and removed on the next open attempt.</p>
        {confirm?<><p className="notice">{confirm==='save'?'Save this draft and replace any saved copy? Only save text you are allowed to store.':'Delete the saved copy from this browser?'}</p>
          <div className="safeActions"><button className="secondary" onClick={()=>ask('')}>Go back</button>
            <button className="primary" onClick={()=>work(confirm)}>{confirm==='save'?'Confirm save':'Confirm deletion'}</button></div></>:
          <div className="safeActions">
            {project&&<button disabled={busy} className="secondary" onClick={()=>ask('save')}>Save draft</button>}
            {canOpen&&<button disabled={busy} className="secondary" onClick={()=>work('open')}>Open saved draft</button>}
            <button disabled={busy} className="textBtn danger" onClick={()=>ask('delete')}>Delete saved draft</button>
          </div>}
        {!canOpen&&!project&&<p>Open a saved draft from a blank request in a new tab.</p>}
      </section>}
      {message&&<p role="status" className="notice">{message}</p>}
      <p>Local rules can miss sensitive details or misunderstand wording. Verify every source before approval. Clearing this tab leaves any saved copy, downloads and clipboard content on the device.</p>
    </div>
    <div className="actions">
      {clear&&<button className="textBtn danger" disabled={busy} onClick={clear}>Clear session</button>}
      <button className="primary" disabled={busy} onClick={close}>Done</button>
    </div>
  </Dialog>
}
