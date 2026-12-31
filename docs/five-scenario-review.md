# BriefReady | Five customer scenarios

**30 December 2026 · Upright · CodePulse Round 2**

The biggest change is that the reviewer can accept a better question without adding a second decision. The school checklist also keeps the count when the reviewer edits it once.

These are simulated reviews of five fictional requests. One AI evaluator used the running local app and live Google Gemini. No customers took part and nobody was interviewed. The team can use this as a regression report. The [human feedback table](phase-8.md) is still available for separate usability testing.

## Scorecard

The same rubric applies to both passes. Facts cover extraction and classification, questions cover usefulness and priority, output covers the brief and checklist, trust covers evidence and approval, and ease covers effort and clarity. The component scores below are for the revised build.

| Scenario | Facts /40 | Questions /20 | Output /20 | Trust /10 | Ease /10 | Before /100 | After /100 | Change |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Bakery owner | 37 | 17 | 18 | 9 | 7 | 59 | **88** | +29 |
| School coordinator | 39 | 16 | 19 | 9 | 8 | 65 | **91** | +26 |
| Finance manager | 39 | 18 | 19 | 10 | 8 | 90 | **94** | +4 |
| Podcast producer | 39 | 17 | 19 | 9 | 8 | 78 | **92** | +14 |
| Volunteer coordinator | 38 | 16 | 17 | 9 | 7 | 69 | **87** | +18 |
| Mean | 38.4 | 16.8 | 18.4 | 9.2 | 7.6 | 72.2 | **90.4** | +18.2 |

These numbers are subjective. The same five cases guided the fixes, so the change measures performance on familiar examples. It cannot establish customer satisfaction, real-world accuracy or a hackathon score. Live wording varies across calls.

## Feedback and results

### Bakery owner

- The first draft left the menu and custom cake requests unclear and made the launch window a separate task. It missed the order method and exact date.
- The checklist now contains one website. Both features stay in the brief. Friday belongs to the client's photo handoff. Payments remain excluded. The launch window stays visible without inventing a calendar date.
- The first two questions ask for the launch date and the order channel and details. The third asks what a simple site means. Neither a form nor a messaging service is promised.
- Remaining friction. The optional Gemini question about simplicity also asked about page count, which partly overlaps the open pages decision. Friday still has no calendar date.

### School coordinator

- The original count stopped at “two A”. Fixing the quantity alone could leave the checklist without the number. Approval could be asked twice and confused with print delivery.
- One linked quantity now supplies both outputs. Editing it once to “2 A4 posters” and reapproving it changed both clipboard copies. The logo handoff stays separate, student photos stay excluded and print-ready PDFs are due 12 August 2027.
- The first live rerun found that accepting a short Gemini question could drop the timing part. A further fix keeps a labelled local follow-up in the proposed wording. A fresh live retest confirmed that the copied question covers both the principal's decision and when to expect it. The QR code never became a deliverable.
- Remaining friction. The local draft does not reliably ask for poster text or contact details. A second Gemini run offered a useful additional content question.

### Finance manager

- The same access conflict could occupy two of the three question slots. This displaced the required output format.
- A selected replacement reuses the decision, both original quotes and its priority. Access, first delivery and file format all remained visible. The incoming CSV on 5 May 2027 stayed a client input. Charts stayed excluded.
- Linking and approving “Only directors may view the report.” resolved access. Withdrawal reopened one decision, kept five unchanged and removed the answer from the new copy. The old preview required fresh approval.
- Remaining friction. A short reply still requires manually choosing a decision, selecting its evidence and reviewing the change. The recurring schedule after the first report is open.

### Podcast producer

- “Three podcast” lost the counted noun. The editor could ask for a second deadline and ask twice about music while overlooking an editing trade-off.
- The checklist says “Edit three podcast episodes for our history series”. The WAV format and 18 June 2027 date appear once. Music remains optional. The first question asks what to do if the recording still exceeds 20 minutes after long pauses are removed. No permission to cut speech is assumed.
- Remaining friction. The source-material question is generic. It could ask for raw tracks and handoff timing. The suggested music wording can also lose the distinction between this release and later work.

### Volunteer coordinator

- A mandatory tie-break rule looked like optional scope. The draft repeated swaps and the scenario tool focussed on late approval.
- The brief retains the coordinator's authority, one shift-swap feature, Android first, deferred iOS and no location collection. The scenario explores the waiting state. The top questions cover pending claims, swap steps and delivery.
- A private first-come assumption showed a possible mismatch. It stayed out of the client preview. A new Gemini scope question stayed pending.
- Remaining friction. The waiting scenario still uses general terms such as “applicants”. Its mismatch warning identifies a condition but does not explain the precise difference between automatic and manual assignment. The pending list can include low-priority items such as source material.

## What ran

- Five fresh local browser sessions with the [same requests](../evaluation/customer-requests.mjs), one consented Gemini review per request using gemini-3.1-flash-lite, then one extra school review after the timing fix. The server used its existing private configuration. Only fictional request text was submitted for review.
- The first five responses offered 27 suggestions. The app labelled 22 as already covered. The evaluator selected four wording replacements and one new open question. This count describes these responses only.
- All 15 initial clipboard comparisons matched the approved text exactly, including line breaks. Separate follow-ups verified the corrected poster brief and checklist, the reopened finance brief and questions, and all three school copies after the final change. Matching a preview alone does not prove that the preview is correct.
- Final checks passed for 161 Node tests, 24 backend tests, 8 browser checks and 94 editor checks. The separate ten-request local evaluation recovered 33 of 33 labelled facts and 20 of 20 labelled gaps. All 20 additional challenge checks passed.
- The [regression tests](../tests/customers.test.mjs) include wording variations, separate deadlines, reapproval, private notes, unrelated suggestions, overlapping suggestions and withdrawal. Several rules are language patterns. Unfamiliar phrasing can still produce a miss or a false match.

## Repeat the checks

1. From the repository run `npm.cmd run check` and `npm.cmd run evaluate`. Neither command calls Gemini.
2. Run `npm.cmd run test:browser` and open [the diagnostic page](http://127.0.0.1:4178/) within three minutes. Wait for both totals.
3. With the backend configured, run `npm.cmd run dev:ai` if the server is stopped. Open [BriefReady](http://127.0.0.1:8000/) in a fresh tab and paste one fictional request. Create the brief. For optional live review, select Internal in Privacy settings, check the exact text and grant one-time consent. Live calls use provider quota.
4. Compare the original with each fact. Inspect any “Use instead of” choice before applying it. Review the facts, approve the preview and paste each copy into a blank editor. Repeat with a fresh tab per case.
5. For stronger evidence, give unfamiliar requests to independent users. Record failures, corrections and completion time without prompting them. Keep personal data and private client work out of the repository.

## Contribution and disclosure

OpenAI Codex implemented these local parsing, question selection, output and review changes and assisted with the tests and scoring. Google Gemini supplied optional runtime suggestions. No participant contributions, public deployments or actual customer endorsements are implied.
