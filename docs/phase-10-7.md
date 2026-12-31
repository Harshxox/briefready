# Phase 10.7 · Conversational requests and mobile review

BriefReady · Upright · CodePulse Round 2 · 31 December 2026

## Changes since Phase 10.6

- A direct request such as “Can you build a website for my cafe?” produces a proposed deliverable. A separate “Just show the menu” becomes a feature. The original request stays intact, including the question mark.
- “No online orders, just table reservations” has two source links. Reservations stay in scope. Online orders stay in exclusions and out of the checklist. Alternatives and permissions can remain open for review.
- “Include a French translation only if we approve it” asks whether the client has approved it and when a decision is expected. A suggestion asking who approves it is treated as redundant. A named approver does not establish approval.
- A deadline for “both guides” can attach to a matching two-guide deliverable. A mismatched count needs clarification.
- At widths up to 820 pixels, reviews with at least six decisions and confirmed work keep progress and shortcuts visible while scrolling. The review shortcut opens pending items. After approval it opens the preview. Original quotes and individual edit controls remain available.

## Five new walkthroughs

The inputs in [the test set](../evaluation/phase10-7-requests.mjs) are fictional. Before the changes, three cases had empty checklists and the solar request gained an extra task from the deadline. The following are observations from the updated local build.

| Request | Width | Approved checklist item | Additional check |
| --- | ---: | --- | --- |
| Museum exhibits | 1280 px | Design four exhibit panels for our maritime museum | Separate the archive handoff from delivery and ask the curator about the tactile map. |
| Ferry operations | 375 px | Build a mobile app for our island ferry | Keep seat enquiries, exclude sales and ask what passengers see while the dispatcher decides. |
| Documentary localisation | 1024 px | Translate six interviews into Kannada | Keep subtitles, exclude dubbing and leave the English transcript pending. |
| Tool lending | 320 px | Build a website for our tool library | Keep desk collection, exclude online payments and hold SMS reminders for sign-off. |
| Solar installation training | 390 px | Prepare two safety guides for our installers | Keep one task with a linked deadline, PDF format and a pending poster decision. |

Each local Edge walkthrough used keyboard submission, checked the source text, verified that early approval only released questions, edited a question, approved the work and checked four copy outputs. Tests captured clipboard writes in memory. No horizontal overflow or external requests appeared in those five runs. The three phone widths kept the action bar at the top in 50 pixels. The full review still requires scrolling.

## Repeat the checks

1. With Node 22 or later, installed npm packages and the Python test dependencies from the README, run `npm run check`. This pass reported 250 JavaScript tests and 24 backend tests passing.
2. Run `npm run test:browser` and open the local diagnostic address it prints. The build passed 8 browser checks and 135 editor checks, including the denied clipboard path.
3. For a manual walkthrough, run `npm run preview`. Use one of the five requests, check the highlighted quotes, try Preview & copy before approving work, edit a client question, approve the work, approve the preview and compare the four outputs.
4. The local FastAPI test fixture simulated a Gemini quota error. It verified masking, explicit consent and return to the unchanged review. No live Gemini call or public deployment was tested in this pass.

The local parser uses English rules. Check unusual sentence structures, mixed conditions and dates against the source. These scripted tests do not measure customer satisfaction. OpenAI Codex assisted with implementation, synthetic cases, tests and documentation. No new external service or production dependency was added.
