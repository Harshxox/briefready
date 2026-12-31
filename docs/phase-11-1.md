# Phase 11.1 · Review a client reply

Use **Add client reply → Add & match** or reopen an active reply with **Suggest links**. **Add reply** alone stores the source in this tab. Selecting a target replaces its old evidence on approval. A new decision uses the exact reply wording. Untick proposals to leave them out. Use **Link manually** for a narrower selection, an extra source supporting the same answer, or an unmatched sentence. Check the updated preview separately before copying.

## What changed

1. A failed model response leaves the draft intact. The reviewer can try again with fresh consent. The server skips standalone masked contact instructions and keeps strict validation of the complete response.
2. The app checks for stated inputs, access, output format and timing before asking again.
3. A related speed or voice question can replace a matching open prompt. Duplicate suggestions stay unavailable.
4. The parser keeps compound counts and size descriptions, including time-qualified radio spots.
5. Operational instructions following an event are separate from work awaiting approval.
6. File formats and dates attach to a matching output when the target is identifiable. Relative timing can depend on approval of a proof.
7. A design proof no longer prompts sample manufacturing questions.
8. Some technical terms in model questions are translated into everyday wording.
9. Deferred work appears outside current commitments.
10. Final checks also block a current task supported only by a deferred statement.

## Data flow and limits

Confidential mode and shared devices use local matching. With a configured server, Internal or Public mode offers **Analyse reply with Gemini**. Only one masked reply and the literal ID “reply” go to the same-origin endpoint after consent. The model extracts quotes and topic hints. The browser verifies them against the original, scores candidates locally, and shows the old and new wording. Earlier messages, record IDs and private assumptions are excluded from the payload. Unclear matches, changes to a known deadline and competing answers require a choice. A successful server call may yield only local suggestions. Check the origin on each card.

Mapping is heuristic. Multiple answers in one clause, pronouns, implied dates, unfamiliar terms and references can need manual linking. No automatic conflict resolution, version restoration or multi-turn interview is claimed. A withdrawn replacement can reopen a decision. It does not automatically restore the previous answer.

## Verification

Run `npm run check` and `npm run test:browser`. Open the local diagnostic URL printed by the second command. The automated checks use synthetic data and mocked provider traffic. The five [paired cases](../evaluation/phase11-1.mjs) cover coffee packaging, climbing classes, irrigation, bilingual radio and water reporting.

For a separate live test, use the FastAPI build, change privacy to Public with fictional data, create a brief, add the paired reply, preview the masked text and consent once. Verify **Gemini** labels, deselect one proposal and approve the other. Check its quote in Decision map. Withdraw that reply and check the unrelated decisions. A local fallback alone does not verify Gemini.

Codex assisted with implementation, tests and documentation. Gemini is optional at runtime. These are fictional cases, not interviews.
