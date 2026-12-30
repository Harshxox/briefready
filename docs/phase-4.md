# Phase 4 — Innovation and intelligent client clarification

This development phase adds two tools to the Round 2 review screen. Both use local English rules. The product works without sign-in, an API key or an external service.

## Try the review

1. Choose **Weekly report** and **Create brief**. Open **Clarify scope**. The access conflict shows both client statements for the decision being reviewed.
2. Type “I assume all staff can read the full report” under **Private assumption**. Check the warning. The text stays with this decision in memory. It does not change the suggestion, priority, approval or client-facing text.
3. Compare a shared report with a restricted view or a separate summary. Both are possibilities. Adjust the client question and choose **Update question**. The underlying decision stays unclear and retains both quotes.
4. Select **Explore** beside the client responsibility. Enter “The report is due by 10 May 2027”. The comparison flags a possible handoff error. The delivery deadline remains open.
5. Check **Preview & copy**. No private note, comparison message or proposed answer should appear. Copying still needs preview approval.

## Find an unstated rule

Paste this fictional request into a fresh project.

> Build a booking website. No payments.

**Clarify scope** raises a collision between two people requesting the same slot. Compare holding it for the first requester with collecting both requests for review. Choose **Add question** to create a separate Missing decision. This links the question to the deliverable. Removing the deliverable also removes the dependent question. No booking policy is approved automatically.

The tool also covers failed payments, resubmissions, incomplete data, approvals, variants, revision limits, platforms, scope and acceptance criteria. Unfamiliar work has a general acceptance scenario. These examples are prompts for human review. They cannot establish a business rule.

## Choose what to ask first

The highest priority open questions appear in the review and in the same order in client copy. A score of 90–100 is critical, 75–89 high, 50–74 medium and 0–49 low. These defaults help order questions. They do not measure probability or cost. Ties preserve draft order. Case, extra spaces and final punctuation do not create extra copies. Questions outside the first three stay in the draft.

## Manage reference material

Use **References** to ask for examples or record a source name or link, a specific element, an Include, Avoid or Clarify preference, and an optional reason. The address is plain text. No page is fetched. A card can be edited or removed. Removing it leaves separately added questions in place.

**Draft question** can propose the element name for the reviewer to check before adding a missing decision. Card sources, reasons and preferences are excluded from automatic copy. The reviewer is responsible for the final text they enter. Quotes inside recognised reference examples are blocked as evidence for confirmation. To confirm a request, link an independent client instruction and approve it.

## Verification

- Run `npm run check` for the production build, 91 Node tests and six backend tests. The 26 Phase 4 cases cover mismatch signals, prioritisation, conflicts, reference validation, privacy and invalidating old previews.
- Run `npm run test:browser` and open http://127.0.0.1:4178/ within three minutes. Expect eight browser checks and 39 editor checks. The 375 px editor runs synthetic scenarios with a simulated clipboard, including successful copy and denied access.
- Treat these checks as functional tests. Complex statements, indirect references and paraphrases may be missed. A matching phrase does not guarantee the interpretation is correct.
- Refreshing the page or starting a new project clears private notes and cards. Anyone who can see the open tab could read them. This build uses no external model or automated reference search. The three competition [Round 3 commitments](round-3.md) remain separate.
