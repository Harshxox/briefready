# Phase 1 · Evidence and approval

**Status — Verified locally on Windows.** The domain model and backend boundary are ready for the editor. The browser diagnostic is a test fixture. It is not the competition website.

## Decisions for the editor

1. Call `draft(text)` to get immediate suggestions or `new BriefProject(text)` for manual review. Preserve the text exactly. Source IDs are scoped to a project. The initial message uses the ID `request`. New replies and decision records receive unique IDs.
2. Each record has a kind, label, value, revision, optional parent ID, evidence links, an optional question and a priority. Use separate records for ownership, date and scope. Direct children can link only to an active top-level deliverable. Private assumptions are stored separately and cannot be referenced as evidence.
3. Read `rows` to show the working draft. A source must be active and match the exact quoted phrase at the supplied position. Offsets count UTF-16 code units with an exclusive end, matching browser text ranges. Missing fields have no quote. Unclear fields retain their evidence. A match establishes the text, while the reviewer checks its meaning.
4. Keep `status`, `reviewed` and `ready` separate. A proposed Confirmed item can appear in the reviewer workspace immediately. Only an explicit `approve(id, displayedRevision)` after review makes a supported field eligible for release. A dependent field also needs a ready parent. Recheck the actor, action, date, quantity, conditions and exclusions.
5. Use `edit` to correct values or replace evidence. A changed field loses approval, even if the earlier value is retyped. Use `addReply` to append evidence. Withdraw an answer using `withdrawReply`. This preserves other sources and retires unsupported values. Use `cancel` only for a deliberate cancellation. Retire direct dependents along with the cancelled item.
6. Show the snapshot returned by `preparePreview()`. Only client-facing values, confirmed deliverables and up to three questions enter the snapshot. Open or unreviewed fields read “To be confirmed”. Use `approvePreview` on the displayed ID after explicit review. Sensitive text warnings need additional acknowledgement. Use `copyText` for the approved brief, checklist or questions. Material edits and new previews invalidate old IDs.
7. Use `close()` to clear the session. The editor must also discard its own copies of state. This library neither reads nor erases the operating system clipboard.

## Privacy and API boundaries

The default is Confidential on a personal device. Shared devices forbid remote processing, saving, reopening and downloading even in Public mode. Optional retention on a trusted device is limited by policy to seven days for eligible drafts. Phase 1 implements the policy decisions only. It has no AI transport or local draft store.

Only a health endpoint is mounted. The Pydantic validator accepts proposed initial-request fields and verifies offsets against the approved outgoing text. Unknown fields, human approval flags, private notes and invalid source IDs are rejected. Future integrations must map masked spans back to the correct original locations before presenting evidence. Manual review remains necessary.

## Verification record

| Check | Result | Scope |
| --- | --- | --- |
| Strict TypeScript build | Passed | Browser domain code and type declarations |
| Node tests | 32 passed, 0 failed | Nine draft cases and 23 review cases, including stale revisions, malformed evidence, independent support, exclusions and privacy policy |
| FastAPI and Pydantic tests | 6 passed, 0 failed | Health route, absence of an ingestion route, exact quotes, malformed suggestions, authority fields and validation errors |
| Browser diagnostics | 8 passed, 0 failed | Real DOM range selection after an emoji, approval separation, private notes, copy invalidation, non-software request, device policy |
| Fresh Windows dependency install | Passed | npm ci --offline --ignore-scripts, then npm run check in a separate folder, using the installed Python environment |

These are functional checks on synthetic data. They do not measure the planned accuracy targets or user satisfaction. The npm lock was produced from the local Windows cache. Validate platform-specific frontend dependencies on the deployment host before release. The browser diagnostic uses no clipboard writes.

## Change and contribution record

- The starter used JavaScript modules, automatically approved some local suggestions and referenced a missing draft test. Phase 1 migrated the model to strict TypeScript and removed automatic approval. The initial draft remains immediate. Only explicitly reviewed work enters the released checklist.
- Codex prepared the starter, migration, backend schema, tests and documentation at Harshdeep's direction. No teammate review or independent usability study is claimed. Team members should log their own later contributions separately.
- Outstanding work includes the React screens, user-operated clipboard fallback, broader extraction, client clarification UI, full security verification, optional masked AI calls, evaluation and public deployment. The three [Round 3 commitments](round-3.md) are reserved for that round.
