import type {ClientCopy, Row} from './model.js'

export function clientView(rows: Row[]): ClientCopy {
  const questions = rows.filter(row => row.status !== 'Confirmed' && row.question.trim())
    .sort((a,b) => b.priority - a.priority).map(row => row.question.trim())
  return {
    brief: rows.map(row => ({
      label: row.label, value: row.ready ? row.value : 'To be confirmed'
    })),
    checklist: rows.filter(row => row.ready && row.kind === 'deliverable').map(row => row.value),
    questions: [...new Set(questions)].slice(0,3)
  }
}

export function formatCopy(copy: ClientCopy) {
  return {
    brief: copy.brief.map(item => item.label + ': ' + item.value).join('\n'),
    checklist: copy.checklist.map(value => '[ ] ' + value).join('\n'),
    questions: copy.questions.map((value,i) => (i+1)+'. '+value).join('\n')
  }
}
