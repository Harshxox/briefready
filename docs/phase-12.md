# Phase 12: independent-style release review

This record covers the earlier Render build. See the [Vercel release checks](vercel.md#verification-on-1-january-2027) for the current deployment.

Date: 1 January 2027. Team Upright. This is an AI-assisted evaluation using fictional customer requests, not interviews with real customers or an independent penetration test.

## Render baseline

Tested the public Render application at commit `0c68bbb` through its UI. All five requests below returned a live Gemini response after explicit consent in Public mode. Confidential is the default. The cases are reproducible in `evaluation/phase12-requests.mjs`.

| Case | What worked | Observed limitation |
| --- | --- | --- |
| Theatre accessibility | Programme scope, print deadline, client handoff, MP3, recording exclusion | Optional sponsor advert split into a false confirmed fragment; narration quality became a task; relative deadline needed review. |
| Rare-book conservation | Count, conservation restriction, access rule, catalogue handoff, spreadsheet date | Image quality and procedural timing needed correction; spreadsheet format appeared as another task. |
| Seed exchange | Reservation limit, collection rule, no payments, deferred reminders, seed handoff | Explicit launch date not reliably linked to delivery; last-packet rule needed review. |
| Ceramics studio | Proof date, logo handoff, relative artwork deadline, production exclusion | SVG format and separate quote needed review; redundant timing questions. |
| Recycling depot | Access rules, unknown readings, treatment of cancelled records, dates, ranking exclusion | Map was conditional. Live reply matching, human approval and withdrawal reopened one affected item while preserving ten unrelated items. |

The recycling case also exercised the human review gate, client-facing copy, private assumptions, scenario cards, prioritised questions and reference collection. A shared-device selection overrode Public mode and disabled external AI, saving and downloads. A successful provider response does not establish semantic accuracy.

## Local fixes and verification

- Preserve complete optional predicates rather than splitting the subject from its condition.
- Keep vague quality criteria out of the deliverables list; leave them unclear for review.
- Preserve several compound quantities in these examples.
- Add six regression checks for exact source offsets, absence of fabricated evidence on missing rows, confirmed evidence requirements, and the new classification safeguards.
- Local results: 270 JavaScript tests, 26 backend tests, 8 browser checks and 147 editor checks passed (451 checks total). This verifies the local build, not deployment of the patch.

## Release boundaries

Verified controls through automated checks and selected live flows: privacy modes, masking/consent, server-side AI credentials, validated inputs and outputs, request/rate limits, safe rendering, restricted model capabilities, evidence checks, review gate, shared-device restrictions and exclusion of private notes from client copy. These controls reduce risk; they do not guarantee detection of every secret, malicious input or semantic error. No independent penetration test, dependency vulnerability audit or real-user study was conducted. Free hosting and external AI quota/availability remain operational limitations.

External Internet reference discovery and the three advanced Round 3 additions remain deferred. See `round-3.md`. Current reply mapping and local reference cards do not count as full adaptive discovery or safe cross-version restoration.

## Judge-style assessment of tested live baseline

| Criterion | Score | Reason |
| --- | ---: | --- |
| End-to-end workflow | 27/30 | Accessible input, evidence, review, editable output and copy; some extra correction work remained. |
| Technical depth and reliability | 19/25 | Live optional AI and selective withdrawal worked; semantic mistakes and quota risk remain. |
| Progress against proposal | 17/20 | Core and several differentiators work; some reference and lifecycle capabilities deferred. |
| Three proposed improvements | 14/15 | Meaningful scoped commitments, not yet implemented. |
| Usability | 8/10 | Review and copy worked; no independent human study, some redundant questions. |
| **Total** | **85/100** | Estimated, not an official judge result. |

Original Render release checklist: team lead manually commits and pushes the patch without secrets, deploys the corresponding commit, repeats the theatre case and verifies the public URL. Update the submission PDF and test all submission links signed out. Do not report the local fixes as shipped until the deployment is verified.
