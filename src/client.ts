import type {ClientCopy, Row} from './model.js'

export function topQuestions(rows:Row[]) {
  const seen = new Set<string>()
  return rows.filter(row=>row.status!=='Confirmed' && row.question.trim())
    .sort((a,b)=>b.priority-a.priority)
    .filter(row=>{
      const q=row.question.trim()
      if(seen.has(q)) return false
      seen.add(q)
      return true
    }).slice(0,3)
}

export function clientView(rows: Row[]): ClientCopy {
  return {
    brief: rows.map(row => ({
      label: row.label, value: row.ready ? row.value : 'To be confirmed',
      section: !row.ready?'Pending decisions':row.kind==='exclusion'?'Exclusions':'Agreed work'
    })),
    checklist: rows.filter(row => row.ready && row.kind === 'deliverable').map(row => row.value),
    questions: topQuestions(rows).map(r=>r.question.trim())
  }
}

export function formatCopy(copy: ClientCopy) {
  const brief=['Agreed work','Exclusions','Pending decisions'].flatMap(section=>{
    const items=copy.brief.filter(item=>item.section===section)
    return items.length ? [[section,...items.map(item=>item.label + ': ' + item.value)].join('\n')] : []
  }).join('\n\n')
  return {
    brief,
    checklist: copy.checklist.map(value => '[ ] ' + value).join('\n'),
    questions: copy.questions.map((value,i) => (i+1)+'. '+value).join('\n')
  }
}
