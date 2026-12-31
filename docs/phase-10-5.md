# Phase 10.5 · Reliability after scenario testing

BriefReady · Upright · CodePulse Round 2 · 30 December 2026

Five agent-generated requests and five additional fictional requests were tested in the browser-side model. The live checks used only these synthetic texts with the optional Gemini gateway. This is engineering verification. No customer interviews, satisfaction scores or usability study are claimed.

## Changes to review and copy

| Improvement | Behaviour to verify |
| --- | --- |
| 1. Mixed requests | Keep the main task and split a stated exclusion. An expense outside the budget gets its own line. |
| 2. Source coverage | Show linked passages and flag missing numbers, unlinked passages and generic scope decisions. Click a flagged passage to highlight the original. |
| 3. Quantities and groups | Preserve units, separate meal counts and ask about overlap. Offer arithmetic only on supported, approved counts. Every calculated result requires a separate opt-in. |
| 4. Work instructions | Keep the checklist limited to agreed tasks. Offer a second copy with instructions, restrictions, dates and acceptance checks underneath. |
| 5. Relevant questions | Ask about the route and room allocation, catering arrangements, photo formats or lesson length when relevant. |
| 6. Final consistency | Block approval for detected contradictions such as an impossible subgroup count, a changed unit rate or changed budget. Masking cannot bypass this check. |
| 7. Shared deadlines | Link one date to each explicitly covered output, preserving the same source span. Ambiguous dates remain open. |
| 8. Related work | Keep an included pilot under its batch. An explicit additional output stays separate. A total for two different units would be misleading. |
| 9. Named pending decisions | Where a safe subject is identifiable, the pending section names the approval or decision, such as approval for drone shots. |
| 10. Indirect deliverables | Recognise named final outputs introduced by a deadline, separating them from first drafts and client handoffs. |
| 11. Wording and duplicates | Restore counts before the correct noun, merge equivalent extracted counts and suppress repeated model proposals. Keep independently entered records separate. |
| 12. Acceptance checks | Match a criterion to a unique output. Cancelling that task retires its dependent checks. |
| 13. Sector terminology | Recognise terms such as layout options, edited photos, delivery quotes, pilot lessons and LED panels in context. |
| 14. Priority explanations | Explain the impact of each shortlisted question on the review screen. Only the questions go to the client. |

## Test this in the editor

1. Open the current build in a fresh tab. Paste the following request and choose **Create brief**.

   > Photograph six apartments. Deliver 12 edited photos per apartment by 25 May 2027. Do not photograph occupied rooms. Include drone shots only if the manager approves.

2. Check that drone shots need approval. Check the original quotes and review the six confirmed items. Only two tasks should appear in the checklist.
3. Check the calculation for 72 edited photos. Leave it unticked for the first preview. Return to review and tick it. The second preview should label the calculation separately.
4. Approve the preview. Compare **Copy deliverables checklist** with **Copy with instructions** inside **Checklist with work instructions**. The second copy should contain the occupied-room restriction below the task lines. Neither copy should promise drone shots.
5. Return to review and remove "per apartment" from the edited photo task. Approve the changed decisions. Confirm that the rate warning blocks preview approval. Restore the exact wording and review the affected decisions again.
6. In a new request, try "Create a brochure. Something new and quirky." Select the second passage in **Source check**. The original should highlight those exact words and **Review decision** should open that record.

## Verification

Run from the repository root in PowerShell. The automated suites use synthetic data and do not need a Gemini key.

| Command | Result on this build |
| --- | --- |
| `npm.cmd run test:reliability` | 29 regression tests covering all ten requests, edits and variations. Included in the full suite. |
| `npm.cmd run check` | 229 Node tests and 24 Python tests passed. |
| `npm.cmd run test:browser` | Open the printed diagnostic URL. 8 browser and 111 editor checks passed, including narrow screens, combined copy and stale approvals. |
| `node evaluation/report.mjs` | On the existing labelled set, 33/33 facts, 20/20 missing decisions, 8/8 exclusions and 20/20 separate challenges passed. These figures apply only to that set. |

The inputs are in [reliability-requests.mjs](../evaluation/reliability-requests.mjs). For a live retest, use the locally configured gateway and a fictional request. Choose Internal mode on a personal device, review the masked text and consent to that request. Live calls can use provider quota. The default confidential mode stays local.

| Scenario | Approved tasks | Specific check |
| --- | ---: | --- |
| Interior design | 2 | Preserve both layout options, studio area and separate drawing dates. |
| Event catering | 2 | Retain both counts and ask how many guests need both. |
| Online education | 1 | The included pilot leaves three lessons. |
| Property photography | 2 | The approved rate gives 72 edited photos. |
| Travel planning | 1 | Train tickets are outside the per-person budget. |
| Translation | 1 | One sample plus seven remaining manuals agrees with the total of eight. |
| Exhibition fabrication | 2 | Two panels per stand give 12 panels. The 25 kg check belongs to the stand. |
| Accessibility audit | 2 | The report and guide share a deadline. Mobile testing requires approval. |
| Floral design | 2 | Both outputs retain their date and transport stays outside the budget. |
| Packaging | 2 | The proof stays separate from the four labels. |

All ten requests eventually returned a live response. Four attempts encountered rate limiting and three later attempts timed out. The final local code rechecked the ten responses against the unchanged texts. Of 64 suggestions, 60 were covered and four offered alternate wording. The verification applied three alternatives and retained the original wording for the interior design case. It checked exact evidence, task counts, preview approval, all four copy choices and exclusion of a private test note. Live responses can vary.

## Limits and disclosure

The local checks use English patterns. Passage matching checks links and selected numbers. A match cannot establish that every business rule was understood. References, contact-routing instructions and untrusted passages are outside the coverage count. Removing a decision intentionally can leave an advisory source warning. The reviewer decides whether that passage should return. Unsupported calculations stay out of client copy. A material change clears calculation selections and preview approval.

OpenAI Codex assisted with analysis, implementation, regression tests and this record. Gemini provided optional suggestions during the synthetic test runs. No new service or dependency was introduced for this update. Adaptive discovery, multi-reply conflict resolution and version restoration remain reserved for Round 3.
