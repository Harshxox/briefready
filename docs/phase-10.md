# Phase 10 · Clarification and consistency checks

BriefReady · Upright · CodePulse Round 2 · 30 December 2026

The local draft now asks about unresolved offline entries, language coverage, paused alerts and sign-off. A question may describe two possible answers. Neither option becomes a commitment. The reviewer can edit any question or its priority, and the client list still contains at most three.

Private comparisons check selected roles, quantities, dates and measured limits. The comparison runs in the tab and returns fixed feedback. A matching number alone cannot establish agreement. Gemini can suggest alternative wording for an open question. When the reviewer accepts it, the same decision keeps its evidence and priority.

A warning links to the relevant decisions in Review. A conflict in the approved content blocks preview approval and copying, including when masking is on. Pending items stay outside agreed work, so a reviewer can still send clarification questions. Editing the record invalidates its prior approval.

## Reproduce the tests

Run these from the BriefReady directory in PowerShell. There are no new dependencies.

- `npm.cmd run test:phase10` runs the 22 Phase 10 tests with no external calls.
- `npm.cmd run check` rebuilds and runs all Node and Python tests.
- `npm.cmd run test:browser` serves [browser diagnostics](http://127.0.0.1:4178/) for three minutes. Open that page and wait for both counts. The diagnostic controls a test editor and simulates clipboard access.
- `npm.cmd run evaluate` checks the older labelled fixtures and challenge set. This is a separate local regression check.

## Manual check

Open [BriefReady](http://127.0.0.1:8000/) in a new tab so an older draft is preserved. Use `npm.cmd run dev:ai` if the server is stopped. The local launcher reads the ignored .env file on startup. Keep API keys out of requests, client code, screenshots and commits.

1. Start in **Confidential** mode. Paste one fictional request below. Select **Create brief**. Inspect the original quotes and the open questions.
2. Try the captions case. Open **Explore** on the latency constraint. Enter the private assumption “Latency at most 2000 ms”. The warning should explain that “under” excludes exactly two seconds. Close the panel. The note must stay out of client questions and copy.
3. For a live test with a fictional message, use **Privacy settings → Internal** on a personal device. Choose **Review with Gemini**. Inspect the exact payload, consent once and choose **Send masked request**. Each send uses quota. An unavailable model should leave the draft usable. A suggestion may already be covered. Keep the clearer wording.
4. Check each quote and approve only supported items. Select **Preview & copy**, then **Approve preview**. Copy each section into a scratch document. Check that no private notes, open items or exclusions have become deliverables.
5. Try a deliberate error on a fresh request. Paste “Design a brochure by 2 March 2027.” Edit **Delivery date** to “by 9 March 2027”. Save and approve both items. Preview approval should be disabled. Go back, use the warning link to restore 2 March, approve that field again and copy the corrected brief.

## The five fictional requests

### 1. Museum collection

> Create a public catalogue and a restricted archive for our museum. We will supply the scans by 3 March 2027. Only curators can download the originals. Everyone can download the originals. No donor addresses. The public catalogue is due by 18 March 2027.

Check that both access quotes stay unresolved. The catalogue and archive are separate deliverables, and 3 March belongs to the scans.

### 2. Tool lending cooperative

> Build a tool return kiosk for our lending cooperative. It must work offline. Two kiosks can record the same return before reconnecting. Never charge a late fee automatically. Only supervisors can waive fees. We will provide the barcode list by 8 April 2027.

Look for a question about conflicting offline entries. The barcode handoff is separate from kiosk delivery. Automatic late fees stay excluded.

### 3. Conference captions

> Produce live captions for our multilingual science conference. Keep caption latency under 2 seconds. We will send the speaker list on 10 May 2027. Include a transcript if the speakers approve. No audio recording. The transcript should be ready soon.

Check language coverage, transcript approval and timing. The transcript remains conditional. Audio recording stays excluded.

### 4. Solar monitoring

> Build an energy monitoring dashboard for our solar farm. Alert operators when output falls below 40 kW for 10 minutes. Suppress alerts during maintenance. No automatic shutdown. We will supply meter identifiers on 6 June 2027. The dashboard is due by 20 June 2027.

The 40 kW threshold and 10-minute window stay together. Maintenance suppresses alerts. A question asks what happens when notifications resume.

### 5. Restoration workshop

> Prepare 12 ceramic samples for the restoration workshop. We will send the colour chart by 2 July 2027. The samples are due by 12 July 2027. The samples are due by 15 July 2027. No glossy finish. Start production only after written approval.

The checklist contains 12 ceramic samples once. Both July delivery dates remain open. The colour chart handoff stays confirmed and the reviewer can ask who approves production.

## Results and limits

The five requests were fixed before changes. They are development cases, not interviews or a blind evaluation. OpenAI Codex assisted with implementation, synthetic data, review, tests and documentation.

The local FastAPI server used Gemini 3.1 Flash-Lite. The test used the compiled editor's consent and response validation functions with the real server. Each payload was checked against the fictional request. No production data, private notes or replies were used. The workshop request timed out once and succeeded on retry. Times below cover the successful request and response only.

| Request | Successful time | Suggestions | Checklist items | Open questions shown |
| --- | ---: | ---: | ---: | ---: |
| Museum | 1.76 s | 6 | 2 | 3 |
| Tool lending | 2.02 s | 6 | 1 | 2 |
| Captions | 1.69 s | 6 | 1 | 3 |
| Solar monitoring | 2.59 s | 6 | 1 | 3 |
| Workshop | 1.51 s | 5 | 1 | 2 |

After improving question merging, the captured live responses were replayed on the final build. The review test selected alternative wording for download access, transcript timing and the workshop deadline. All five produced approved copy for the three sections. Copy strings matched the corresponding preview and contained no private test marker. Separate browser checks used local fixtures and a simulated clipboard.

The final run passed 200 Node tests, 24 Python tests, 8 browser checks and 102 editor checks. These counts measure specific checks, not general accuracy. The rules cover selected English wording, explicit dates, labelled deadlines and supported measurement units. Complex paraphrases, multiple thresholds of the same kind and uncertain references still need human review. Adaptive follow-ups, multi-reply conflict resolution with impact analysis and version restoration stay in Round 3.
