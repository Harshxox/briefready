// Browser entry point. Keep extraction and review offline by default.
export {BriefProject} from './review.js'
export {draft, samples} from './draft.js'
export {ReviewError, matchEvidence, classify, kinds} from './model.js'
export {policy, defaults, sensitive} from './privacy.js'
export type {Evidence, Span, Decision, Source, Row, Suggestion, Kind, ClientCopy, Status} from './model.js'
export type {Privacy} from './privacy.js'
