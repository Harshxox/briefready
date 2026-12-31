// Local process only. No file imports or user sessions in the paired comparison.
import {draft} from '../dist/index.js'
import {topQuestions} from '../dist/client.js'
import {cases} from './cases.mjs'
const packet=cases.map(({id,request,facts,missing})=>{
  const rows=draft(request).rows
  const byStatus=status=>rows.filter(r=>r.status===status)
  return {id,request,facts:facts.map(([kind,text])=>kind+' / '+text),missing,
    local:{
      confirmed:byStatus('Confirmed').map(r=>r.value+' — '+r.evidence.map(e=>'“'+e.quote+'”').join(' ')),
      unclear:byStatus('Unclear').map(r=>r.evidence.map(e=>'“'+e.quote+'”').join(' ')),
      missing:byStatus('Missing').map(r=>r.question),
      questions:topQuestions(rows).map(r=>r.question)
    }}
})
process.stdout.write(JSON.stringify(packet))
