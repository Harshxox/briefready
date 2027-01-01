# BriefReady

**Upright | CodePulse 48 | Round 2**

[Open BriefReady](https://briefready-upright.vercel.app/) · [Service health](https://briefready-upright.vercel.app/health) · [Release verification](docs/vercel.md#verification-on-1-january-2027)

BriefReady turns a client message into an editable project brief, a deliverables checklist and up to three prioritised questions. Each confirmed or unclear decision links back to the client's wording. Missing decisions stay open until someone supplies evidence.

The editor opens without a login. The first draft runs in the browser in **Confidential** mode. Gemini review is optional.

## Try a brief

Open the [live editor](https://briefready-upright.vercel.app/), choose **Start a brief**, paste this fictional request and select **Create brief**.

> Produce a short field guide. No maps. Our team will supply photos by Friday.

| What the client said | How to review it |
| --- | --- |
| “Produce a short field guide.” | Confirm the field guide as the deliverable. Ask what “short” means. |
| “No maps.” | Keep maps in the exclusions and out of the checklist. |
| “Our team will supply photos by Friday.” | Friday is the client's photo handoff. The guide's delivery date is still missing. |

1. Select a quote to highlight its source. Edit the draft wording or correct the evidence, then approve the items you have checked.
2. Choose **Add client reply**, enter `Deliver by 14 March 2027. Add a summary.` and select **Add & match**. Review the suggested links. Select only the delivery date and approve it. The summary should stay out of the checklist.
3. Choose **Withdraw** on that reply. Inspect the impact before confirming. The delivery date reopens while the field guide and exclusions stay in place.
4. Choose **Preview & copy**. Check the client-facing text, then **Approve preview**. Copy the brief, checklist or questions separately, or download the reviewed text. Editing the brief requires a fresh preview.

## Review tools

- **Evidence and scope.** Filter by Confirmed, Unclear or Missing. Check quantities, responsibilities, dates, conditions, access rules and exclusions. Use **Applies to** to attach an instruction or acceptance criterion to a specific deliverable.
- **Clarification.** Use **Clarify scope** to compare possible interpretations, check a private assumption and prioritise questions by impact. **Approve questions** lets you ask for missing details before the work is agreed.
- **References.** Record which parts of an example the client wants to include, avoid or discuss. Reference links stay as text. Preferences can prompt questions but cannot approve work.
- **Changes.** The [reply review](docs/phase-11-1.md) can match separate phrases to separate decisions. **Add reply** stores the message alone. **Add & match** proposes changes for review. The **Decision map** shows supporting quotes and direct dependencies. Removing a task also removes its linked details and questions.
- **Sharing.** Copy tasks alone or choose **Copy with instructions**. Private assumptions and raw replies stay out of the client copy. If clipboard access is blocked, the editor offers selectable text.

## How it works

The React 18 and TypeScript editor uses local English-language rules to create the draft. FastAPI handles optional AI requests on the same origin. HTTPX calls Gemini 3.1 Flash Lite. Pydantic validates the response, and the browser checks evidence and duplicates before the reviewer selects changes.

| Route | Purpose |
| --- | --- |
| `GET /health` | Reports service status and whether an AI key is configured. A live model response needs a separate test. |
| `POST /api/suggestions` | Analyses one masked project request after consent. |
| `POST /api/reply-links` | Analyses one separately approved, masked reply. The browser matches the result to the existing brief. |

**To try Gemini**, open **Privacy settings** on a personal device, select **Internal** or **Public**, and choose **Review with Gemini** after creating a draft. For replies, choose **Analyse reply with Gemini** in the matching dialog. Check the exact outgoing text before each send. A timeout, quota error or invalid response leaves the local draft available.

### Privacy and limits

- Confidential mode keeps the current session in the tab. Shared-device mode disables AI, saved drafts and downloads.
- A trusted device can hold one eligible draft in IndexedDB for seven days. This local copy is unencrypted. Reopening rechecks the source quotes and clears approvals. Saved drafts are separate for each browser and site address.
- Check masking before sending. The rules can miss sensitive details, relative deadlines or unfamiliar wording. Human review is required before sharing.
- [Round 3 plans](docs/round-3.md) cover adaptive follow-ups, conflict resolution across replies and evidence-aware version restoration.

## Run locally

Use Node.js 22 or newer. Run commands from the repository root. On Windows, use `npm.cmd` if PowerShell blocks `npm`.

### Browser-only editor

```sh
npm ci
npm run dev
```

Open [localhost on port 5173](http://127.0.0.1:5173/). This mode needs only Node.js. `npm run build` writes the browser bundle to `dist/site/`.

### Editor with FastAPI

After `npm ci`, use a Python environment with Python 3.12. For optional live AI, set `GEMINI_API_KEY` in your shell or the Git-ignored project-root `.env`. The shell takes precedence. The launcher can also prompt privately for a key.

```sh
python -m pip install -r requirements.txt
npm run dev:ai
```

Open [localhost on port 8000](http://127.0.0.1:8000/). Keep keys out of source code, screenshots, logs and commits.

## Verification

The 1 January 2027 release passed **455 checks** across the automated suites. The [Vercel verification record](docs/vercel.md) describes the test environments, live Gemini cases and limitations. The repeated live editor run is counted once.

| Command | What it checks |
| --- | --- |
| `npm run check` | TypeScript and React build, 270 JavaScript tests and 30 Python tests. No Gemini key required. |
| `npm run test:browser` | Open [the local diagnostics](http://127.0.0.1:4178/) within three minutes for 8 browser and 147 editor checks. |
| `npm run test:review` | [Simulated Gemini review](docs/phase-7.md) on port 4179 using fixed fictional responses. |
| `npm run evaluate` | [Local evaluation](docs/phase-8.md) on ten labelled requests and twenty boundary cases. |
| `npm run compare` | Offline validation of comparison inputs. The optional live comparison is documented in the evaluation guide. |

The evaluation uses fictional requests and simulated reviews. The checks cover specific behaviours and do not measure accuracy on every client request.

## Deployment

**Vercel is the primary host.** The FastAPI entry point is `app.py`. The build in `vercel.json` prepares the public assets and sets up the editor for the configured AI mode. The production key lives in Vercel's environment settings.

This project was deployed through the CLI. A GitHub push updates the source repository only. Follow the [Vercel release guide](docs/vercel.md) to publish future code changes. The [Render deployment](docs/phase-11.md) remains a separate backup. Static-only hosting supports the browser editor without the Python API.

## Project map

| Area | Files |
| --- | --- |
| Editor, decision review and client preview | `src/ui/`, `src/workflow.ts` |
| Local analysis and source evidence | `src/draft.ts`, `src/clauses.ts`, `src/language.ts`, `src/coverage.ts`, `src/conflicts.ts` |
| Clarification and reference preferences | `src/clarify.ts`, `src/compare.ts`, `src/references.ts` |
| Replies, dependencies and approvals | `src/reply.ts`, `src/relationships.ts`, `src/trace.ts`, `src/review.ts` |
| Privacy, masking, local storage and export | `src/privacy.ts`, `src/screen.ts`, `src/vault.ts`, `src/client.ts` |
| AI review and backend validation | `src/ai.ts`, `backend/app.py`, `backend/gemini.py`, `backend/contracts.py`, `backend/boundary.py` |
| Deployment, build and testing | `app.py`, `backend/page.py`, `vercel.json`, `scripts/`, `tests/`, `backend/tests/`, `evaluation/` |

## Upright

| Contributor | Round 2 work |
| --- | --- |
| Harshdeep Sharma, team lead | Requirement analysis, architecture, AI integration and evaluation |
| Aditi Pathak | Frontend editor, interface design and usability testing |
| Alex Jilson | Backend APIs, security, testing and deployment |

**AI disclosure.** ChatGPT and Codex assisted with planning, implementation, testing, deployment and documentation. The team used fictional requests for evaluation. Google Gemini provides the optional runtime analysis described above.

[Round 2 plan](docs/round-2.md) · [Interface and asset credits](docs/orbit-ui.md) · [Development and test notes](docs/) · [Earlier Render evaluation](docs/phase-12.md)
