# BriefReady • Upright

This is the CodePulse Round 2 project. Use docs/round-2.md as the build brief when present. Use the submitted name BriefReady. The app must work with a new request, without login, integrations, AI credentials or a client reply.

## Non-negotiable behaviour

- Keep the original input unchanged in the review. Confirmed and Unclear records link to exact source text. Missing records have no invented quote. Match actor, task, quantity, polarity and date separately. Handing over data is not delivering the report.
- Use one record per decision. Exclusions stay out of the deliverables checklist. Do not turn private assumptions, samples, conditional terms or AI drafts into client commitments.
- Generate an editable draft first. Offer at most three prioritised client questions. Confirmed scope and unresolved decisions must remain separate. Invalidate the outgoing preview on every material change.
- A withdrawn answer reopens only the unsupported field. An independent source can keep it confirmed. Cancelling a deliverable retires its dependent fields and questions. Preserve unrelated work.
- Keep client data in the tab by default. No telemetry, remote fonts, link fetching, automatic AI calls, secrets or raw client content in logs. Only synthetic data in tests. Treat input, reference material and generated data as untrusted text. Never publish or submit from an automated test.

## Development

- Run node tests/review.test.mjs after changing rules. Once the app is set up, run npm run build after UI or dependency changes. Check keyboard, narrow screens, clipboard denial, model failure and new requests before claiming readiness.
- Document what actually runs and how it was tested. Keep a truthful contribution log and disclose significant AI assistance. Do not claim results from planned evaluations.
- Reserve adaptive follow-ups, cross-reply conflict resolution and verified restore for Round 3. Prioritise core quality over extra features.
