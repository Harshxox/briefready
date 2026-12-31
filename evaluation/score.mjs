import {performance} from 'node:perf_hooks'
import {draft} from '../dist/index.js'
import {topQuestions} from '../dist/client.js'
import {cases} from './cases.mjs'

// Check the actual client question, not just the field type. A generic "What
// else?" cannot get credit for any of these distinct decisions.
const topics={
  pages:/\bpages?\b/i, deadline:/\b(?:due|deadline|delivery date)\b/i,
  materials:/\bwho\b.*\b(?:content|materials?|assets?|source|files?)\b/i,
  dimensions:/\b(?:size|dimensions|measurements)\b/i,
  platform:/\bplatforms?\b/i, duration:/\b(?:how long|duration|length)\b/i,
  format:/\b(?:file type|formats?)\b/i,
  access:/\bwho\b.*\b(?:access|see|read|view)\b/i
}
// Ignore casing, final punctuation and spacing. Keep numeric separators,
// negation, owners, units and task verbs. No model is used for scoring.
const normal=s=>s.trim().toLowerCase().replace(/\s+/g,' ').replace(/[.?!]$/,'')
const has=(s,cue)=>normal(s).includes(normal(cue))
const quoteOk=(request,e)=>e.id==='request'&&Number.isSafeInteger(e.start)&&e.start>=0&&
  !!e.quote.trim()&&e.end===e.start+e.quote.length&&request.slice(e.start,e.end)===e.quote

export function scoreCase(c,rows){
  const facts=[...c.facts],gaps=[...c.missing],bad=[],extra=[],quotes=[],unsupported=[]
  const unclear=c.unclear.filter(word=>!rows.some(r=>r.status==='Unclear'&&r.question.trim()&&
    r.evidence.some(e=>quoteOk(c.request,e)&&has(e.quote,word))))
  for(const r of rows){
    const linked=r.status!=='Missing'
    const valid=linked?r.evidence.length>0&&r.evidence.every(e=>quoteOk(c.request,e)):
      r.evidence.length===0&&!r.value.trim()&&r.question.trim().length>0
    if(!valid)quotes.push(r.label)
    if(!linked){
      const i=gaps.findIndex(g=>topics[g].test(r.question))
      if(!valid||i<0)extra.push(r.label)
      else gaps.splice(i,1)
    }
    if(r.status!=='Confirmed')continue
    const i=facts.findIndex(([kind,value,cue])=>kind===r.kind&&normal(r.value)===normal(value)
      &&(!cue||r.evidence.some(e=>has(e.quote,cue)))
      &&normal(value).split(/\s+/).every(token=>r.evidence.some(e=>has(e.quote,token))))
    if(i>=0&&valid)facts.splice(i,1)
    else bad.push(r.kind+' / '+r.value)
    if(!valid||i<0||c.unclear.some(term=>has(r.value,term)))unsupported.push(r.label)
  }
  const n=c.facts.length-facts.length
  const negatives=xs=>xs.filter(([kind])=>kind==='exclusion').length
  return {
    id:c.id,category:c.category,
    precision:[n,n+bad.length],recall:[n,c.facts.length],
    unsupported:[unsupported.length,n+bad.length],
    evidence:[rows.length-quotes.length,rows.length],
    missing:[c.missing.length-gaps.length,c.missing.length],
    exclusions:[negatives(c.facts)-negatives(facts),negatives(c.facts)],
    unclear:[c.unclear.length-unclear.length,c.unclear.length],
    errors:{bad,facts,gaps,quotes,unclear,unsupported},
    additionalOpenFields:extra,shortlist:topQuestions(rows).map(r=>r.question)
  }
}

export const metrics={
  precision:'Supported confirmations',recall:'Labelled facts recovered',
  missing:'Missing decisions recovered',exclusions:'Exclusions recovered',
  evidence:'Evidence rules satisfied',unclear:'Unclear phrases flagged',
  unsupported:'Unsupported confirmations'
}
export function ratio([n,d]){return d?n/d:null}
export function median(samples){
  const sorted=samples.slice().sort((a,b)=>a-b)
  const half=sorted.length>>1
  return sorted.length%2?sorted[half]:(sorted[half-1]+sorted[half])/2
}

export function evaluate(){
  const times=[]
  const details=cases.map(c=>{
    const start=performance.now()
    const p=draft(c.request)
    const rows=p.rows
    times.push(performance.now()-start)
    return scoreCase(c,rows)
  })
  const counts=Object.fromEntries(Object.keys(metrics).map(key=>[key,details.reduce(
    ([n,d],result)=>[n+result[key][0],d+result[key][1]],[0,0])]))
  const medianMs=median(times)
  const goals={
    precision:ratio(counts.precision)>=0.95,missing:ratio(counts.missing)>=0.85,
    exclusions:ratio(counts.exclusions)>=0.90,evidence:ratio(counts.evidence)===1,
    unsupported:counts.unsupported[0]===0,latency:medianMs<10000
  }
  return {counts,medianMs,goals,details}
}
