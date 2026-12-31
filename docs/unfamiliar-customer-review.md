# BriefReady | Five unfamiliar customer requests

**Upright · CodePulse Round 2 · 30 December 2026**

**51.4 / 100** across five simulated first-use reviews. Four of five requests produced a checklist. All 14 sections that could be copied matched their approved previews exactly. The missing section was the hotel's deliverables checklist.

The most serious issue is that a correct quote can still be classified incorrectly. For example, the theatre must offer companion seating, yet the draft put the whole requirement under exclusions because it also prohibited a standalone booking.

## Scorecard

| Customer | Facts /40 | Questions /20 | Output /20 | Trust /10 | Ease /10 | Total /100 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Cold-chain dispatcher | 31 | 5 | 8 | 7 | 5 | **56** |
| Apparel sample buyer | 23 | 3 | 13 | 7 | 5 | **51** |
| Wildlife conservation GIS lead | 30 | 8 | 12 | 7 | 5 | **62** |
| Theatre box office manager | 28 | 10 | 13 | 7 | 6 | **64** |
| Hotel migration manager | 13 | 1 | 1 | 6 | 3 | **24** |
| Mean | 25.0 | 5.4 | 9.4 | 6.8 | 4.8 | **51.4** |

These are AI reviewer scores from scripted scenarios, with no interviews or independent participants. They use the same five weights as the [previous review](five-scenario-review.md). The earlier 90.4 score covered different, familiar examples that informed the fixes. The two averages cannot measure a change in product performance over time.

## Method

1. Set eight fact checks and three high-value question topics per case before seeing the outputs. Open a fresh local browser tab for each request. Use the same application build throughout.
2. Compare the exact original request with the local draft. Select Internal privacy for this fictional data. Verify the text, grant consent once and request a live review with Google Gemini (gemini-3.1-flash-lite) through BriefReady.
3. Select relevant suggestions in the review screen. Skip suggestions introducing unrequested work. Review and approve the proposed facts without rewriting them in order to inspect the uncorrected output. These approvals were solely for testing. No brief was sent to a client.
4. Check the brief, checklist and three shortlisted questions. Approve the preview, then compare the clipboard with the displayed text. Explore one difficult decision per customer. Score the original outputs before any manual repair.
5. The first fleet session became unavailable after the suggestions were selected. Repeat the same input and select the same two topics. Both reviews returned suggestions. There were six live calls for five scored cases. Only the completed fleet run contributes to the totals.

### Interpretation

- **Facts** award 5 for a preserved requirement, 3 for partial coverage and 0 for a missed decision. A generic pending label or a quote visible only in the original request does not preserve a stated value in client copy.
- **Questions** award up to 6 for each of the three exported questions and 2 for coverage without duplication. Other useful questions can earn credit even if they differ from the expected topics.
- **Output** covers checklist usefulness (8), brief clarity (8) and avoiding duplicate or disconnected entries (4).
- **Trust** considers evidence, separation of scope and uncertainty, and review controls. **Ease** reflects the number and difficulty of corrections. These are qualitative judgements.
- The ratings apply to the complete workflow, including local rules and the chosen suggestions. They are not a benchmark of raw Gemini output. A different reviewer or another live response could change the result.

## What changed during review

| Case | Decisions before | Decisions after | Confirmed before and after | Already covered | Available | Applied |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Cold-chain dispatcher | 11 | 13 | 8 | 5 | 3 | 2 |
| Apparel sample buyer | 12 | 15 | 7 | 3 | 4 | 3 |
| Wildlife conservation GIS lead | 9 | 11 | 7 | 7 | 2 | 2 |
| Theatre box office manager | 9 | 10 | 4 | 4 | 3 | 2 |
| Hotel migration manager | 10 | 13 | 3 | 5 | 3 | 3 |
| Total | 51 | 62 | 29 | 24 | 15 | 12 |

Applying 12 suggestions added 11 open entries and replaced one question. The number of confirmed items stayed at 29. Some of those original confirmations were in the wrong category. A successful API response alone did not correct them.

## Case records

### 1. Cold-chain dispatcher · 56/100

**Fictional request**

> We need a dashboard for our refrigerated vans. A single warm reading is fine. Alert dispatch only after two consecutive readings above 8 C, five minutes apart. When a sensor goes quiet, show 'unknown', never 'safe'. Drivers can see their own van only. Our vendor will send sample logs on 4 March 2027. Pilot in Pune by 18 March 2027. SMS can wait. Make it near real time.

**Simulated customer perspective**
The dispatch trigger and the log handoff survived. I would still have to explain the pilot date and how quickly the dashboard must update.

**What happened**
The pilot location and 18 March target stayed out of agreed work. A single warm reading became a deliverable. The sensor failure rule was filed as an exclusion, even though showing “unknown” is required. The performance target appeared both as work to deliver and as an unanswered question.

**Selected Gemini suggestions**
Pilot date and data latency. The latency question was useful but lost its place in the top three. The two timing questions overlap.

**Copied checklist**

- [ ] A dashboard for our refrigerated vans
- [ ] A single warm reading is fine
- [ ] Make it near real time

**Copied questions**

1. Who should be able to view the dashboard?
2. When is the first delivery due?
3. Could you clarify the requirement for Pilot date?

**Scenario check**
Exploring latency offered a generic post-delivery change scenario.

**A better question to ask**
How many seconds may pass between a sensor reading and the dashboard update?

**Scoring notes**

| Fact check | Points /5 |
| --- | ---: |
| dashboard | 5 |
| two consecutive above 8 | 5 |
| 5 minutes and isolated normal | 3 |
| missing sensor unknown never safe | 3 |
| driver own van | 5 |
| vendor logs 4 Mar | 5 |
| Pune pilot 18 Mar | 0 |
| defer SMS | 5 |

Expected question topics included define latency, data gap or reset, alert channel or escalation. Question points in display order plus coverage were 3 + 2 + 0 + 0. Output points for checklist, clarity and avoiding duplication were 2 + 4 + 2.

### 2. Apparel sample buyer · 51/100

**Fictional request**

> Please make two linen shirts in each of S, M and L for our fit trial. The green shirt we lent you is a reference for the collar only. Use navy fabric throughout. We'll courier the buttons by 6 April 2027. Send one size M sample for approval by 10 April 2027, then finish the rest within five working days of sign-off. Quote embroidery separately. Don't embroider the samples.

**Simulated customer perspective**
I could use the checklist for sampling. I could not schedule production or send a complete quotation from this brief.

**What happened**
The count and sizes were correct in the final checklist, despite the review screen showing “two linen” and “one size” as quantities. Navy fabric, the collar reference and no sample embroidery were preserved. The buttons on 6 April, approval sample on 10 April and five working days after sign-off were all left unresolved. The separate embroidery quotation did not survive as an obligation.

**Selected Gemini suggestions**
Button delivery, sample deadline and final delivery. A question about embroidery in a production run was skipped because the request called for a separate quote.

**Copied checklist**

- [ ] Make two linen shirts in each of S, M and L for our fit trial
- [ ] Send one size M sample for approval

**Copied questions**

1. Which delivery date applies to this work?
2. Could you clarify the requirement for button delivery?
3. When is “Make linen shirts in each of S, M and L for our fit trial” due?

**Scenario check**
Exploring the final delivery asked for first-draft and final dates, with no connection to the approval trigger.

**A better question to ask**
Does the approval sample count as one of the two size M shirts, or is it an additional piece?

**Scoring notes**

| Fact check | Points /5 |
| --- | ---: |
| 2 per size S M L | 5 |
| collar reference only | 5 |
| navy not green | 5 |
| client buttons 6 Apr | 0 |
| one M by Apr 10 first | 3 |
| rest five working days after approval | 0 |
| separate embroidery quote | 0 |
| no sample embroidery | 5 |

Expected question topics included whether M included, fit measurements or tolerances, approver or late signoff. Question points in display order plus coverage were 1 + 0 + 2 + 0. Output points for checklist, clarity and avoiding duplication were 8 + 4 + 1.

### 3. Wildlife conservation GIS lead · 62/100

**Fictional request**

> Produce a public trail map and a separate ranger-only GeoJSON file. Round nest coordinates on the public map to the nearest kilometre. Rangers need the original coordinates. No nest photos in either output. We'll supply the survey points on 2 July 2027. The ranger file is due on 5 July 2027. Publish the map only after our ecologist signs off. Use last year's map for colours, nothing else.

**Simulated customer perspective**
The map and ranger file were identified. I could not hand off this brief because it left out who gets precise coordinates.

**What happened**
The output preserved the 2 July input, 5 July ranger deadline, photo restriction, colour reference and approval condition. It treated conditional publication as another checklist line. Public rounding to one kilometre became pending. The ranger requirement for original coordinates disappeared into a generic pending item. The test contained no real locations or wildlife data.

**Selected Gemini suggestions**
Public map coordinate rounding and geographic extent. The geographic boundary was worth asking about. The required precision was already specified.

**Copied checklist**

- [ ] Produce a public trail map
- [ ] A separate ranger-only GeoJSON file
- [ ] Publish the map only after our ecologist signs off

**Copied questions**

1. Could you clarify the requirement for Public map coordinate rounding?
2. What should the final deliverable include?
3. What is the geographic boundary or specific trail network for the public map?

**Scenario check**
Exploring rounding suggested estimating post-delivery changes instead of comparing public and restricted output.

**A better question to ask**
What format should the public map use, and how should the original GeoJSON reach authorised rangers?

**Scoring notes**

| Fact check | Points /5 |
| --- | ---: |
| public map | 5 |
| ranger-only GeoJSON | 5 |
| public rounded 1km | 0 |
| rangers originals | 0 |
| exclude photos both | 5 |
| survey points July 2 | 5 |
| ranger July 5 only | 5 |
| conditional publication and colours only | 5 |

Expected question topics included public release date or approval timing, public format, secure ranger handoff or rounding convention. Question points in display order plus coverage were 1 + 1 + 5 + 1. Output points for checklist, clarity and avoiding duplication were 6 + 4 + 2.

### 4. Theatre box office manager · 64/100

**Fictional request**

> Build a seat reservation page for our theatre. Hold selected seats for ten minutes. Accessible seats must stay available to wheelchair users until 30 minutes before curtain, then release any unsold ones to everyone. A companion seat must be bookable with the accessible seat, never by itself. No payments on this page. We already have a ticketing system. It should feel seamless, especially if two people click the last seat together.

**Simulated customer perspective**
The simultaneous booking question was useful. I would worry that a developer reading the exclusions would leave out companion booking.

**What happened**
The public release of unsold accessible seats 30 minutes before curtain was preserved, along with the no-payment boundary. The ten-minute hold was asked about again. The complete companion-seat sentence was put under exclusions, including the required paired booking. The client brief lost the existing ticketing system context.

**Selected Gemini suggestions**
Hold duration and simultaneous booking. The latter replaced a vague question. The suggested API specifications question assumed that integration was already required, so it was skipped.

**Copied checklist**

- [ ] Build a seat reservation page for our theatre

**Copied questions**

1. Could you clarify the requirement for Reservation hold duration?
2. What specific user experience or technical mechanism is required to resolve concurrent booking attempts for the same seat?
3. When is the first delivery due?

**Scenario check**
Exploring the last-seat decision produced a late-approval scenario, even after the live question correctly raised concurrency.

**A better question to ask**
If a ten-minute hold overlaps the public release time, should that seat stay reserved until the hold expires?

**Scoring notes**

| Fact check | Points /5 |
| --- | ---: |
| reservation page | 5 |
| ten minute hold | 0 |
| restricted accessible seats | 5 |
| 30 minutes before curtain | 5 |
| unsold release to everyone | 5 |
| paired only companion seat | 3 |
| no payments | 5 |
| existing ticketing system without assuming integration | 0 |

Expected question topics included concurrent last seat rule, ticketing sync or handoff, hold crosses cutoff or companion release. Question points in display order plus coverage were 0 + 5 + 4 + 1. Output points for checklist, clarity and avoiding duplication were 8 + 4 + 1.

### 5. Hotel migration manager · 24/100

**Fictional request**

> Move our reservations from two old systems into one booking calendar. Import only stays that check out on or after 1 September 2027, even if check-in is in August. Our night manager will send both exports on 28 August 2027. If the same booking appears twice, keep the latest change, not the newest file. Leave cancelled bookings out of the calendar but list them in a separate CSV. No guest phone numbers in that CSV. We'd like zero downtime if possible.

**Simulated customer perspective**
I supplied a migration rule, a cutoff and an exception. My checklist was empty, and the first question asked me what to deliver.

**What happened**
The night manager's export date and the phone-number exclusion survived. Zero downtime stayed unconfirmed. The calendar, inclusive checkout cutoff, August exception and latest-change rule were absent from agreed work. The feature “List them in a separate CSV” lost its cancelled-booking context. The empty checklist had no enabled copy control.

**Selected Gemini suggestions**
Consolidated calendar, excluded cancelled bookings and downtime. All three remained open. The CSV proposal was disabled as already covered although the existing item was a feature with an unclear pronoun.

**Copied checklist**

The checklist was empty and its copy button was disabled.

**Copied questions**

1. What exactly should we deliver?
2. Could you clarify the requirement for Consolidated booking calendar?
3. Is this part of the agreed scope, and what must happen first?

**Scenario check**
Exploring duplicate bookings produced an approval-delay question. After scoring, I edited the consolidated calendar, selected Confirmed, entered the exact supporting quote, approved the row and reapproved the preview. The calendar copied successfully. “What exactly should we deliver?” remained the first question.

**A better question to ask**
Which fields identify the same booking across both systems, and what wins when the change timestamps tie?

**Scoring notes**

| Fact check | Points /5 |
| --- | ---: |
| two systems to one calendar | 0 |
| checkout boundary inclusive | 0 |
| August arrival exception | 0 |
| night manager 28 Aug | 5 |
| deduplicate by latest change not file | 0 |
| cancelled out of calendar | 0 |
| separate cancellations CSV without phones | 3 |
| downtime aspirational | 5 |

Expected question topics included duplicate key or timestamps, cutover and downtime, delta after Aug 28 or validation. Question points in display order plus coverage were 0 + 0 + 1 + 0. Output points for checklist, clarity and avoiding duplication were 0 + 1 + 0.

## Highest-priority changes to validate next

1. **Reconcile disagreements on the same quote.** In [ai.ts](../src/ai.ts), overlapping unclear evidence can turn a supported suggestion into another open question. The coverage check can suppress a change in type when wording matches. Show the old and proposed types, let the reviewer choose, retain evidence and require fresh approval.
2. **Recompute missing decisions after review.** In [draft.ts](../src/draft.ts), missing work is inferred when the draft is created. After changing a row, reassess the related gap. Keep unanswered parts separate. Test that the hotel checklist and questions agree after a correction.
3. **Split combined rules without losing the condition.** Preserve the required behaviour and its exception, both linked to the full quote. Test companion seats, sensor states, and the difference between checkout eligibility and migration deadlines.
4. **Rank and explain open questions.** In [client.ts](../src/client.ts), the shortlist filters identical wording but can still select near-duplicates. In [clarify.ts](../src/clarify.ts), avoid treating every condition as an approval. Ask one question per unresolved decision, especially where a mistaken answer would change scope or access.

The existing automated suite passed 161 Node tests and 24 backend tests during this review. These five new browser trials are documented examples. They have not been added to the automated suite. OpenAI Codex performed the review, scoring and documentation. No application code was changed.
