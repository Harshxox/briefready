# Phase 2 · Local request-to-brief editor

The editor runs locally on top of the Phase 1 review model. A user can complete the entire draft, review, edit, preview and copy sequence without an account or an external model.

## Reproduce a review

Paste this fictional request.

> Design three simple banners for a science fair. No stock images. We will send the logo by Friday.

1. Choose **Create brief**. Check that the original still says “simple”. Select that quote in Unclear to see the exact match.
2. Open the pencil beside Deliverable. Change the wording to “Three science fair banners” and add an assumption in the private section. Save and compare each confirmed item with its source before approving it.
3. Verify that the checklist contains only the banners. The stock image exclusion belongs in Exclusions. Friday is the logo handoff. The banner delivery date stays open.
4. Open **Preview & copy**. Check that the private assumption is absent. Approve this preview, then copy the brief, checklist or questions. Changing the wording requires new approval.
5. Return to review and add a client reply such as “Deliver by Monday.” Edit Delivery date, choose Confirmed, select Client reply 1, highlight “Monday” and use **Link selection**. Save and approve. Withdraw this reply to verify that the date reopens and the banners remain approved.

Each quote linked to a confirmed field must independently support the wording. Remove an ambiguous quote when replacing it with a clear answer. The reviewer remains responsible for the meaning of a quote.

## Verification

| Check | Result |
| --- | --- |
| Node tests | 42 passed, including the original 32 and ten editor workflow checks |
| Backend tests | Six passed |
| Browser diagnostics | Eight model checks and 16 editor checks passed |
| Interactive browser review | Checked keyboard submission, editing, private notes, approval, mobile sizing and preview using a new fictional request |

The browser fixture uses a synthetic clipboard and denies access to the system clipboard. It covers both success and denial. No real client data, external submissions or usability study participants were used. These checks measure behaviour on specific examples. They do not establish an extraction accuracy percentage.

## Implementation and boundaries

- React JSX renders the screens. TypeScript manages decisions, validation, source offsets and approval state. The static build bundles DM Sans and Lora locally with their licences.
- The privacy default is confidential. The client-facing output is built separately from private notes and evidence. A second acknowledgement is required for flagged outgoing text. The local app does not call Gemini, fetch links or persist drafts.
- The editor uses English rules. Complex requests can require manual corrections. If suggestion generation fails, the original stays available to build the draft manually.
- The local preview server is for development. Public deployment, live model testing, reference management, the evaluation study and the updated Round 2 PDF remain separate tasks.
- OpenAI Codex assisted with the editor, local rules, illustration, build, tests and notes. Git publishing is handled manually by Harshdeep.
