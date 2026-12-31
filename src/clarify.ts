import {competingClaims,claimQuestion,intakeQuestion} from './intent.js'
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
  if(topic('Shoot date'))
    return scenario(label,row.priority,'Access to the location may be limited.',
      'Schedule one visit.','Arrange separate visits as locations become available.',
      'The shoot needs an access window that leaves time for editing before delivery.',row.question)
  if(topic('Group overlap'))
    return scenario(label,row.priority,'One person belongs to two groups.',
      'Count each person once with both needs.','Use two distinct groups if nobody overlaps.',
      'Adding both counts could double-count people or miss a combined need.',row.question)
  if(topic('Destination')||topic('Departure city'))
    return scenario(label,row.priority,'Two routes fit the trip length.',
      'Start with a single destination.','Plan several stops on an agreed route.',
      topic('Destination')?'The route determines travel time and cost.':'A different starting point changes transfers and the budget.',row.question)
  if(topic('Travel dates')||topic('Room allocation'))
    return scenario(label,row.priority,'The group needs rooms during a busy period.',
      'Keep the dates and adjust accommodation.','Check alternative dates before reserving.',
      topic('Travel dates')?'Availability depends on the travel dates.':'Sharing arrangements change room counts and the price per person.',row.question)
  if(topic('Service location')||topic('Service time'))
    return scenario(label,row.priority,'The food is ready but the venue cannot accept delivery.',
      'Arrange a collection window.','Agree on delivery and setup at the venue.',
      topic('Service time')?'Preparation and transport depend on serving time.':'The venue changes transport costs and setup time.',row.question)
  if(topic('Lesson length'))
    return scenario(label,row.priority,'A lesson takes longer than one session.',
      'Shorten it to the agreed length.','Keep the detail and review the running time.',
      'Lesson length changes how much content the team needs to produce.',row.question)
  if(topic('Image format')||topic('Delivery format'))
    return scenario(label,row.priority,'The final file is difficult to use in the intended system.',
      'Supply an editable source file.','Supply a finished export for the target device.',
      'The target format determines export settings and what the client can edit.',row.question)
  if(topic('Offline conflicts'))
    return scenario(label,row.priority,'Two devices reconnect with different entries for the same record.',
      'Use a client-approved rule to merge the entries.','Hold both entries for review.',
      'Counting both can change balances or create duplicate work.',row.question)
  if(topic('Paused alerts'))
    return scenario(label,row.priority,'A problem starts during a pause and continues after it ends.',
      'Notify as soon as the pause ends.','Restart the waiting period.',
      'A restart could delay a warning. Immediate alerts could include old events.',row.question)
  if(topic('Language coverage'))
    return scenario(label,row.priority,'The source and the intended audience use different languages.',
      'Keep each item in its original language.','Provide translations for specified audiences.',
      'Translation changes the people, time and checks needed.',row.question)
  if(topic('Approval owner'))
    return scenario(label,row.priority,'A team member agrees, but the final approver has not responded.',
      'Wait for the named approver.','Ask an authorised delegate to decide.',
      'Starting without the right approval may cause rework.',row.question)
  if(topic('Measurement conflict'))
    return scenario(label,row.priority,'The minimum and maximum limits leave no valid result.',
      'One value needs correction.','The limits apply under different conditions.',
      'There is no single test that can satisfy both limits.',row.question)
  if(topic('Deadline conflict'))
    return scenario(label,row.priority,'Two delivery dates are quoted for one output.',
      'One date replaces the other.','They describe separate milestones.',
      'The answer decides which date the team can commit to.',row.question)
  if(topic('Access rules')&&/\b(?:download|export|edit|delete|waive|approve|publish)\b/i.test(text))
    return scenario(label,row.priority,'A person outside the named group requests the same permission.',
      'Limit the action to the named group.','Allow a wider group to perform it.',
      'An incorrect permission may expose data or allow unauthorised changes.',row.question)
  if(topic('Update latency')||topic('Interrupted sequence')||topic('Alert routing'))
    return scenario(label,row.priority,'A reading arrives late or the stream stops.',
      'Wait for the next valid reading.','Indicate the interruption and notify someone.',
      'Delay and reset rules determine when an alert is triggered.',row.question)
  if(topic('Simultaneous requests')||topic('Hold overlap')||topic('Availability handoff'))
    return scenario(label,row.priority,'An item is held in one place while another person tries to reserve it.',
      'Keep the first hold until it expires.','Check availability again before confirming.',
      'Disagreeing availability can lead to double reservations.',row.question)
  if(topic('Duplicate matching')||topic('Changes during migration')||topic('Downtime target')||
    label==='Business rule'&&/\b(?:same .+twice|duplicate)\b/i.test(text))
    return scenario('Migration checks',96,'Two exports disagree about the same record.',
      'Resolve the difference using an agreed rule.','Set it aside for manual review.',
      'The wrong version can overwrite a valid change.',open?row.question:'How do we identify matching records and resolve a tie?')
  if(topic('Sample count')||topic('Fit criteria')||topic('Completion window')||topic('Sign-off responsibility'))
    return scenario('Sample approval',93,'The client asks for changes to a sample.',
      'Revise the same piece.','Supply another piece for approval.',
      'Extra samples or late approval can change the final quantity and schedule.',
      open?row.question:'What starts the completion window if the sample needs changes?')
  if(topic('Data handling')||topic('Access requirement')||topic('Restricted handoff')||topic('Public format'))
    return scenario('Data handling',95,'An output contains details that only some people may see.',
      'Release a reduced public version.','Restrict delivery to authorised recipients.',
      'Both content and recipient access need checking.',open?row.question:'How will we verify the public and restricted outputs before delivery?')
  if(topic('Release condition'))
    return scenario('Release condition',91,'The planned release arrives before sign-off.',
      'Wait for sign-off.','Ask for a revised publication date.',
      'A sign-off requirement can move the release date.','When is sign-off expected and how should we handle delays?')
  if(topic('Pending claims')||label==='Business rule'&&competingClaims.test(text))
    return scenario('Pending claims',94,'Two applicants are waiting for the same place.',
      'Hold both requests until the reviewer chooses.','Show a provisional place and keep the other applicant waiting.',
      'A provisional place can be mistaken for a confirmed assignment.',topic('Pending claims')?row.question:claimQuestion(text))
  if(topic('Editing limits'))
    return scenario('Editing limits',97,'The full recording still exceeds the time limit.',
      'Keep the full wording and ask to extend the limit.','Ask for approval before cutting spoken words.',
      'Removing speech can change the meaning of a quote.',row.question)
  if(topic('Request method')||kind==='feature'&&intakeQuestion(row.value))
    return scenario('Request method',95,'A customer is ready to submit a request.',
      'Use a preferred contact channel.','Collect required details in a form.',
      'A form may require validation and storage.',topic('Request method')?row.question:intakeQuestion(row.value))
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
  if(label==='Conditional request'&&/\b(?:maybe|optionally|perhaps|possibly)\b/i.test(text)&&!/\bapprov/i.test(text))
    return scenario('Optional work',85,'The first delivery is ready without this extra.',
      'Leave the extra for a later decision.','Include it now after confirming the change.',
      'Optional work affects scope and delivery time.',row.question)
  if(label==='Conditional request'&&!/\b(?:approv\w*|sign[ -]?off|authori[sz]\w*)\b/i.test(text))
    return scenario('Conditional scope',85,'The stated condition has not been met.',
      'Keep the work pending.','Ask for a revised decision.',
      'Treating a condition as agreed work may add an unintended commitment.',row.question)
  if(topic('Approval condition')||label==='Conditional request')
    return scenario('Approval condition',89,'Approval has not arrived by the deadline.',
      'Deliver the agreed work without this part.','Wait for approval before handing over.',
      'Waiting could delay the rest of the delivery.',
      label==='Conditional request'&&/^(?:Has|Have) /.test(row.question)?row.question:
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
