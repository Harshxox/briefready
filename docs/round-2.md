# BriefReady build plan

**Upright · CodePulse 48 · Round 2**

A freelancer should be able to paste a real request, check the client’s exact words, edit a brief and copy it without creating an account. The clearest proof of value is what happens when a client changes one answer. The rest of the agreed work should stay put.

**Working deadline — Friday, 1 January 2027 at 10:00 AM IST.** The selection email and group notice give 1 January. The email calls it Thursday and says the team leader submits once. The [event page](https://wecodecoders.in/events/codepulse-48) lists 2 January and individual submissions. Until the organisers clarify, use the earlier deadline, prepare all three contribution statements and have Harshdeep coordinate a single entry. Check the [submission form](https://forms.gle/2hFyNPk3v1SWsS3w9) and official group before filing. Target 31 December at 8 PM IST for the final link checks.

# How to spend the 72 hours

The [organiser’s problem statement](https://docs.google.com/document/d/1eaj1BcBkqxv03VBtTcBCkiPiOsy82leh/edit?usp=sharing) gives the Round 2 marks on page 3. The last column describes our own acceptance tests. The judges may use different inputs.

| Criterion | Marks | How we will check it |
| --- | ---: | --- |
| End-to-end workflow | 30 | Give a new user a blank tab and an unfamiliar request. They must reach a copied, edited brief, checklist and client questions. |
| Technical depth and reliability | 25 | Try an unrelated date, a negative, a conditional, conflicting access rules, a changed answer and an unavailable model. Check the final copy. |
| Progress against the proposal | 20 | Map promises on pages 4–12 of the [Round 1 PDF](https://drive.google.com/file/d/1wI9_QOhV9DtJCIBY_9K88MNn_2gqjZw1/view?usp=sharing) to working screens, tests or an honest reason for deferral. |
| Three proposed improvements | 15 | Name the owner, current limitation and pass condition for each Round 3 addition. |
| Usability | 10 | Watch a new person use the app without a walkthrough. Check narrow screens, keyboard access, error messages and blocked clipboard access. |

# What the first screen must do

1. Start in Confidential mode. Show a large input, **Create brief** and an optional sample. Leave the field ready for the judge’s own text.

2. Keep the original request visible. Show Confirmed, Unclear and Missing separately. Selecting a quote highlights the correct occurrence in the original. Let the reviewer correct a decision, choose a source or leave it open.

3. Capture deliverables, features, exclusions, quantities, responsibilities, constraints and dates. Link each date to its own action. Ask about relevant gaps only. Missing items carry no fabricated quote. Open fields say **To be confirmed**.

4. Give the user an editable draft immediately. Keep confirmed exclusions in their own section. Generate checklist items from confirmed deliverables only. Include testable acceptance conditions only when supported. Keep the questions editable.

5. Let the user preview and separately copy the brief, checklist or up to three questions. Recheck after every edit or withdrawal. If the clipboard is blocked, offer selectable reviewed text.

# The example that should catch a wrong answer

> We need a short weekly report. We’ll supply the data by 10 May 2027. No charts. Only managers may read it. All staff must be able to read it.

| Source | Review | Decision |
| --- | --- | --- |
| “weekly report” | Confirmed | Produce a weekly report. |
| “We’ll supply the data by 10 May 2027.” | Confirmed | The client supplies data by 10 May. |
| “No charts.” | Confirmed exclusion | Leave charts out. |
| “short” | Unclear | Ask for a length limit. |
| “Only managers” and “All staff” | Unclear | The access rules conflict. Keep both quotes. |
| No supporting text | Missing | The first report’s delivery date is open. |

Ask about access first because the answer could add a second document. Then ask about delivery and length.

1. What should managers receive, and what should other staff receive?

2. When is the first report due?

3. How long should each report be?

# What makes the review different

**Private assumptions and scenarios.** A developer might privately assume that only managers get a report. Compare the guess with the client’s words locally. If two readings are plausible, ask a neutral question about the situation. Never leak the guess into a prompt or client copy. Rank decisions by their effect on scope, cost, access and timing.

**References.** Invite the client to describe an example or add a source link. Record which elements to include, exclude or ask about, with attribution. A sample containing charts cannot undo an explicit “No charts.” Store links as text. Do not fetch them automatically. Defer internet recommendations until after the event.

**Changes with evidence.** Attach a client reply to the specific field it supports. Show the reviewer what will change. Keep one level of dependencies in Round 2. Give changed text a new source ID and preserve separately supported decisions.

| Client event | What should change | What should stay |
| --- | --- | --- |
| Managers get a full report, other staff get a summary | After review, add the staff summary. Ask who writes it. | The report stays weekly and chart-free. |
| “We’ll write the summary.” | Link that answer to the writer only. | The summary’s due date remains open. |
| The client withdraws the offer | Reopen the writer unless another active source confirms it. | Both documents remain required. |
| The client cancels the summary | After explicit review, retire the summary, writer, deadline and associated questions. | Keep the manager report and its constraints. |

# Architecture and privacy

Use React and TypeScript for the editor and review state. Start with local rules for vague terms, negation, dates and conflicting language. Let users select evidence manually when the wording is complex. The app must still produce an editable draft if the network fails.

For eligible requests, one optional FastAPI call can send a user-approved masked copy to Gemini. Request structured JSON. Validate with Pydantic, check each source ID and quote against the correct text, then confirm the actor, action, exclusions and dates with a human. A matching quote alone cannot prove the interpretation. Invalid output, a timeout or a quota error must leave the local draft intact.

| Risk | Control to implement and test |
| --- | --- |
| Sensitive request | Confidential stays in memory. Internal requires removal of secrets. Public still requires local masking. Show exact outgoing text and obtain explicit consent before any model call. Keep replies local. |
| Shared computer | Override all modes. Disable AI, saving, reopening and downloads. Clear the session on request and warn that copied text may remain on the clipboard. |
| Persistent drafts | Optional only on a trusted device for eligible modes. Revalidate stored drafts before use and expire them after seven days. Defer storage if it cannot be tested. |
| Untrusted content | Validate size and fields. Render plain text. Treat instructions in client text as data. Deny AI tools and link fetching. Never trust model-provided approval flags. |
| API and log leakage | Keep keys server-side. Cap request size, rate and time. Avoid raw payloads in logs, analytics and error reports. Use synthetic examples in the repository. |
| Accidental sharing | Allow only client-facing fields. Exclude private notes, raw replies and evidence metadata. Flag sensitive text and unsafe links in editable fields. Require a fresh preview before copy or download. |

# Owners and timing

| Owner | Round 2 work | Round 3 commitment and acceptance test |
| --- | --- | --- |
| Harshdeep Sharma, lead | Define records, rules, optional extraction, evidence checks and evaluation. Coordinate submission. | Adaptive follow-ups. After the client accepts writing the summary, stop asking who writes it and ask about the missing handoff date. |
| Aditi Pathak | Build the original and review views, editor, copy preview and usability tests. | Compare and restore versions. Restoring an old draft must recheck evidence and keep cancelled work out of confirmed scope. |
| Alex Jilson | Own API validation, privacy controls, security tests and deployment. | Resolve conflicting replies. Show opposing statements and require a reviewer to choose or reopen the decision. |

**29 December** — Agree on the field format. Get paste, draft, review, edit, preview and copy working locally. Deploy a first test build as early as possible.

**30 December** — Connect replies and selective withdrawal. Test confidentiality, shared devices and preview invalidation. Add optional AI only once the local path works.

**31 December** — Freeze new features by noon. Test unfamiliar requests, fix failures, update the PDF and verify all three links in a signed-out browser. Cut downloads and optional storage first if time is tight. Keep the workflow and privacy checks.

# Evidence for submission

- Prepare 10 labelled fictional requests across five kinds of work. Include unfamiliar topics, a handoff date, an exclusion and a conditional request. Compare both systems on the same inputs using a basic Gemini prompt as the baseline. Blind the tool names when reviewers score them.

- Measure correctly supported confirmations divided by all confirmations, and recovered missing decisions divided by labelled missing decisions. The Round 1 targets of 95% and 85% respectively are goals. Record counts, misses and limitations.

- Invite five new reviewers if time allows. Record time to approved copy, useful questions, missed details and corrections. Keep genuine feedback, Git history and individual contributions. Disclose ChatGPT and Codex help with planning and starter code, plus any actual runtime model, libraries, services and templates used.

- Prepare a working app link, source repository, updated PDF, completed feature list, implementation details, changes from Round 1 and three Round 3 improvements. Test every link without sign-in.
