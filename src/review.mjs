// Browser-side decision rules. Feed this module reviewed fields, never raw model objects.
// Sources are immutable. A change appends a new source and withdraws the old one.
function index(items) {
  const map = new Map()
  for (const item of items) {
    if (!item.id || map.has(item.id)) throw new Error('Missing or repeated ID')
    map.set(item.id, item)
  }
  return map
}

// A match proves the phrase exists. Human review establishes its meaning.
export function review(sources, fields) {
  const byId = index(sources)
  const decisions = index(fields)
  const rows = []
  for (const field of fields) {
    const parent = field.parent && decisions.get(field.parent)
    if (field.parent && (!parent || parent.parent || parent.kind !== 'deliverable')) {
      throw new Error('Invalid direct dependency')
    }
    if (field.cancelled || parent?.cancelled) continue
    const matches = (field.links ?? []).filter(link => {
      const src = byId.get(link.id)
      if (!src || src.active !== true || !['request', 'reply'].includes(src.kind)) return false
      if (typeof src.text !== 'string' || !link.quote?.trim()) return false
      if (!Number.isInteger(link.start) || link.start < 0) return false
      return src.text.startsWith(link.quote, link.start)
    })
    const approved = matches.some(link => link.approvedValue === field.value)
    const status = !matches.length ? 'Missing'
      : field.flagged || !approved || !field.value?.trim() ? 'Unclear' : 'Confirmed'
    rows.push({
      id: field.id, label: field.label, kind: field.kind, status,
      value: status === 'Confirmed' ? field.value : 'To be confirmed',
      evidence: matches.map(({id, start, quote}) => ({id, start, quote})),
      question: field.question, priority: field.priority ?? 0
    })
  }
  return rows
}

// Return only client-facing fields. The UI must review the latest preview before copy.
export function preview(rows) {
  const open = rows.filter(row => row.status !== 'Confirmed')
  const ranked = open.filter(row => row.question?.trim())
    .sort((a, b) => b.priority - a.priority)
  return {
    brief: rows.map(({label, value}) => ({label, value})),
    checklist: rows.filter(row => row.kind === 'deliverable' && row.status === 'Confirmed')
      .map(row => row.value),
    questions: [...new Set(ranked.map(row => row.question.trim()))].slice(0, 3)
  }
}

// Build one session per open project. Invalidate on ANY change to source, field or policy.
// A UI must still screen exported text for secrets and confirm the actual preview.
export function session() {
  let revision = 0
  let current = null
  function invalidate() {
    revision++
    current = null
  }
  function prepare(rows) {
    invalidate()
    current = JSON.stringify(preview(rows))
    return {revision, client: JSON.parse(current)}
  }
  function approvedCopy(acceptedRevision) {
    if (!current || revision !== acceptedRevision) throw new Error('Review the latest preview')
    return JSON.parse(current)
  }
  return {invalidate, prepare, approvedCopy}
}
