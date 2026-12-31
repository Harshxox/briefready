import {bareDate,date,qty} from './language.js'

// Compare explicit days without guessing the order of a numeric local date or
// converting it through a time zone. Preserve relative dates and clock times.
const months=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']
const month='(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const day='(\\d{1,2})(?:st|nd|rd|th)?'
const calendar=new RegExp('\\b(?:(\\d{4})[-/](\\d{1,2})[-/](\\d{1,2})|(?:'+day+'\\s+('+month+')|('+month+')\\s+'+day+')(?:,?\\s+(\\d{4}))?)\\b','gi')
function dayKey(m:RegExpMatchArray){
  return m[1]?[m[1],Number(m[2]),Number(m[3])].join('-'):
    [m[8]??'?',months.indexOf((m[5]??m[6]!).slice(0,3).toLowerCase())+1,Number(m[4]??m[7])].join('-')
}
export function days(s:string){return Array.from(s.matchAll(calendar),dayKey)}
export function deadlineKey(value:string){
  return value.toLowerCase().replace(calendar,(...parts)=>dayKey(parts))
    .replace(/[,\s.]+/g,' ').trim().replace(/^(?:(?:due date|due|delivery date|deadline|on|by|is)[: ]+)+/,'')
}
export function when(s:string){
  const value=date.exec(s)?.[0]??bareDate.exec(s.trim().replace(/[.!?]$/,''))?.[0]
  if(value)return deadlineKey(value)
  const found=days(s)
  return found.length===1?found[0]!:''
}
const numbers:Record<string,string>={one:'1',two:'2',three:'3',four:'4',five:'5',six:'6',seven:'7',eight:'8',nine:'9',ten:'10',
  eleven:'11',twelve:'12',fifteen:'15',twenty:'20',thirty:'30',fifty:'50',hundred:'100'}
export function countKey(count:string){return Object.hasOwn(numbers,count.toLowerCase())?numbers[count.toLowerCase()]!:count.toLowerCase().replace(/,/g,'')}
export function quantity(s:string){
  const m=qty.exec(s)
  if(!m)return
  const unit=m[1]!.toLowerCase()
  if(Object.hasOwn(units,unit)||Object.hasOwn(units,unit.replace(/s$/,'')))return
  const noun=unit.replace(/s$/,'')
  if(/^(?:kw|w|mw|kwh|gb|mb|kb|ms|sec|min|kg|cm|mm|jan\w*|feb\w*|mar(?:ch)?|apr\w*|may|jun\w*|jul\w*|aug\w*|sep\w*|oct\w*|nov\w*|dec\w*)$/.test(noun))return
  return {amount:countKey(m[0].split(/\s+/)[0]!),noun}
}

// A dimension must be unambiguous on both sides. A duration can describe a
// delay, not the threshold that triggers it. Do not compare those as counts.
const units:Record<string,[string,number]>={
  ms:['time',1],millisecond:['time',1],second:['time',1000],sec:['time',1000],minute:['time',60000],min:['time',60000],
  hour:['time',3600000],hr:['time',3600000],day:['days',1],week:['days',7],
  'working day':['business days',1],'business day':['business days',1],'calendar day':['days',1],
  w:['power',1],kw:['power',1000],watt:['power',1],kilowatt:['power',1000],
  g:['mass',1],kg:['mass',1000],gram:['mass',1],kilogram:['mass',1000]
}
const measures=/(?<![\d.,-])\b((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)\s*((?:(?:working|calendar|business) )?days?|weeks?|hours?|hrs?|minutes?|mins?|milliseconds?|ms|seconds?|secs?|kw|w|(?:kilo)?watts?|kg|g|(?:kilo)?grams?)\b/gi
function measurements(text:string){
  return Array.from(text.matchAll(measures),m=>{
    const unit=m[2]!.toLowerCase()
    const [dimension,multiplier]=units[unit==='ms'?unit:unit.replace(/s$/,'')]!
    const before=text.slice(Math.max(0,m.index-45),m.index).trimEnd().toLowerCase()
    const bound=/(?:\b(?:at most|up to|no more than|not more than|within|no greater than|maximum(?: of)?)|<=|≤)$/.test(before)?'<=':
      /(?:\b(?:at least|no less than|not less than|minimum(?: of)?)|>=|≥)$/.test(before)?'>=':
      /(?:\b(?:below|under|less than)|<)$/.test(before)?'<':/(?:\b(?:above|over|more than|greater than)|>)$/.test(before)?'>':''
    return {dimension,amount:Number(m[1]!.replace(/,/g,''))*multiplier,bound}
  })
}
// Only compare a single explicit limit on the same named metric. An alert
// triggered below a threshold is not a requirement to stay below that value.
export function limitConflicts<T extends {kind:string,value:string,parent?:string|null}>(items:T[]){
  const groups=new Map<string,{item:T,amount:number,bound:string}[]>()
  for(const item of items){
    if(!['constraint','acceptance'].includes(item.kind))continue
    const match=/^(?:keep |the )?((?:[\p{L}-]+ ){0,3}(?:latency|delay|response time|duration|weight|mass|power|load time)) (?:must be |should be |must stay |is )?(.+)$/iu.exec(item.value)
    if(!match)continue
    const found=measurements(match[2]!)
    if(found.length!==1||!found[0]!.bound||/\b(?:if|when|during|unless|except|after|before|for|while|on|in)\b/i.test(match[2]!))continue
    const value=found[0]!
    const key=[item.parent??'',match[1]!.toLowerCase(),value.dimension].join('/')
    const group=groups.get(key)??[]
    group.push({item,...value})
    groups.set(key,group)
  }
  const conflicts:T[][]=[]
  for(const group of groups.values()){
    const lower=group.filter(x=>x.bound.startsWith('>')).sort((a,b)=>b.amount-a.amount||a.bound.length-b.bound.length)[0]
    const upper=group.filter(x=>x.bound.startsWith('<')).sort((a,b)=>a.amount-b.amount||a.bound.length-b.bound.length)[0]
    if(lower&&upper&&(lower.amount>upper.amount||lower.amount===upper.amount&&(lower.bound==='>'||upper.bound==='<')))
      conflicts.push(group.map(x=>x.item))
  }
  return conflicts
}

export function measurementIssue(quote:string,note:string){
  const source=measurements(quote),proposed=measurements(note)
  for(const b of proposed){
    const candidates=source.filter(a=>a.dimension===b.dimension)
    if(candidates.length!==1||proposed.filter(a=>a.dimension===b.dimension).length!==1)continue
    const a=candidates[0]!
    if(Math.abs(a.amount-b.amount)>1e-8)return 'The measured values differ after converting units. Check the amount and unit.'
    if(a.bound&&b.bound&&a.bound!==b.bound){
      if(a.bound[0]===b.bound[0])return 'One limit includes the exact boundary and the other excludes it. Check what happens at the threshold.'
      return 'The limits point in opposite directions. Check which side of the threshold applies.'
    }
  }
  if(source.length===1&&proposed.length===1&&[source[0]!.dimension,proposed[0]!.dimension].sort().join('/')==='business days/days')
    return 'Working days and calendar days may give different deadlines. Check which days count.'
  return ''
}
