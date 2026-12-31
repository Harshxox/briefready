# Phase 9 • BriefReady

Upright · CodePulse 48 · 30 December 2026

## What changed

- Split separate outputs, operating rules, exclusions and approval conditions while retaining the original source spans. For a sentence that excludes records from one output but requires another file, carry the subject into the second checklist item.
- Keep input handoffs, pilot milestones, deadline dates, eligibility cutoffs and completion windows separate. Match a named output only when there is a unique candidate.
- Offer a reviewer a type correction for a whole unparsed clause or a supported change to an untouched feature or constraint. Keep the original evidence and require new approval. A draft may need manual editing if the quote covers only part of a clause.
- Recheck automatic missing-work and delivery prompts when an answer or a corrected field supplies evidence. Keep manually written questions. Compare narrow question topics before adding duplicates. Ask for concrete gaps where recognised, including sampling, timing, access and duplicate handling.
- Warn about straightforward conflicts with exclusions. Prevent copying if two approved decisions directly include and exclude the same recognised subject. The reviewer decides what to change. A draft with no approved deliverable can still be used to send questions.

## How to run the checks

From the BriefReady project root, run `npm.cmd run test:phase9` for the offline cases or `npm.cmd run check` for the full build and test suite. Run `npm.cmd run test:browser`, open [browser diagnostics](http://127.0.0.1:4178/) within three minutes and wait for both check counts. The diagnostic simulates clipboard writes. These commands need no Gemini access.

For the live editor, open [BriefReady](http://127.0.0.1:8000/) in a new tab. If the server is stopped, run `npm.cmd run dev:ai` first. The launcher reads the local, ignored .env file. Never put the key in a client request, a screenshot or Git.

1. Copy one message below. Create a brief with the default Confidential mode first. Check its original quotes, category labels, open questions and responsibilities.
2. For these fictional messages only, choose **Privacy settings → Internal** on a personal device. Select **Review with Gemini**. Check the exact outgoing text, give consent once and select **Send masked request**. Each send uses provider quota. If the model is unavailable, return to the local draft. If rate limited, wait before trying again.
3. Compare suggestions with the request. Select only useful changes. If all useful decisions are covered, discard suggestions. A changed type or question must never silently approve the brief.
4. Check the factual rows using **Review all** or individual controls. Choose **Preview & copy**, verify the output, then **Approve preview**. Compare all three copied sections with the preview. Never send the test output to a real client.
5. Use **Back to review** before starting a new request. Try changing a date or withdrawing an answer. A previous preview must become invalid.

## Five repeatable cases

### 1. Refrigerated transport

> We need a dashboard for our refrigerated vans. A single warm reading is fine. Alert dispatch only after two consecutive readings above 8 C, five minutes apart. When a sensor goes quiet, show 'unknown', never 'safe'. Drivers can see their own van only. Our vendor will send sample logs on 4 March 2027. Pilot in Pune by 18 March 2027. SMS can wait. Make it near real time.

One dashboard. A single warm reading is an operating rule. The 4 March logs are a vendor handoff. The Pune pilot is 18 March. A silent sensor shows unknown and never safe. Check latency, reset and escalation questions.

### 2. Apparel sampling

> Please make two linen shirts in each of S, M and L for our fit trial. The green shirt we lent you is a reference for the collar only. Use navy fabric throughout. We'll courier the buttons by 6 April 2027. Send one size M sample for approval by 10 April 2027, then finish the rest within five working days of sign-off. Quote embroidery separately. Don't embroider the samples.

Three checklist items cover the two-per-size order, the size M approval sample and a separate embroidery quotation. Buttons arrive by 6 April. The sample is due by 10 April. The remainder depends on sign-off. Embroidery on samples is excluded. Ask whether the sample counts towards the order.

### 3. Wildlife mapping

> Produce a public trail map and a separate ranger-only GeoJSON file. Round nest coordinates on the public map to the nearest kilometre. Rangers need the original coordinates. No nest photos in either output. We'll supply the survey points on 2 July 2027. The ranger file is due on 5 July 2027. Publish the map only after our ecologist signs off. Use last year's map for colours, nothing else.

Two outputs. Public coordinates are rounded to the nearest kilometre. Rangers need the originals. The ranger file alone is due 5 July. The survey handoff and approval gate stay separate. Never add publishing as a third deliverable.

### 4. Theatre reservations

> Build a seat reservation page for our theatre. Hold selected seats for ten minutes. Accessible seats must stay available to wheelchair users until 30 minutes before curtain, then release any unsold ones to everyone. A companion seat must be bookable with the accessible seat, never by itself. No payments on this page. We already have a ticketing system. It should feel seamless, especially if two people click the last seat together.

One page. Keep the ten-minute hold separate from the 30-minute release cutoff. Preserve paired booking and exclude standalone companion seats and payments. Ask about simultaneous claims, hold overlap and the existing system.

### 5. Hotel migration

> Move our reservations from two old systems into one booking calendar. Import only stays that check out on or after 1 September 2027, even if check-in is in August. Our night manager will send both exports on 28 August 2027. If the same booking appears twice, keep the latest change, not the newest file. Leave cancelled bookings out of the calendar but list them in a separate CSV. No guest phone numbers in that CSV. We'd like zero downtime if possible.

Two outputs cover the consolidated calendar and the separate CSV of cancelled bookings. The eligibility rule applies to checkout. Preserve the August arrival exception, latest-change rule and phone-number exclusion. Zero downtime stays open. Check for duplicate matching, downtime and changes after export.

## Verification record

The production build passed 178 Node tests, including 17 Phase 9 tests, plus 24 Python tests. The browser reported 8 browser checks and 97 editor checks. The existing ten development examples retained 33 of 33 labelled facts, 20 of 20 labelled gaps and all 20 separate behaviour checks.

The first live run used the application's consent, masking and validation path through FastAPI to Google Gemini (gemini-3.1-flash-lite). Each of the five fictional requests returned HTTP 200. The 40 suggestions were replayed through the updated merge logic with deliberate selections. Local, reviewed copy strings were checked against each approved preview. The second run used the browser editor. It retained the local draft on two temporary service errors and a rate-limit response. The affected cases succeeded after manual retries.

| Case | Initial live suggestions | Successful browser response | Browser checklist items | Shortlisted questions |
| --- | ---: | ---: | ---: | ---: |
| Transport | 9 | 8 | 1 | 3 |
| Apparel | 8 | 8 | 3 | 3 |
| Wildlife | 8 | 8 | 2 | 3 |
| Theatre | 7 | 7 | 1 | 3 |
| Hotel | 8 | 8 | 2 | 3 |

In the browser I accepted the latency rewording and retained the clearer local wording in the other four cases. All five reached an approved preview with copy controls enabled. The automated tests checked the copy text. I also confirmed that a later payment requirement warns against an earlier online-payment exclusion. The final extra tests covered conditional wording, dated transfers and alternate exception-file phrasing. The five first-run responses were checked against the final build without sending new requests.

## Limits and disclosure

These are known fictional development cases. They cannot establish general accuracy, user satisfaction or superiority over Gemini. The local parser uses English patterns, and the AI may miss context or propose a less useful question. An exact quote alone does not prove meaning. Verify the action, owner, conditions, deadlines and subject before approving. The conflict check covers selected direct contradictions. Adaptive follow-ups, multi-reply conflict resolution and evidence-aware version restoration remain Round 3 work. Saving still supports a single eligible request-only draft on a trusted device.

OpenAI Codex assisted with implementation, synthetic cases, testing and documentation. No participant interviews or human pilot results are claimed.
