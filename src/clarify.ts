import type {Row} from './model.js'
import {requireThat,textAllowed} from './model.js'
import type {BriefProject} from './review.js'
import {questionKey,topQuestions} from './client.js'

// The two options describe possibilities. Only the editable question can enter the draft.
function scenario(label:string,score:number,situation:string,first:string,second:string,impact:string,question:string){
  return {label,score,situation,first,second,impact,question}
}

export function scenarioFor(row:Row){
  const {label,kind,status}=row
  const text=row.evidence.map(e=>e.quote).join(' ')
  const topic=(name:string)=>label===name
  const open=status!=='Confirmed'
  if(topic('Audience access')||label==='Access rules'||(/\b(?:access|permission|can view|may read|may see)\b/i.test(text)&&kind!=='exclusion'))
    return scenario('Audience access',100,'People in two different roles request the same information.',
      'Both groups see the same copy.','One group gets a limited view or a summary.',
      'A second version changes the work and who sees sensitive details.',
      /\bmanagers\b/i.test(text)&&/\bstaff\b/i.test(text)
        ?'If a staff member requests the report, what should they see compared with a manager?'
        :'If two roles request access, what should each be able to see or change?')
  if(topic('Scope boundary')||kind==='exclusion'||label==='Scope conflict')
    return scenario('Scope boundary',open?98:38,'Someone asks for an excluded item at handover.',
      'Leave it out of this delivery.','Quote it separately if the scope changes.',
      'An unpriced addition can change the cost and deadline.',
      label==='Scope conflict'?row.question:'If this item is requested later, should we decline it or quote it separately?')
  if(topic('Approval condition')||label==='Conditional request')
    return scenario('Approval condition',89,'Approval has not arrived by the deadline.',
      'Deliver the agreed work without this part.','Wait for approval before handing over.',
      'Waiting could delay the rest of the delivery.',
      'Who can approve this item, and what should happen if approval is late?')
  if(/reference|source to review/i.test(label))
    return scenario('Reference preference',65,'An example shows more than the request describes.',
      'Borrow only the appearance.','Reproduce selected behaviour too.',
      'Matching behaviour may add work outside the original brief.',
      'Which parts of the example should we keep, change or leave out?')
  if(topic('Delivery milestone')||kind==='date'||/deadline conflict|timing/i.test(label))
    return scenario('Delivery milestone',open?83:58,'The first draft is ready but the client still needs to review it.',
      'The first draft meets the deadline.','The final approved work is due then.',
      'The final version needs time for feedback and revisions.',
      'When do you need the first draft and when must the final version be ready?')
  if(topic('Handoff rule')||(kind==='owner'&&!/\b(?:approve|approval|review|sign off)\b/i.test(text)))
    return scenario('Handoff rule',open?81:66,'Source material is still missing when work must start.',
      'Work continues with placeholders.','The affected work waits for the material.',
      'A late handoff can shift the delivery date.',
      'Who will supply the source material, by when, and what should happen if it arrives late?')
  if(topic('Count and variants')||kind==='quantity'||/quantity conflict/i.test(label))
    return scenario('Count and variants',open?88:70,'The same item is needed in two sizes.',
      'Each size counts as a separate output.','Both sizes count as one design.',
      'Variants can change the number of files and the estimate.',
      'How many unique items and how many versions of each do you need?')
  if(/\bbudget\b/i.test(label+' '+text))
    return scenario('Budget boundary',92,'The work needs a third-party purchase.',
      'The stated amount includes expenses.','Expenses require separate approval.',
      'This determines who pays for additional costs.',
      'What is the spending limit, and which expenses must it cover?')
  if(topic('First release')||/platform|pages/i.test(label))
    return scenario('First release',90,'Some of the work cannot fit in the first release.',
      'Start with the essential user journey.','Include the full planned coverage at launch.',
      'The launch scope determines development and testing effort.',
      label==='Platform'?'Which platforms must work at launch, and which can wait?':'Which pages must go live first, and which can follow later?')
  if(topic('Length limit')||/short|duration/i.test(label))
    return scenario('Length limit',53,'The full content does not fit in the available space or time.',
      'Keep the detail in a longer version.','Shorten the content to a fixed limit.',
      'A limit gives the reviewer a measurable acceptance check.',
      'What length limit should we use, and which details must survive editing?')
  if(topic('Output formats')||/dimensions/i.test(label))
    return scenario('Output formats',75,'A design will be used on different surfaces.',
      'Deliver a single master file.','Prepare separate sizes and formats.',
      'Each additional format needs its own export and review.',
      'Which exact sizes and file formats must we deliver for each use?')
  if(open&&label.startsWith('Meaning of')){
    const term=label.match(/[“"]([^”"]+)[”"]/)?.[1]??''
    const wording=/^[a-z -]{1,35}$/i.test(term)?'“'+term+'”':'this description'
    if(/simple|easy|modern|clean|minimal|intuitive|user.friend/i.test(term))
      return scenario('Meaning of '+wording,56,'A simpler layout still takes the same number of steps.',
        'A clearer visual style is enough.','The task itself should take fewer steps.',
        'Changing the workflow can take more work than restyling a screen.',
        'When you say '+wording+', what should look different or be easier to do?')
    return scenario('Acceptance measure',62,'The work is complete but opinions differ about quality.',
      'Compare it with an agreed example.','Check it against a measurable target.',
      'A clear test can prevent repeat revisions.',
      'What example or measurable result would show that the work is '+wording+'?')
  }
  if(open&&kind==='deliverable')
    return scenario('Delivery scope',99,'The team is ready to hand over the work.',
      'A draft or prototype is enough.','A finished item ready for use is required.',
      'The level of completion affects the entire estimate.',
      'What should we hand over, in what format, and how finished should it be?')
  if(topic('Competing requests')||/\b(?:book(?:ing)?s?|reservations?|appointments?|slots?)\b/i.test(text))
    return scenario('Competing requests',96,'Two people request the same time slot.',
      'Hold it for the first person.','Collect both requests for someone to review.',
      'This changes availability, confirmation and how clashes are handled.',
      'If two people request the same slot, who gets it and what should the other person see?')
  if(topic('Payment failure')||/\b(?:payments?|checkout|refunds?|transactions?)\b/i.test(text))
    return scenario('Payment failure',95,'Someone pays but the confirmation never arrives.',
      'Keep the order pending for review.','Recheck the transaction before allowing a retry.',
      'A retry could create a duplicate order or charge.',
      'If a payment has no confirmation, what should the customer see before trying again?')
  if(topic('Repeat submissions')||/\b(?:contact form|register|registration|sign.?up|submissions?)\b/i.test(text))
    return scenario('Repeat submissions',87,'Someone submits the same details twice.',
      'Treat each submission as new.','Flag a possible duplicate for review.',
      'Duplicate handling affects records and notifications.',
      'What should happen when someone submits the same details twice?')
  if(topic('Incomplete inputs')||/\b(?:weekly|monthly|daily|recurring|reports?)\b/i.test(text))
    return scenario('Incomplete inputs',84,'The next report is due before all data arrives.',
      'Publish a partial report with gaps marked.','Wait until the missing data arrives.',
      'Waiting affects timing. Publishing early affects completeness.',
      'If some data is missing at the cutoff, what should we deliver and when?')
  if(topic('Sign-off authority')||kind==='acceptance'||/\b(?:approve|approval|review|sign off|revisions?|feedback)\b/i.test(text))
    return scenario('Sign-off authority',84,'Two reviewers give incompatible feedback.',
      'One named person makes the final decision.','The reviewers must agree before work resumes.',
      'Unclear ownership can block acceptance and delivery.',
      'When reviewers disagree, who has the final say and what counts as approval?')
  if(topic('Revision limit')||/\b(?:poster|logo|design|banner|article|video|brochure|edit|write|illustration|flyer)s?\b/i.test(text))
    return scenario('Revision limit',78,'The client asks for another change after approval.',
      'Allow a fixed number of revisions.','Treat post-approval changes as separate work.',
      'Open-ended revisions can extend the timeline and cost.',
      'How many revisions should we include, and what happens after approval?')
  return scenario('Acceptance rule',74,'The work is delivered and the client asks for a change.',
    'It corrects a missed requirement.','It adds work beyond the agreed brief.',
    'The distinction determines whether the extra work is included.',
    'What would count as complete, and which changes would need a separate estimate?')
}

export function priorityName(priority:number){
  return priority>=90?'Critical':priority>=75?'High':priority>=50?'Medium':'Low'
}

export function suggestedFocus(rows:Row[]){
  return rows.map(row=>{
    const plan=scenarioFor(row)
    const weight=row.status==='Confirmed'?plan.score:row.priority
    return {row,plan,weight}
  }).sort((a,b)=>b.weight-a.weight||Number(a.row.status==='Confirmed')-Number(b.row.status==='Confirmed'))
}

// A reviewer can improve an open question or create a separate missing decision.
// No private note, suggested answer or reference is accepted as evidence here.
export function saveQuestion(project:BriefProject,input:{question:string,priority:number},row?:Row){
  requireThat(input&&textAllowed(input.question,1000),'INVALID_FIELD')
  const question=input.question.trim(),priority=input.priority
  requireThat(Number.isInteger(priority)&&priority>=0&&priority<=100,'INVALID_FIELD')
  const rows=project.rows
  const current=row&&rows.find(r=>r.id===row.id)
  if(row)requireThat(current&&current.revision===row.revision,'STALE_REVIEW')
  const update=current&&current.status!=='Confirmed'
  const key=questionKey(question)
  requireThat(key&&!rows.some(r=>r.id!==(update?current.id:undefined)&&r.question&&questionKey(r.question)===key),'DUPLICATE_QUESTION')
  let id:string
  if(update){
    id=current.id
    project.edit(id,{question,priority})
  }else{
    id=project.add({kind:'scope',label:current?scenarioFor(current).label:'Reference preference',
      links:[],value:'',question,priority,parent:current?.kind==='deliverable'?current.id:current?.parent??null})
  }
  return {id,shortlisted:topQuestions(project.rows).some(r=>r.id===id)}
}
