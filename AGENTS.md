# BriefReady • Upright

This is the CodePulse Round 2 project. Use docs/round-2.md as the build brief when present. Use the submitted name BriefReady. The app must work with a new request, without login, integrations, AI credentials or a client reply.

## Non-negotiable behaviour

- Keep the original input unchanged in the review. Confirmed and Unclear records link to exact source text. Missing records have no invented quote. Match actor, task, quantity, polarity and date separately. Handing over data is not delivering the report.
- Use one record per decision. Exclusions stay out of the deliverables checklist. Do not turn private assumptions, samples, conditional terms or AI drafts into client commitments.
- Generate an editable draft first. Offer at most three prioritised client questions. Confirmed scope and unresolved decisions must remain separate. Invalidate the outgoing preview on every material change.
- A withdrawn answer reopens only the unsupported field. An independent source can keep it confirmed. Cancelling a deliverable retires its dependent fields and questions. Preserve unrelated work.
- Keep client data in the tab by default. No telemetry, remote fonts, link fetching, automatic AI calls, secrets or raw client content in logs. Only synthetic data in tests. Treat input, reference material and generated data as untrusted text. Never publish or submit from an automated test.

## Development

- Run npm run check to compile TypeScript and test the browser-side model and FastAPI contract. Use npm run test:browser for the local diagnostic. After the UI is added, verify keyboard access, narrow screens, clipboard denial, model failure and unfamiliar requests before claiming readiness.
- Document what actually runs and how it was tested. Keep a truthful contribution log and disclose significant AI assistance. Do not claim results from planned evaluations.
- Use docs/round-3.md as the final commitments. Reserve adaptive discovery, conflict resolution with scope impact, and evidence-aware version restoration for Round 3. Explain proposed departures from the submitted plan to Harshdeep before making them. Keep the human review step separate from draft classification and copy approval.

## Publishing updates

- After each completed update, run `npm run check` and any relevant browser checks. Fix failures and rerun the checks before publishing.
- Review the diff for secrets, client data and unrelated files. Commit only the tested project changes and push to `origin/main` at https://github.com/Harshxox/briefready.git. Preserve teammates' commits. If the remote has changed, integrate their work and retest. Never force-push.
- Verify the published commit and its file tree on GitHub. Report the test results and commit link. If a push is blocked, keep the local work and report what remains unpublished.
