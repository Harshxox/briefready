import type {Finding} from './conflicts.js'
import {groupQuestion,travel} from './relationships.js'
import {migration} from './operations.js'

// Questions ask about objective gaps in the first request. The conditions use
// reviewed evidence types and exclude examples, private notes and model text.
export function decisionQuestions(rows:Finding[], tasks:Finding[]){
  const questions:{label:string,question:string,priority:number,task?:Finding}[]=[]
  function ask(label:string,question:string,priority:number,task?:Finding){
    questions.push({label,question,priority,...(task?{task}:{})})
  }
  const supported=rows.filter(r=>r.value&&!r.flagged&&r.kind!=='exclusion')
  const facts=supported.map(r=>r.value).join('\n')
  const has=(label:string)=>supported.some(r=>r.label===label)
  const one=tasks.length===1?tasks[0]:undefined
  // Raise a concrete decision only if the original request describes the risk
  // and leaves its handling open. Never infer a synchronisation policy.
  const same=/\b(?:same|duplicate)\s+([\p{L}-]{2,30})\b/iu.exec(facts)
  if(/\b(?:offline|disconnected|without (?:a )?(?:network|connection|internet))\b/i.test(facts)&&
    /\b(?:sync\w*|reconnect\w*|back online|connection returns|multiple devices)\b/i.test(facts)&&
    !/\b(?:ignore duplicates?|last write wins|first (?:write|record) wins|merge duplicates?|resolve conflicts?|keep (?:the )?(?:latest|earliest|newest)|flag duplicates?)\b/i.test(facts)){
    const object=same?.[1]?.toLowerCase()??'record'
    ask('Offline conflicts','When devices reconnect, how should we handle two offline entries for the same '+object+'?',98,one)
  }
  if(/\b(?:multilingual|multiple languages|several languages|bilingual)\b/i.test(facts)&&
    !/\blanguages?\s*[:=]\s*\p{L}|\b(?:in|from|into|support|include|using) \p{Lu}[\p{L}-]+ (?:and|to|or) \p{Lu}[\p{L}-]+/u.test(facts)&&
    (facts.match(/\b(?:english|french|spanish|hindi|kannada|german|tamil|arabic|japanese|mandarin|portuguese|bengali|urdu|telugu|malayalam|marathi)\b/gi)?.length??0)<2)
    ask('Language coverage','Which languages are required, and what needs to be translated?',94,one)
  if(/\b(?:written approval|written consent|sign[- ]off)\b/i.test(facts)&&
    !has('Completion window')&&!/\b(?:will approve|approver|signs off|will sign|approval (?:from|by|of)|approved by|sign[- ]off (?:from|by))\b/i.test(facts))
    ask('Approval owner','Who gives final approval, and when is their decision needed?',96,one)
  const trip=tasks.find(t=>travel.test(t.value))
  if(trip){
    if(!/\b(?:from|depart\w* (?:city|at|in)|pick[- ]?up (?:in|at)|starting (?:point|in))\b/i.test(facts))
      ask('Departure city','Which city will the group depart from?',98,trip)
    if(!/\b(?:trip|tour|travel|excursion|itinerary|vacation)\s+(?:to|in|around|through|across|for the city of)\s+[\p{L}]{2,}|\b(?:destination|visiting|visit|arrive in)\s+[\p{L}]{2,}/iu.test(facts))
      ask('Destination','Which destination or route should the itinerary cover?',99,trip)
    if(/\b(?:rooms?|hotels?|accommodation|lodging)\b/i.test(facts)&&!/\b(?:double|single|sharing|occupancy|twin|triple|per room|room split)\b/i.test(facts))
      ask('Room allocation','How many rooms do you need, and who can share?',95,trip)
    if(!/\b(?:dates?|departure|return|january|february|march|april|may|june|july|august|september|october|november|december)\b/i.test(facts))
      ask('Travel dates','What dates should we plan the trip for?',96,trip)
  }
  const meals=supported.find(r=>/\b(?:catering|lunch|dinner|buffet|meals?)\b/i.test(r.value)&&r.kind==='deliverable')
  if(meals){
    if(!/\b(?:venue|address|collection|pickup|pick-up|location|deliver to)\b/i.test(facts))
      ask('Service location','Where will the food be served or collected?',96,meals)
    if(!/\b(?:\d{1,2}(?::\d\d)?\s*(?:am|pm)|\d{1,2}:\d\d|noon|midnight)\b/i.test(facts))
      ask('Service time','What time should the food be ready to serve?',94,meals)
  }
  if(supported.filter(r=>r.label==='Group requirement').length>1&&!rows.some(r=>r.label==='Group overlap'))
    ask('Group overlap',groupQuestion(supported),99,meals??one)
  if(tasks.some(t=>/\b(?:photograph|photo shoot|photoshoot)\b/i.test(t.value))&&!/\b(?:jpeg|jpg|png|tiff|raw|resolution)\b/i.test(facts))
    ask('Image format','Which file format and resolution do you need for the edited photos?',78)
  const learning=tasks.find(t=>/\b(?:lessons?|course modules?|e-learning|online course)\b/i.test(t.value))
  if(learning&&!/\b(?:duration|minutes?|hours?|length)\b/i.test(facts))
    ask('Lesson length','How long should each lesson take to complete?',81,learning)
  const alert=supported.find(r=>/\b(?:alert|notify|page|warn)\b.{0,50}\b(?:after|above|below|threshold|consecutive)\b/i.test(r.value))
  if(alert){
    if(has('Notification pause')&&!/\b(?:resume|resend|catch up|discard|queue|restart|after maintenance|maintenance ends)\b/i.test(facts))
      ask('Paused alerts','If the trigger is still active when alerts resume, should we notify immediately or restart the check?',97,one)
    if(/\bconsecutive\b/i.test(alert.value)&&!/\b(?:reset|restart|breaks? the sequence)\b/i.test(facts))
      ask('Interrupted sequence','If a reading is missing, does the count of consecutive readings reset?',94,one)
    if(!/\b(?:via|by email|escalate|push notification|in-app|channel)\b/i.test(alert.value))
      ask('Alert routing','Where should the alert go, and who takes over if nobody responds?',93,one)
  }

  const sample=tasks.find(t=>/\b(?:sample|prototype|proof|trial unit)\b/i.test(t.value)&&
    !(/\bproof\b/i.test(t.value)&&/\b(?:artwork|labels?|print|graphic|graphics|illustrations?)\b/i.test(facts)))
  const batch=tasks.find(t=>t!==sample&&rows.some(r=>r.kind==='quantity'&&r.task===t))
  if(sample&&batch&&sample.label!=='Additional deliverable'&&!/\b(?:extra|additional|counts? (?:as|toward)|included in|part of the total)\b/i.test(facts)){
    const size=/\bsize [\w-]{1,10}\b/i.exec(sample.value)?.[0]
    ask('Sample count','Does the '+(size?size+' ':'')+'sample count towards the stated quantity, or is it an additional piece?',99,sample)
  }
  if(sample&&/\b(?:fit trial|sizes?|measurements?|fitting)\b/i.test(facts)&&!/\b(?:tolerances?|measurement chart|size chart)\b/i.test(facts))
    ask('Fit criteria','Which measurements and tolerances should the sample meet?',95,sample)
  if(has('Completion window')&&/\b(?:sign[- ]off|approval)\b/i.test(facts)&&!/\b(?:will approve|approver|signs off|will sign)\b/i.test(facts))
    ask('Sign-off responsibility','Who will sign off, and how should we handle a delayed decision?',92,sample)

  const publicTask=tasks.find(t=>/\bpublic\b/i.test(t.value))
  const restricted=tasks.find(t=>t!==publicTask&&/\b(?:restricted|internal|private|\w+-only)\b/i.test(t.value))
  if(publicTask&&restricted){
    if(!/\b(?:portal|secure link|encrypted|shared folder|secure transfer|via|sftp)\b/i.test(facts))
      ask('Restricted handoff','How should we deliver the restricted output and verify who may receive it?',98,restricted)
    if(!/\b(?:format|pdf|jpeg|svg|png|html|csv|json|print|web|interactive|geojson)\b/i.test(publicTask.value))
      ask('Public format','Which format should we use for the public version?',91,publicTask)
  }

  if(has('Hold duration')&&has('Release rule')&&!/\b(?:active holds?|existing holds?|held items?|held seats?)\b/i.test(facts))
    ask('Hold overlap','If a hold is still active at public release, does it stay in place until it expires?',97,one)
  if(has('Existing setup')&&/\b(?:reservation|booking|ticketing|inventory|availability)\b/i.test(facts)
    &&!/\b(?:integrat\w*|sync\w*|hand[- ]?off|connect\w*|standalone|independent)\b/i.test(facts))
    ask('Availability handoff','Should availability be shared with the existing system or handled separately?',96,one)

  const move=tasks.find(t=>migration.test(t.value))
  if(move){
    if(/\b(?:duplicate|same .{1,40} twice|dedup\w*)\b/i.test(facts)&&!/\b(?:unique key|unique id|match by|match on|identifier|tie.break)\b/i.test(facts))
      ask('Duplicate matching','Which fields identify duplicates, and what wins if the change times are equal?',99,move)
    if(/\b(?:exports?|extracts?|snapshot|backup|dump)\b/i.test(facts)&&!/\b(?:incremental|delta|final sync|freeze|changes after)\b/i.test(facts))
      ask('Changes during migration','How should changes made after the export be captured and verified before the switch?',94,move)
  }
  return questions
}

// Only combine narrow, decision-specific paraphrases. Never collapse deadlines
// for two different outputs merely because both questions contain "when".
export function questionTopic(text:string){
  if(/\b(?:guests?|people|meals?|attendees?)\b/i.test(text)&&/\b(?:both|overlap|more than one group)\b/i.test(text)&&/\b(?:how many|count|number)\b/i.test(text))return 'group overlap'
  if(/\b(?:departure city|depart from|starting city|city of departure)\b/i.test(text))return 'departure city'
  if(/\b(?:lesson|lessons)\b/i.test(text)&&/\b(?:length|duration|how long|minutes)\b/i.test(text))return 'lesson length'
  if(/\b(?:photo\w*|images?)\b/i.test(text)&&/\b(?:format|resolution)\b/i.test(text))return 'image format'
  if(/\b(?:offline|reconnect\w*|back online)\b/i.test(text)&&/\b(?:conflicts?|duplicate\w*|same|conflicting|collisions?)\b/i.test(text))return 'offline conflicts'
  if(/\b(?:languages?|language pairs?)\b/i.test(text)&&/\b(?:what|which)\b/i.test(text)&&!/\b(?:programming|coding|markup|scripting)\b/i.test(text))return 'languages'
  if(/\b(?:alerts?|alarm\w*)\b/i.test(text)&&/\b(?:resume\w*|after maintenance|maintenance ends)\b/i.test(text))return 'paused alerts'
  if(/\b(?:latency|delay in seconds|refresh (?:rate|interval))\b/i.test(text))return 'latency'
  if(/\b(?:downtime|service interruption|outage)\b/i.test(text))return 'downtime'
  if(/\b(?:deduplicat\w*|duplicate\w*|same (?:booking|record))\b/i.test(text)&&/\b(?:identify|fields?|identifiers?|key|match\w*)\b/i.test(text))return 'duplicate key'
  if(/\b(?:seat|slot|ticket|room|place)\s+is\s+(?:taken|claimed|booked|reserved)\s+while\b/i.test(text))return 'concurrency'
  if(/\brace condition\b/i.test(text)&&/\b(?:seat|slot|reservation|booking|ticket|stock|item)\b/i.test(text))return 'concurrency'
  if(/\b(?:simultaneously|at once|concurrent\w*|same time)\b/i.test(text)&&/\b(?:last|same|final)\b/i.test(text))return 'concurrency'
  if(/\b(?:sample|prototype)\b/i.test(text)&&/\b(?:extra|additional|count|included)\b/i.test(text))return 'sample count'
  if(/\b(?:public|published)\b/i.test(text)&&/\b(?:formats?|file type)\b/i.test(text))return 'public format'
  return ''
}
