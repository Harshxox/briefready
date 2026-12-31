// Bounded English patterns for the local analyser. A match is a suggestion for review.
export const vague = /\b(modern|simple|simpler|short|clean|quickly|quick|soon|asap|fast|nice|easy|professional|affordable|responsive|user[- ]friendly|intuitive|beautiful|elegant|sleek|flexible|high[- ]quality|secure|scalable|urgent(?:ly)?|minimal(?:ist)?|engaging|attractive|better|premium|small(?!\s+(?:[a-z-]+\s+)?(?:bags?|boxes|bottles?|shirts?|packs?|labels?))|basic|lightweight|as soon as possible|a few|several|some|roughly|approximately|around|reasonable|high[- ]performance|visually appealing|seamless|eye[- ]catching|low[- ]cost)\b/gi
export const rush = /asap|soon|quickly|urgent/i
export const tentative = /\b(unless|if|possibly|pending|subject to|optional(?:ly)?|maybe|probably|perhaps|could|might|ideally|consider|would be nice|may want|may need|may add|later|depending|eventually|tbd|tbc|not sure|provided that|once approved|may include|may also|if needed|to be (?:confirmed|decided)|undecided|if possible|would like to explore)\b/i
export const exclusion = /\b(no|exclude[ds]?|excluding|omit(?:ted|ting|s)?|leave out|avoid|without|cannot|never|not|don['’]t|won['’]t|isn['’]t|can['’]t|shouldn['’]t|mustn['’]t|doesn['’]t|out of scope|not needed|not required|prohibited|forbidden|disabled)\b/i
export const handoff = /\b(?:we|i|(?:the )?client|(?:our|my) team|customer)(?:['’]ll| will| shall| can| must| agree to| plan to| are responsible for| is responsible for)?\s+(?:also\s+)?(?:confirm|supply|provide|courier|mail|dispatch|send|give|share|write|deliver|upload|prepare|submit|approve|review|handle|take care of|furnish)(?:s|es)?\b/i
export const assigned = /^(?:(?:(?:the|our|your|my)\s+)?[\p{L}'’-]+(?:\s+[\p{L}'’-]+){0,3}\s+(?:will|shall|must|is to|is responsible for|owns|has to)\s+(?:provide|supply|courier|mail|dispatch|send|deliver|approve|handle|write|review|create|share|prepare|submit|upload|sign off|design|develop|manage|produce|test|print)\b|(?:owner|responsible|assigned to|approver)\s*:)|\b(?:provided|supplied|written|approved|sent|reviewed|submitted|owned|handled) by (?:the )?(?:us|client|customer|[A-Z]\w+ team)\b/iu
export const requestPrefix = /^(?:(?:(?:we|i) (?:need|want|require|would like)(?: you to)?|you (?:must|will|shall|need to)|(?:we|i)['’]d like|need|want|please|kindly|we are looking for|looking for|can you|could you|please help us)\s+|(?:deliverables?|project|task)\s*:\s*)/i
export const action = /^(?:build|design|develop|prepare|write|produce|upload|make|create|submit|draw|edit|implement|deliver|organise|organize|translate|redesign|set up|plan|draft|print|film|record|send|supply|provide|launch|publish|integrate|generate|illustrate|photograph|animate|revise|proofread|compose|construct|assemble|shoot|cook|arrange|run|host|conduct|research|analyse|analyze|install|paint|format|update|migrate|rewrite|schedule|repair|renovate|remodel|remodelled|audit|transcribe|summarise|summarize|redraw|facilitate|ship)\b/i
export const feature = /^(?:display|show|list|include|allow|add|accept|enable|support|offer|provide access|let|integrate|it (?:must|should|needs? to) (?:have|include|support|allow|let))\b|\b(?:volunteers?|users?|customers?|visitors?|staff|admins?|managers?|members?|guests?|students?|employees?) (?:must|should|may|can|will|need to|are able to)\b/i
export const condition = /^(?:constraint|format|platform|language|limit|style|size|cost|price|budget|duration|scope)\s*[:=-]|\b(?:must|shall|requires?|includes?|allow|only|should|can|will|needs? to|limited to|budget|at most|at least|no more than|no less than|up to|exactly|under|below|within|maximum|minimum|max\.?|min\.?|less than|more than|compatible with|use|keep)\b/i
export const budget = /\b(?:budget|price cap|total cost|spend limit|cost limit|budget cap)\b|(?:₹|\$|€|£|INR\s*|USD\s*)\s*[\d,]+/i
export const metric = /\b(?:load|respond|finish|complete|handle|process|support|reach|display|render|open|score|pass|fit|run|achieve|export|allow|remain|weigh|start|take|work|play)\w*\b.{0,65}\b\d+(?:\.\d+)?\s*(?:ms|s|sec(?:onds?)?|minutes?|hours?|fps|users?|requests?|visitors?|points?|concurrent|people|mb|kb|words?)\b|\b\d+(?:\.\d+)?\s*%\s*(?:uptime|accuracy|availability|success|coverage)\b/i
export const acceptance = /^(?:acceptance (?:criteria|criterion|test)|success criteria|done when|accepted when|pass if|the work is complete when|ready when|we (?:will )?accept (?:it|this|the .{1,35}?) (?:when|if))\b|\b(?:passes? (?:all |the )?tests?|must pass|must open in)\b/i

const weekday='(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?'
const month='(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const day='(?:\\d{1,2})(?:st|nd|rd|th)?'
const year='(?:,?\\s+(?:19|20)\\d{2})?'
const dateValue='(?:\\d{4}[-/]\\d{1,2}[-/]\\d{1,2}|\\d{1,2}[-/]\\d{1,2}(?:[-/]\\d{2,4})?|'+day+'\\s+'+month+year+'|'+month+'\\s+'+day+year+'|(?:next |this |end of (?:the )?)?(?:'+weekday+'|'+month+'|week|month|quarter)|today|tomorrow|tonight|(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten) (?:business |working )?(?:days?|weeks?|months?|hours?))'
export const date = new RegExp('\\b(?:(?:due|deadline|due date|launch date|delivery date|target date)\\s*(?:is|:|=|on|by)?\\s*|(?:by|on|before|after|within|until|no later than|no earlier than)\\s+)(?:the )?'+dateValue+'\\b(?:\\s+(?:at|by)\\s+\\d{1,2}(?::\\d\\d)?(?:\\s?[ap]m)?(?:\\s+(?:ist|utc|gmt))?)?|\\b(?:today|tomorrow|tonight)\\b','i')
export const bareDate = new RegExp('^'+dateValue+'$','i')
export const dateSubject = /\b(?:due|deadline|deliver(?:y)?|launch|finish|publish|complete|release|go live|submit|send|handover|hand over|ready|final|need it|need this)\b/i
const writtenDay=new RegExp('\\b(?:('+day+')\\s+('+month+')|('+month+')\\s+('+day+'))(?:,?\\s+(\\d{4}))?\\b','i')
const months=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']
function invalidDay(y:number,m:number,d:number){
  // Use a leap year if none was supplied. Do not guess the client's year.
  return d<1||m<1||m>12||d>new Date(Date.UTC(y||2000,m,0)).getUTCDate()
}
export function uncertainDate(value:string) {
  const written=writtenDay.exec(value)
  if(written){
    const m=months.indexOf((written[2]??written[3]!).slice(0,3).toLowerCase())+1
    return invalidDay(Number(written[5]),m,parseInt(written[1]??written[4]!,10))
  }
  const iso=/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/.exec(value)
  if(iso)return invalidDay(Number(iso[1]),Number(iso[2]),Number(iso[3]))
  const numeric=/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2}|\d{4}))?\b/.exec(value)
  if(!numeric)return false
  const a=Number(numeric[1]),b=Number(numeric[2])
  return (a<=12&&b<=12&&a!==b)||invalidDay(Number(numeric[3]),Math.min(a,b),Math.max(a,b))
}

export const qty = /(?<!\d[.,])\b(?:\d{1,3}(?:,\d{3})+|\d{1,4}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|fifty|hundred)\s+(?!(?:(?:business|working) (?:days?|weeks?|hours?)|days?|hours?|minutes?|seconds?|weeks?|months?|years?|percent|per|of|to|or|and|more|times?|lakh|crore|dollars?|rupees?|am|pm)\b)((?:[ABC][0-9]{1,2}\s+)?(?:(?:size\s+(?:[2-9]?X{0,3}[SML]|medium|large|small|\d{1,3})|layout|online|pilot|edited|exterior|interior|additional|standalone|display|LED|table|entrance|carton|custom|separate|coffee|orchard|bag|collection|rare|seed|large-print|audio-described theatre|(?:\d+[- ]second\s+)?radio|linen|cotton|wool(?:len)?|silk|denim|leather|printed|ceramic|wooden|book|album|magazine|podcast|documentary|video|audio|business|web|landing|mobile|blog|product|social media|training|email|promotional|digital|printed|short-form|technical|maintenance|operations?|safety|instruction|user|reference|installation|repair|service|annual|monthly|weekly|attendance|incident|financial|sales|audit)\s+(?!(?:in|on|from|to|and|or|of|for|at|by|with|per|that|each|is|as)\b))?[\p{L}][\p{L}\p{N}-]*)(?![\p{L}\p{N}-])/iu
export const bounded = /\b(?:up to|at least|at most|no more than|no fewer than|no less than|not more than|between|minimum|maximum|over|under|less than|more than|approx(?:imately)?|around|roughly)\s*$/i
export function question(term:string) {
  if(rush.test(term)) return 'What is the required delivery date?'
  if(/short/i.test(term)) return 'How long should the finished work be?'
  if(/few|several|some|around|approximately|roughly/i.test(term))return 'What exact quantity or range should we plan for?'
  if(/modern|clean|simple|minimal|premium|beautiful|elegant|sleek|attractive/.test(term)) return 'What would “'+term+'” look like? Can you share an example and specify what to keep or avoid?'
  return 'What measurable result would count as “'+term+'”?'
}
