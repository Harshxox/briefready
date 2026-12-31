# BriefReady

Upright · CodePulse 48

BriefReady turns one client request into an editable project brief, a checklist of agreed work and up to three clarification questions. The React editor and TypeScript review model run in your browser.

## Review and reliability

[Phase 11 hosting and verification](docs/phase-11.md) explains the single Render web service, the browser-only backup and how to check a release without a Gemini key.

[Phase 10.7 parsing and mobile review](docs/phase-10-7.md) covers conversational requests, mixed scope, known approvers, shared deadlines and five new browser walkthroughs using fictional requests.

[Phase 10.6 usability and retest](docs/phase-10-6.md) covers inline corrections, quantity approval, questions-first sharing, the two checklist copies and five simulated reviewer sessions.

[Phase 10.5 changes and verification](docs/phase-10-5.md) covers source checks, optional calculated totals, named pending decisions, per-task acceptance criteria, impact explanations and copying a checklist with work instructions. Run `npm.cmd run test:reliability` for the ten synthetic scenarios and regression cases.

## Website design

**Start a brief** focuses the request box. **Try an example** opens a sample review when the editor is empty. **Examples** lets you pick and edit one of three requests. The homepage includes a motion control and respects reduced motion. See the [design and testing notes](docs/orbit-ui.md) for the template credit, local assets and integration details.

## Try the editor

Use Node 22 or later. From the repository root run the following commands. Skip the installation if the dependencies are already installed.

```sh
npm ci
npm run dev
```

Open [BriefReady on this computer](http://127.0.0.1:5173/). On Windows, `npm.cmd` also works in PowerShell. No sign-in, API key or Python server is needed for the editor.

1. Paste a message or select **Weekly report**, then **Create brief**.
2. Select a quote to highlight its source. Use the pencil to correct a field, edit a question or select exact evidence. Check each item before approving it. **Review all** shows all pending confirmations together.
3. Use **Clarify scope** or **Explore** on a decision to compare an assumption privately, inspect two interpretations and save an optional question. Use **References** to record examples or ask the client for one.
4. Use **Add client reply → Add & match** for local suggestions. Inspect each quote and target, then select the changes to approve. **Link decisions** still works for manual selection. Open **Decision map** to see the exact evidence and related details. Preview a replacement, withdrawal or cancellation before applying it.
5. Select **Preview & copy**. Before any work is approved, **Approve questions** lets you copy available questions separately. Approve a task and its linked quantities to release work. Check the outgoing text, choose **Approve preview** and copy the brief, checklist or questions. **Copy with instructions** adds approved details and a reminder about any pending decisions. If clipboard access is blocked, select the text and copy manually.

Use **Privacy settings** to switch modes or start manually. Confidential is the default. Only an explicit save on a trusted device keeps an eligible draft across sessions. Refreshing or closing the tab clears the current session. Local rules can miss requirements or misinterpret language. Always check the wording against the source.

## Phase 11.1 reply review

With the FastAPI server configured, Internal or Public mode on a personal device also offers **Analyse reply with Gemini** before editing matches. Check the masked reply and consent once. The server receives that reply alone. The browser matches evidence to existing decisions, with separate approval for client copy. See [tests and limits](docs/phase-11-1.md).

## Optional Gemini review

The local editor works independently. To try the same review flow with fixed fictional results, run `npm.cmd run test:review` and follow the [Phase 7 test steps](docs/phase-7.md). This starts a five-minute simulation on port 4179.

For live suggestions, install the Python dependencies listed below and run `npm.cmd run dev:ai`. The launcher reads `GEMINI_API_KEY` from the shell first, then the Git-ignored `.env` file in the project root. If no key is configured it offers a hidden prompt in interactive terminals. To save a key locally, put `GEMINI_API_KEY=your-key-here` in that file and restart the launcher. Keep the file private. Configure a separate server secret for hosting.

Open [the FastAPI editor](http://127.0.0.1:8000/), create a brief, then choose **Privacy settings → Internal → Review with Gemini**. Review the masked text before deciding whether to send it. Keep keys out of browser code, commits, screenshots and chat.

## Phase 10 review checks

Run `npm.cmd run test:phase10` to reproduce the five new cases and consistency checks without using API quota. The [test guide](docs/phase-10.md) includes the exact fictional messages, live Gemini observations and a manual test for editing an unsupported date. Review warnings link back to the affected items. Only problems in the approved output block preview approval.

## Complex client requests

Use `npm.cmd run test:phase9` for the offline regression checks. The [Phase 9 verification guide](docs/phase-9.md) includes five fictional messages, expected results, the live Gemini run and remaining limits. Review any proposed change of type before selecting it. Returning to the original text is especially important for conditional work, responsibilities and exclusions.

## What works today

- Keep original text, exact source positions and IDs alongside draft decisions.
- Extract work, features, owners, counts, dates, constraints, exclusions and acceptance criteria using local English rules. Inspect possible conflicts and review the source before approving anything.
- Filter the decisions by status. Use **Applies to** to link details to a deliverable. Select the right words in the editor and choose **Replace quotes** to correct evidence.
- Check possible misunderstandings about quantities, dates, roles, conditions and exclusions. Choose questions by impact and adjust their priority. Only the top three distinct open questions appear in client copy.
- Record sources and element-level preferences separately from evidence. Links stay as text. A reference can prompt a question but cannot approve a requirement.
- Review extracted fields separately from their classification. Require a second approval for the current client preview.
- Link separate phrases from one reply to different decisions. Replacing a reply gives it a new source number. Withdrawing the last supporting quote reopens just the affected field. Cancelling a task also removes its directly linked details and questions.
- Screen sensitive text locally. Inspect a masked request in Internal or Public mode. On a configured server, opt into one Gemini call and select suggestions after comparing them with the local draft. Private assumptions and reference cards stay out of outgoing text.
- Preview, mask and approve the client text before copying or downloading it. Shared devices block AI review, draft storage and downloads.
- Explicitly save one eligible draft to this browser on a trusted device. Reopening checks expiry, structure and original quotes and clears approvals. This local copy is unencrypted and expires after seven days. An open attempt removes an expired copy.
- FastAPI serves the editor, `GET /health` and `POST /api/suggestions`. Pydantic and the browser check suggestions against the exact source. A timeout or invalid result leaves the local draft intact.

## Run the checks

The tested environment uses Node 22.17.1, npm 11.6.2 and Python 3.10. No credentials are required. Run from the repository root in a Python environment of your choice. On Windows use `npm.cmd` if PowerShell blocks `npm`.

```sh
npm ci
python -m pip install -r backend/requirements.txt
npm run check
```

The check command compiles the strict TypeScript project, bundles the React views and runs Node and Python tests. For the frontend build and Node tests, run `npm test`. For the standalone API check, run `npm run test:api`.

`npm run build` generates a static site in `dist/site/`. Only that folder is needed for static hosting over HTTPS. `npm run preview` serves the current build locally. Rebuild after editing the source.

Run `npm run test:browser` and open http://127.0.0.1:4178/ to see the browser diagnostics. The local fixture closes after three minutes. It contains only fictional test data. For the health endpoint run `python -m uvicorn backend.app:app --host 127.0.0.1 --port 8000 --no-access-log`.

Run `npm run evaluate` for the local Phase 8 report on ten labelled requests and twenty boundary cases. Run `npm run compare` to check the comparison inputs offline. See the [evaluation guide](docs/phase-8.md) for recorded results, limitations, a manual walkthrough and the separate opt-in model comparison.

## Project map

| Location | Responsibility |
| --- | --- |
| src/ui/ | Request, review, evidence editor and client preview screens |
| src/workflow.ts | Editor changes, source selection and copy fallback |
| scripts/ | Static build and local preview server |
| src/draft.ts | Local analysis, gaps, task links and sample requests |
| src/clauses.ts and src/language.ts | Source offsets, list context, wording, quantities and dates |
| src/coverage.ts and src/relationships.ts | Source coverage, task links, group totals and optional calculations |
| src/conflicts.ts | Compare access, scope, quantities, budgets and deadlines within one request |
| src/clarify.ts and src/compare.ts | Local scenarios, alternatives, impact, open questions and private comparisons |
| src/references.ts | Private reference cards and proposed questions |
| src/model.ts | Typed decisions, error codes, evidence span checks |
| src/trace.ts | Decision grouping, evidence changes, checklist and question differences |
| src/review.ts | One in-memory session, approvals, dependencies and preview invalidation |
| src/privacy.ts, src/screen.ts and src/client.ts | Device policy, detection, masking and client-facing text |
| src/vault.ts | Opt-in IndexedDB save, validation, expiry and deletion |
| src/ai.ts and src/ui/gemini.jsx | Consent, response checks, duplicate detection and selective import |
| backend/ | Same-origin editor, health, request limits, Gemini extraction and Pydantic checks |
| evaluation/ | Fictional inputs, local scoring and optional blind comparison |
| tests/ and backend/tests/ | Evidence, approval, privacy, API and browser tests |

Read the [Phase 1 verification record](docs/phase-1.md), [Phase 2 editor checks](docs/phase-2.md), [Phase 3 analysis checks](docs/phase-3.md), [Phase 4 clarification checks](docs/phase-4.md), [Phase 5 reply and cancellation checks](docs/phase-5.md), [Phase 6 privacy and security checks](docs/phase-6.md), [Phase 7 Gemini verification](docs/phase-7.md), [Phase 8 evaluation](docs/phase-8.md), [Round 2 plan](docs/round-2.md) and [final Round 3 commitments](docs/round-3.md).

## Contributions

Use a task, a commit and a teammate review to record each person's actual work. Do not add client content, credentials or private notes to Git. OpenAI Codex helped prepare the starter, TypeScript review logic, local analysis and clarification rules, reference handling, reply mapping and change previews, privacy controls, draft storage, backend safeguards, optional Gemini review, React interface, fictional evaluation cases, scoring, blind comparison tools, tests and documentation under Harshdeep's direction. Role allocations describe planned work.
