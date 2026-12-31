# Phase 8 · Testing, evaluation and optimisation

Run these commands from the BriefReady repository. See [main setup](../README.md#run-the-checks) for dependencies. The local checks require no credentials or real client data.

| Command in PowerShell | What to check |
| --- | --- |
| `npm.cmd run check` | Compile the editor and run Node and Python tests. |
| `npm.cmd run evaluate` | Print results. Open `.private/evaluation/report.md` for per-case questions and misses or `results.json` in the same folder for the counts and targets. Each run replaces these local reports. |
| `npm.cmd run test:browser` | Open [the diagnostics](http://127.0.0.1:4178/) within three minutes. Wait for both counts. Look for any FAILED line. Clipboard access is simulated. |
| `npm.cmd run compare` | Prepare the ten comparison inputs in memory. The default run makes no model calls. |
| `npm.cmd run dev` | Open [the editor](http://127.0.0.1:5173/) to try the walkthrough. Stop the server with Ctrl+C. |

See the [five simulated customer reviews](five-scenario-review.md) for the live Gemini retest, fixes, scoring and limitations.

## What we measured on 30 December 2026

Ten fictional requests cover websites, print and design, reporting, applications, audio and video, and editorial work. This expands the planned five kinds of work to six while keeping the same ten inputs for both sides of the proposed comparison. The 20 separate challenges test specific behaviours. They are included in the Node tests and do not increase the sample size for extraction scores.

| Local draft measure | Before fixes | After fixes |
| --- | --- | --- |
| Supported confirmations / all confirmations | 32/32 | 33/33 |
| Labelled facts recovered / all labelled facts | 32/33 | 33/33 |
| Missing decisions found / labelled gaps | 16/20 | 20/20 |
| Exclusions recovered | 7/8 | 8/8 |
| Unclear phrases flagged | 9/9 | 9/9 |
| Decisions following the evidence rules | 57/57 | 61/61 |
| Unsupported confirmations | 0/32 | 0/33 |

Both columns use the same ten requests. The first column is the previous local implementation. This is a development check on examples used to improve the rules. It cannot establish performance on new clients or a win over Gemini. A1 also produced a source material question outside the labels. Counting recovered gaps measures recall. Whether the extra question helps requires a reviewer.

The final local run passed 150 Node tests, 21 Python tests, 8 browser checks and 92 editor checks. All 20 challenge cases passed. The median time to extract and construct draft rows was 4.21 ms over the ten requests in one Node run. Rendering, network latency and human review are outside that timer. Timing varies by machine.

### How to read a score

- The [labelled fixtures](../evaluation/cases.mjs) specify fact type and wording, unclear phrases and missing topics before scoring. The [scorer](../evaluation/score.mjs) matches each fact at most once, ignoring case, repeated spaces and final punctuation. A duplicate or different value counts against precision. Valid paraphrases can score poorly.
- Sourced items must point to exact text in the original using browser string offsets. Missing items need an empty value, no quote and a question. A matching quote by itself cannot establish the meaning of a claim. Review the actor, count, polarity and date as well.
- The missing score checks question wording against each labelled concept once, across the whole draft. The client sees at most three prioritised questions. The report lists those separately. The timing target is a median under ten seconds. Other targets are at least 95% supported confirmations, 85% gap recall, 90% exclusions, all evidence rules and zero unsupported confirmations.
- The [challenges](../evaluation/challenges.mjs) check ambiguous dates, conflicts, ambiguous language, conditions, exclusions, source handoffs, privacy, stale previews, withdrawal and cancellation. Failures or missed targets make the evaluation command return an error code.

## A two-minute walkthrough

Paste this fictional request in the editor.

> Illustrate a book cover for the museum. Leave out photographs. We will send the manuscript on Monday.

1. Use Ctrl+Enter or **Create brief**. Verify **Confirmed 3** and **Missing 2**. Monday applies to the client's manuscript. The delivery date and dimensions are open.
2. Click the quote for **Exclusion**. The original should highlight the words about photographs. Filter to **Missing** and back to **All**. Open **Edit Deliverable** with the keyboard and press Escape. Focus should return to the edit button.
3. Choose **Review all (3)**. Check the evidence, approve the three items and choose **Preview & copy**. The copy controls should stay disabled until **Approve preview**.
4. Copy the checklist into a blank text editor. The sole line should be `[ ] Illustrate a book cover for the museum`. Check that the questions still ask about delivery and size. Go back and edit an item. The old approval must no longer permit copying the changed preview.
5. Try a narrow window or a 320 px mobile viewport. Check that the form, decision list and preview fit without sideways scrolling. Browser tests also check 375 px and a resize to 1024 px.
6. Try `Write two maintenance manuals. We will send our notes as PDF. No printing.` Check that the full count is quoted, printing remains excluded and the requested output format stays open.

For a safe failure test, follow the [Phase 7 simulated review](phase-7.md#try-it-without-a-key) with red ink. A simulated rate limit must preserve the draft and offer **Continue locally**. The simulation contacts no AI provider.

Local rules still need human review. For example, “Could you put together a quick promo clip for us?” is treated conservatively as a question. Explicitly check the intended deliverable. A draft with several tasks can also ask for a format again when the request gives a single format without naming its target.

## Optional comparison with a basic Gemini prompt

No live comparison or independent rating is included in these results. Only the prompt, input preparation, validation and scoring workflow have been tested locally with dry runs or simulated responses.

1. Review the ten fictional requests. Run `npm.cmd run compare -- --live` in a private interactive terminal only if quota use is acceptable. Read the printed requests before typing `SEND 10`. It uses the backend model and a basic prompt, with up to ten calls. It reads the key from the shell, the project's private `.env` file or a hidden local prompt. Never put a key in Git, chat or the command line.
2. Only the fictional request and basic extraction instructions go to the model. Labels and local results stay on the device. A failed or incomplete run produces no score. No automatic retries are made.
3. Use the printed run directory under `.private/comparison/`. Give a reviewer only `review/review.txt` and `review/ratings.csv`. Keep `mapping.json` private until ratings are final. Each side appears first five times. Writing styles could still reveal which system produced an answer.
4. Ask the reviewer to read the request, check exact supporting quotes and count distinct supported claims, recovered gaps and useful questions for each side. Fill only the last three CSV columns. Use zero for none. Keep one sheet per reviewer and preserve the headers and totals.
5. Put the completed CSV beside the matching map. Run `npm.cmd run compare -- --score ".private/comparison/run-XXXXX/review"` with the actual folder name. It reports counts by system, rejecting missing rows, changed denominators and out-of-range values. Compare human ratings on both sides separately from the automated development scores above.

## Optional first-use study

Invite five people who have not seen BriefReady. Use the same fictional task, device class and starting point. Ask each person to create a draft, correct a decision, verify the source and copy an approved checklist without coaching. Time from pasting to successful copy. Mark an incomplete attempt as incomplete. Ask which questions helped and what they would change.

Copy this blank table into a private note. Keep only anonymous observations. No sessions have been recorded.

| Participant | Finished unaided? | Seconds to copy | Useful questions / shown | Missed decisions | Corrections or blockers |
| --- | --- | --- | --- | --- | --- |
| 01 | | | | | |
| 02 | | | | | |
| 03 | | | | | |
| 04 | | | | | |
| 05 | | | | | |

Report the actual participant count, completion count, median time for completed attempts and any failures. Keep observations distinct from simulated checks. Do not publish private notes or client requests.
