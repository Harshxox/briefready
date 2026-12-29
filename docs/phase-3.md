# Phase 3 — Requirement analysis and intelligence

This is a development phase of the Round 2 build. The editor analyses the pasted request in the browser using English rules. It needs no account, API key, model download or external connection. Nothing is approved automatically.

## Review a difficult request

Choose **Weekly report**, then **Create brief**. The expected draft has three confirmed items, two unclear items and one missing decision.

| Decision | What to check |
| --- | --- |
| Weekly report | Approve the work to add it to the checklist. Its length stays open. |
| Client responsibility | 10 May 2027 belongs to the client supplying data. |
| No charts | This belongs under Exclusions in the approved brief. |
| Access rules | In **Unclear**, select each quote. The original highlights the two different statements. |
| Short | The reviewer can edit the question about length. |
| First delivery | In **Missing**, the delivery date has no quote. |

Select **All** to see every group. Edit an item to change its type, wording, question or priority. For a correction, select the exact text under **Source evidence** and use **Replace quotes**. Use **Link selection** to add independent support. A conflicting pair cannot be confirmed with both original quotes still attached. If more information is needed, leave it open and ask the client. A new reply can be linked manually. Save, check the decision and approve it separately.

## Check independent work

Paste this fictional request.

> Deliver 5 flyers by Monday and 3 posters by Tuesday. No stock photos. Each file must open in Preview.

1. Inspect the two deliverables and the separate quantities and dates. Use **Applies to** in a detail editor if the link needs correction.
2. Approve a quantity first. Its task is still absent from the checklist. Approve its deliverable. The reviewed count now appears with the task.
3. Check the exclusion and acceptance criterion. Neither is a checklist task. Remove one deliverable and verify that the other keeps its own date and count.
4. Open **Preview & copy**. Unapproved decisions stay pending. Approve the preview before copying. A later edit requires fresh review.

## Implementation and limits

- Clause extraction keeps source offsets and list headings. Confirmed and Unclear decisions have exact evidence. Missing fields have empty values and no citation.
- Local rules look for conditions, negatives, vague terms, explicit acceptance tests and common measurable thresholds. They also look for relevant gaps such as platform, dimensions or duration. They never invent a target metric.
- Conflicting access rules, positive and negative scope, counts, budgets and deadlines can be flagged within the original request. A conflict keeps the competing quotes and takes priority among up to three questions.
- A quote proves where words appeared. The reviewer checks their meaning. Unfamiliar grammar, nested conditions, multiple currencies, ambiguous references and pronouns can still lead to missed or incorrect classifications. Dates remain as written. Relative dates require human interpretation.
- References and instructions are plain text. No URL is fetched. This phase adds no live AI calls. The optional Gemini path and the [Round 3 improvements](round-3.md) are outside this phase.

## Reproduce the checks

Run `npm run check` at the repository root. The Phase 3 suite adds 23 Node cases covering source positions, approval boundaries, conflicts, date handling, examples, ownership and edits. The full suite has 65 Node tests and 6 Python tests.

Run `npm run test:browser` and open http://127.0.0.1:4178/ within three minutes. The diagnostic runs 8 browser checks and 26 editor checks using synthetic text and a simulated clipboard. It includes a 375 px editor, keyboard input, denied clipboard access, evidence replacement, approvals, withdrawal and copying the reviewed count. These are functional checks. They do not measure extraction accuracy on real client messages.
