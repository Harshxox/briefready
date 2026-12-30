export const kinds = [
  'deliverable', 'feature', 'constraint', 'exclusion', 'owner', 'date',
  'quantity', 'acceptance', 'scope'
] as const
export type Kind = typeof kinds[number]
export type Status = 'Confirmed' | 'Unclear' | 'Missing'
export type Source = Readonly<{
  id: string
  kind: 'request' | 'reply'
  text: string
  active: boolean
}>

// JavaScript and DOM text selection both count UTF-16 code units. End is exclusive.
export type Evidence = Readonly<{ id: string, start: number, quote: string }>
export type Span = Evidence & { readonly end: number }
export interface Suggestion {
  kind: Kind
  label: string
  value: string
  links: Evidence[]
  flagged?: boolean
  question?: string
  priority?: number
  parent?: string | null
}
export interface Decision extends Required<Suggestion> {
  id: string
  cancelled: boolean
  revision: number
}
export interface Row extends Omit<Decision, 'links' | 'cancelled'> {
  status: Status
  evidence: Span[]
  reviewed: boolean
  ready: boolean
}
export interface ClientCopy {
  brief: { label: string, value: string, section: 'Agreed work' | 'Exclusions' | 'Pending decisions' }[]
  checklist: string[]
  questions: string[]
}
export type ErrorCode =
  | 'INVALID_REQUEST' | 'INVALID_SOURCE' | 'INVALID_EVIDENCE'
  | 'INVALID_FIELD' | 'INVALID_PARENT' | 'INVALID_POLICY'
  | 'STALE_REVIEW' | 'UNRESOLVED' | 'STALE_PREVIEW' | 'APPROVAL_REQUIRED'
  | 'REFERENCE_ONLY' | 'DUPLICATE_QUESTION' | 'INVALID_MAPPING' | 'CLOSED'
export class ReviewError extends Error {
  constructor(readonly code: ErrorCode) {
    super(code)
    this.name = 'ReviewError'
  }
}
export function requireThat(ok: unknown, code: ErrorCode): asserts ok {
  if (!ok) throw new ReviewError(code)
}

export function textAllowed(s: unknown, max = 6000): s is string {
  return typeof s === 'string' && s.length <= max && s.trim().length > 0
}

export function matchEvidence(source: Source | undefined, ref: Evidence): Span {
  requireThat(source?.active && (source.kind === 'request' || source.kind === 'reply')
    && source.id === ref.id && Number.isSafeInteger(ref.start) && ref.start >= 0
    && textAllowed(ref.quote) && source.text.startsWith(ref.quote, ref.start), 'INVALID_EVIDENCE')
  const end = ref.start + ref.quote.length
  // Do not allow a highlight to bisect a surrogate pair.
  const split = (i: number) => /[\uD800-\uDBFF]/.test(source.text.charAt(i-1))
    && /[\uDC00-\uDFFF]/.test(source.text.charAt(i))
  requireThat(!split(ref.start) && !split(end), 'INVALID_EVIDENCE')
  return {id:source.id, start:ref.start, quote:ref.quote, end}
}

export function classify(value: string, flagged: boolean, evidence: Span[]): Status {
  if (!evidence.length) return 'Missing'
  return flagged || !value.trim() ? 'Unclear' : 'Confirmed'
}
