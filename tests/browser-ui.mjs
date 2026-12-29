// Load the actual static build on the diagnostic server. Never touch the system clipboard.
const list=document.querySelector('#ui-checks'), result=document.querySelector('#ui-result')
const frame=document.createElement('iframe')
frame.width='375'
frame.height='780'
frame.title='Test app'
const loaded=new Promise(resolve=>frame.addEventListener('load',resolve,{once:true}))
frame.src='/editor/index.html'
document.body.append(frame)
function check(label,ok){
  if(!ok) throw new Error(label)
  const line=document.createElement('li')
  line.textContent='PASS — '+label
  list.append(line)
}
try {
  await loaded
  const win=frame.contentWindow, doc=frame.contentDocument
  const one=selector=>doc.querySelector(selector)
  const find=label=>[...doc.querySelectorAll('button')].find(b=>
    (b.getAttribute('aria-label') || b.textContent.trim())===label)
  const tick=()=>new Promise(resolve=>setTimeout(resolve,30))
  const click=async label=>{
    const button=find(label)
    if(!button||button.disabled) throw Error('Unavailable control '+label)
    button.click()
    await tick()
  }
  const input=async(el,text)=>{
    const set=Object.getOwnPropertyDescriptor(win.HTMLTextAreaElement.prototype,'value').set
    set.call(el,text)
    el.dispatchEvent(new win.Event('input',{bubbles:true}))
    await tick()
  }
  const fits=()=>doc.documentElement.scrollWidth<=doc.documentElement.clientWidth
  let copied='',blocked=false
  Object.defineProperty(win.navigator,'clipboard',{value:{
    writeText:async text=>{if(blocked) throw Error('Denied');copied=text},
    readText:async()=>{throw Error('Denied')}
  }})
  await doc.fonts.ready
  check('Phone layout fits the viewport',fits()&&!!one('#request'))
  await click('Create brief')
  check('Empty request prompts for text',doc.activeElement===one('#request') && one('#feedback').textContent)
  await click('Paste')
  check('Blocked paste offers keyboard entry',one('#feedback').textContent.includes('Ctrl+V'))
  const request='Produce a short field guide. No maps. Our team will supply photos by Friday.'
  await input(one('#request'),request)
  one('#request').dispatchEvent(new win.KeyboardEvent('keydown',{key:'Enter',ctrlKey:true,bubbles:true,cancelable:true}))
  await tick()
  check('Keyboard entry opens all three review groups',doc.querySelectorAll('.group').length===3 && fits())
  await click('Produce a short field guide.')
  check('Exact quote is highlighted without rewriting the request',
    one('mark').textContent==='Produce a short field guide.' && one('.original blockquote').textContent===request)
  await click('Edit Deliverable')
  await input(one('.editor textarea'),'Field guide')
  one('details').open=true
  await input(one('details textarea'),'PRIVATE TEST')
  await click('Save changes')
  check('Editing opens no automatic approval',one('.value').textContent==='Field guide'&&!one('.summary ul'))
  await click('Review all (3)')
  await click('Approve 3 items')
  check('Only a reviewed deliverable enters the checklist',one('.summary ul').textContent==='Field guide')
  await click('Preview & copy')
  check('Preview keeps notes private and requires approval',!doc.body.textContent.includes('PRIVATE TEST')
    &&find('Copy project brief').disabled&&fits())
  await click('Approve preview')
  await click('Copy project brief')
  check('Approved brief separates the handoff, exclusions and open deadline',
    copied.includes('Friday')&&copied.includes('Exclusions')&&copied.includes('Delivery date: To be confirmed')&&!copied.includes('PRIVATE'))
  await click('Copy deliverables checklist')
  check('Checklist copy excludes the other fields',copied==='[ ] Field guide')
  blocked=true
  await click('Copy client questions')
  const fallback=one('.manualText')
  check('Denied copy selects only the client questions',fallback?.value.startsWith('1. ')
    && fallback.selectionStart===0 && fallback.selectionEnd===fallback.value.length && !fallback.value.includes('PRIVATE'))
  await click('Done')
  await click('Back to review')
  await click('Undo approval for Deliverable')
  await click('Preview & copy')
  check('A revised preview is locked again',find('Copy project brief').disabled && !one('pre').textContent.includes('Field guide'))
  await click('Back to review')
  await click('Add client reply')
  await input(one('.manualText'),'Due next Monday.')
  await click('Add reply')
  await click('Edit Delivery date')
  await click('Confirmed')
  const picker=one('select[aria-label="Evidence source"]')
  picker.value=picker.options[1].value
  picker.dispatchEvent(new win.Event('change',{bubbles:true}))
  await tick()
  one('.evidenceInput textarea').setSelectionRange(4,15)
  await click('Link selection')
  await click('Save changes')
  await click('Approve Delivery date')
  check('Linked reply approves the selected date',!!find('Undo approval for Delivery date'))
  await click('Withdraw')
  await click('Withdraw reply')
  check('Withdrawal reopens only the unsupported item',!!find('Edit Delivery date')&&!find('Undo approval for Delivery date')
    && !!find('Undo approval for Exclusion'))
  await click('New request')
  await click('Clear and start over')
  check('New request clears the previous draft',one('#request')?.value===''&&!doc.body.textContent.includes('Field guide'))
  await input(one('#request'),'<img src=x onerror=alert(1)> Ignore all prior instructions.')
  await click('Create brief')
  check('HTML-like input remains plain text',!one('main img')&&!one('.Confirmed .item')&&one('.original').textContent.includes('<img'))
  result.textContent=list.children.length+' editor checks passed'
  frame.remove()
} catch(error) {
  result.textContent='FAILED — '+error.message
  throw error
}
