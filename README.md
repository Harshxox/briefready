# BriefReady

Upright · CodePulse 48

BriefReady turns one client request into a draft brief, a checklist of agreed work and up to three clarification questions. The first milestone is a working TypeScript review model and a local API boundary. The next milestone is the React editor.

## What works today

- Keep original text, exact source positions and IDs alongside draft decisions.
- Review extracted fields separately from their classification. Require a second approval for the current client preview.
- Link replies to decisions, withdraw a reply and preserve independently supported items. Cancel a task with its direct dependents.
- Keep assumptions out of client copy. Apply session privacy rules locally, with no model calls, persistence or clipboard writes.
- Verify the API boundary with FastAPI and a strict Pydantic contract. The only endpoint is `GET /health`.

## Run the checks

The tested environment uses Node 22.17.1, npm 11.6.2 and Python 3.10. No credentials are required. Run from the repository root in a Python environment of your choice. On Windows use `npm.cmd` if PowerShell blocks `npm`.

```sh
npm ci --ignore-scripts
python -m pip install -r backend/requirements.txt
npm run check
```

The check command compiles the strict TypeScript project and runs Node and Python tests. For just the browser-side model, run `npm test`. For the standalone API check, run `npm run test:api`.

Run `npm run test:browser` and open http://127.0.0.1:4178/ to see the browser diagnostics. The local fixture closes after three minutes. It contains only fictional test data. For the health endpoint run `python -m uvicorn backend.app:app --host 127.0.0.1 --port 8000`.

## Project map

| Location | Responsibility |
| --- | --- |
| src/index.ts | Entry point for the future React editor |
| src/draft.ts | Preliminary local suggestions and sample requests |
| src/model.ts | Typed decisions, error codes, evidence span checks |
| src/review.ts | One in-memory session, approvals, dependencies and preview invalidation |
| src/privacy.ts and src/client.ts | Device policy, basic sensitive-text warnings and client-facing text |
| backend/ | Health endpoint and proposed extraction response validation |
| tests/ and backend/tests/ | Evidence, approval, privacy, API and browser tests |

Read the [Phase 1 verification record](docs/phase-1.md), [Round 2 plan](docs/round-2.md) and [final Round 3 commitments](docs/round-3.md).

## Contributions

Use a task, a commit and a teammate review to record each person's actual work. Do not add client content, credentials or private notes to Git. Keep generated code and significant tools disclosed. The baseline and Phase 1 were prepared with OpenAI Codex. Role allocations describe intended work, not authorship.
