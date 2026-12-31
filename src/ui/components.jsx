import React, {useLayoutEffect,useRef} from 'react'

const lines={
  tree:'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4m-6 4v-4h12v4',
  compare:'M3 4h7v7H3zM14 13h7v7h-7zM7 14v3h4m-2-2 2 2-2 2M17 10V7h-4m2-2-2 2 2 2',
  book:'M4 3h14a2 2 0 0 1 2 2v16H6a3 3 0 0 1-3-3V5a2 2 0 0 1 1-2M3 18a3 3 0 0 1 3-3h14M9 3v8l3-2 3 2V3',
  arrow:'M4 12h15m-6-6 6 6-6 6',
  back:'M20 12H4m6-6-6 6 6 6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 2.8c-1 .6-1 1-1 2M12 17h.01',
  shield:'M12 2C9 4 6 5 3.5 5.5v5c0 6 3.5 9 8.5 11.5 5-2.5 8.5-5.5 8.5-11.5v-5C18 5 15 4 12 2Zm-4 10 3 3 5-6',
  file:'M14 2H6q-2 0-2 2v16q0 2 2 2h12q2 0 2-2V8ZM14 2v6h6M8 12h8M8 16h6',
  report:'M4 3v18h16V7l-4-4H4Zm4 14v-4m4 4V8m4 9v-6',
  paste:'M8 5H6q-2 0-2 2v13q0 2 2 2h12q2 0 2-2V7q0-2-2-2h-2M9 2h6q1 0 1 1v3q0 1-1 1H9Q8 7 8 6V3Q8 2 9 2ZM8 12h8M8 16h6',
  copy:'M9 8h10q2 0 2 2v10q0 2-2 2H9q-2 0-2-2V10q0-2 2-2ZM4 16H3q-1 0-1-1V4q0-2 2-2h10q2 0 2 2v1',
  web:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2c-6 6-6 14 0 20 6-6 6-14 0-20Z',
  pen:'m3 3 15 4 3 7-7 7-7-3Zm0 0 8 8m1-1a2 2 0 1 1 0 4 2 2 0 1 1 0-4ZM11 22l11-11',
  edit:'M4 15 16 3q1-1 2 0l3 3q1 1 0 2L9 20l-6 1ZM14 5l5 5',
  check:'m4 12 5 5L20 6',
  plus:'M5 12h14M12 5v14',
  close:'m6 6 12 12M6 18 18 6',
  lock:'M5 10h14q1 0 1 1v9q0 1-1 1H5q-1 0-1-1v-9q0-1 1-1ZM7 10V7a5 5 0 0 1 10 0v3m-5 4v3',
  quote:'M4 6h6v6l-4 6H3l3-6H4ZM15 6h6v6l-4 6h-3l3-6h-2Z',
  open:'M6 6a9 9 0 1 1-2 3M2 3v6h6',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 11v6m0-10h.01',
  chat:'M6 4h12q3 0 3 3v8q0 3-3 3h-8l-6 4v-5q-1-1-1-2V7q0-3 3-3Zm2 5h8m-8 4h6',
  list:'m3 6 2 2 3-4m3 3h10m-18 9 2 2 3-4m3 3h10',
  trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7'
}
export function Icon({name,size=18}){
  return <svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round"><path d={lines[name]}/></svg>
}

export function Dialog({title,close,children}){
  const ref=useRef(null)
  // Close while the dialog is still attached so native focus can return to its trigger.
  useLayoutEffect(()=>{
    const dialog=ref.current
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e=>{e.preventDefault();close()}}>
    <div className="dialogTitle"><h2 id="dialog-title">{title}</h2>
      <button className="icon" aria-label="Close dialog" onClick={close}><Icon name="close"/></button>
    </div>
    {children}
  </dialog>
}

export function Help({close}){
  return <Dialog title="How BriefReady works" close={close}>
    <div className="stepsText">
      <p><strong>1. Paste one request</strong>Try your own text or choose a sample. Local rules suggest a first draft, even without internet access.</p>
      <p><strong>2. Check the evidence</strong>Select a quote to see its exact source. Correct any mistakes with the pencil. Approve each supported item to include it. You can leave questions open.</p>
      <p><strong>3. Check assumptions</strong>Open Clarify scope to compare a private note with a quote, explore alternatives and draft a question. Use References to record preferences separately. Only the three highest-priority open questions reach the preview.</p>
      <p><strong>4. Track changes</strong>Add a client reply and choose Link decisions. Check the Decision map to see the sources for each item. Preview the effect of replacing a reply, withdrawing it or cancelling a deliverable.</p>
      <p><strong>5. Preview and copy</strong>Approve at least one deliverable to unlock the brief and checklist. You can send questions first. Check the final wording and privacy, then approve the preview. Edits require a fresh check.</p>
      <p><strong>Privacy settings</strong>Choose manual review or a trusted device for local storage. On an AI-enabled server, Internal and Public modes offer an optional Gemini review. Check the exact masked text before sending and verify all suggestions yourself.</p>
      <p className="notice">Refreshing or closing the page clears the current session. Saved drafts, downloads and clipboard content can remain on the device.</p>
      <div className="actions"><button className="primary" onClick={close}>Got it <Icon name="check"/></button></div>
    </div>
  </Dialog>
}
