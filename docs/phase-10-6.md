# Phase 10.6 · Review and copy

BriefReady · Upright · CodePulse Round 2 · 31 December 2026

The main issue appeared on all five fictional requests in the local Phase 10.5 build. Opening the preview immediately and approving it unlocked a brief without approved work. Reviewers could also see fragments such as “Lunch for guests” even when the completed copy had the right headcount.

Phase 10.5 already recognised included pilots, linked quantities, distinct client handoffs, budget exceptions and named approvals. It also had priority questions, source checks, calculated totals and a checklist with instructions. We kept those features.

## Ten changes to the workflow

| Area | Behaviour to verify |
| --- | --- |
| 1. Early preview | Before any deliverable is approved, users can approve and copy available questions. Brief, checklist and download stay locked. The model enforces this even outside the UI. |
| 2. Next action | Progress shows the number approved. Review all opens pending confirmations. Batch approval moves focus to Preview & copy. |
| 3. Complete wording | Review shows counts in the task sentence. A linked, confirmed count awaiting approval holds that task and its dependent details. Other tasks stay available. |
| 4. Inline corrections | Edit, cancel or save wording inside grouped review. Approval stays disabled during an unfinished correction. |
| 5. Question editing | Select a priority question to edit one field. The same text appears beside its pending decision and in the question list. Disputed alternatives stay in the question list. |
| 6. Final approval | Separate messages explain checks for the work, outbound text and privacy. Changes invalidate the old preview. Editing a question warns when selected calculations will reset. |
| 7. Context | A shoot date has its own label and access question. Conditional questions use a safe subject when possible. Quoted client commitments distinguish the speaker. |
| 8. Related work | Within a status group, linked quantities, dates and other details follow the task. An answered condition can be reviewed as a deliverable by explicitly naming, saving and approving the work. |
| 9. Original wording | Use original wording copies a linked quote into the editor. It leaves the original message and approval controls intact. Keep only the relevant phrase before saving. |
| 10. Copy options | Copy tasks only and Copy with instructions are both visible. Instructions include a pending-decision reminder when needed. Review the brief and send questions separately. |

## Five simulated usability reviews

The pilot and the updated app used the same five sectors and fictional requests. The original pilot used simulated interactions. Five fresh AI reviewers operated the actual local build in headless Edge with simulated clipboards. They rated ease from 1 (very difficult) to 7 (very easy). These results give a direction for design work. They cannot measure human satisfaction or establish a controlled improvement.

| Sector | Earlier pilot | Updated review | Test task |
| --- | ---: | ---: | --- |
| Interior design | 5 | 6 | Hold a walkthrough until approval, then explicitly turn it into a third checklist task. |
| Event catering | 4 | 6 | Revise the overlap question without adding the two dietary counts. |
| Online education | 4 | 6 | Keep the pilot within four lessons and preserve the quiz and transcript in instructions. |
| Property photography | 5 | 6 | Separate the key handoff, shoot and delivery. Keep drone shots pending. |
| Travel planning | 5 | 6 | On mobile, check 18 travellers, the spending limit, excluded tickets and booking condition. |
| Mean | 4.6 | 6.0 | Same seven-point scale. |

After scoring, we added the pending count to instructions, improved focus for optional work, clarified shoot timing, added the calculation warning and tightened partial quantity approval. We verified these changes with regression checks. We did not increase the reviewers’ scores for those fixes.

## Verification

- `npm.cmd run check` passed 239 Node tests and 24 backend tests. The earlier test expecting an uncounted task now checks that it is held until its quantity is approved.
- `npm.cmd run test:browser` and [the diagnostic page](http://127.0.0.1:4178/) passed 8 browser and 131 editor checks in Edge. These include keyboard interaction, narrow layouts, denied clipboard access, masking, fresh approvals and reply changes.
- A separate browser walkthrough used the first five entries in [the reliability cases](../evaluation/reliability-requests.mjs) at widths of 1280, 375, 1024, 320 and 390 pixels respectively. All five completed questions-first copy, question editing, batch approval and four final copy actions with no horizontal overflow in the tested views.
- The local FastAPI simulation returned a rate limit. Consent was required, only the masked synthetic input went to the test server and the original review survived. The live Gemini service was not called.
- To reproduce the main fix, paste “Plan a three-day trip for 18 people. No overnight travel.” Select Create brief, then Preview & copy. Confirm only questions can be released. Return to Review, approve just the task and check that its missing quantity approval is explained. Review the remaining items, approve the preview and compare the two checklist copies.

Long requests can still require several screens of scrolling on a phone. Reviewers must check which words belong to each decision, select any derived totals again after editing and approve any conversion of a client reply to a new task. The five cases do not cover every way a client can describe work.

OpenAI Codex assisted with the local implementation, test cases, simulated reviewer sessions and documentation. No human interviews were conducted for this pass. No new production dependency or external integration was added.
